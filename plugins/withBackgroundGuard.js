const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainActivity,
  withMainApplication,
} = require('@expo/config-plugins');

const PACKAGE_NAME = 'com.aptyps.echoguard';
const PACKAGE_PATH = PACKAGE_NAME.replace(/\./g, '/');

const ECHO_GUARD_PREFS_KT = `package ${PACKAGE_NAME}

import android.content.Context

object EchoGuardPrefs {
  private const val PREF_NAME = "echoguard_native_prefs"
  private const val KEY_PROTECTION_ENABLED = "protection_enabled"
  private const val KEY_THRESHOLD_G = "motion_threshold_g"

  fun setProtectionEnabled(context: Context, enabled: Boolean) {
    context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
      .edit()
      .putBoolean(KEY_PROTECTION_ENABLED, enabled)
      .apply()
  }

  fun isProtectionEnabled(context: Context): Boolean =
    context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
      .getBoolean(KEY_PROTECTION_ENABLED, false)

  fun setThresholdG(context: Context, thresholdG: Float) {
    context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
      .edit()
      .putFloat(KEY_THRESHOLD_G, thresholdG)
      .apply()
  }

  fun getThresholdG(context: Context): Float =
    context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
      .getFloat(KEY_THRESHOLD_G, 2.8f)
}
`;

const ECHO_GUARD_BOOT_RECEIVER_KT = `package ${PACKAGE_NAME}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

class EchoGuardBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val action = intent?.action ?: return
    if (
      action == Intent.ACTION_BOOT_COMPLETED ||
      action == "android.intent.action.QUICKBOOT_POWERON" ||
      action == Intent.ACTION_MY_PACKAGE_REPLACED
    ) {
      if (!EchoGuardPrefs.isProtectionEnabled(context)) return
      val serviceIntent = Intent(context, EchoGuardService::class.java).apply {
        this.action = EchoGuardService.ACTION_START
        putExtra("from_boot", true)
      }
      try {
        ContextCompat.startForegroundService(context, serviceIntent)
      } catch (_: Throwable) {
        // Android 14+ may restrict certain foreground service types directly from boot
      }
    }
  }
}
`;

const ECHO_GUARD_HEADLESS_SERVICE_KT = `package ${PACKAGE_NAME}

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

class EchoGuardHeadlessTaskService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig {
    val reason = intent?.getStringExtra("reason") ?: "motion"
    val data = Arguments.createMap().apply {
      putString("reason", reason)
      putDouble("timestamp", System.currentTimeMillis().toDouble())
    }
    return HeadlessJsTaskConfig(
      "EchoGuardHeadlessSos",
      data,
      180000L,
      true
    )
  }
}
`;

const ECHO_GUARD_SERVICE_KT = `package ${PACKAGE_NAME}

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import java.util.ArrayDeque
import kotlin.concurrent.thread
import kotlin.math.log10
import kotlin.math.sqrt

class EchoGuardService : Service(), SensorEventListener {

  companion object {
    const val ACTION_START = "com.aptyps.echoguard.ACTION_START"
    const val ACTION_STOP = "com.aptyps.echoguard.ACTION_STOP"
    const val ACTION_UPDATE_CONFIG = "com.aptyps.echoguard.ACTION_UPDATE_CONFIG"
    const val ACTION_PAUSE_MIC = "com.aptyps.echoguard.ACTION_PAUSE_MIC"
    const val ACTION_RESUME_MIC = "com.aptyps.echoguard.ACTION_RESUME_MIC"
    const val ACTION_CANCEL_PENDING_SOS = "com.aptyps.echoguard.ACTION_CANCEL_PENDING_SOS"
    const val ACTION_DISMISS_ALERT = "com.aptyps.echoguard.ACTION_DISMISS_ALERT"
    const val ACTION_CONFIRM_UI_TOOK_OVER = "com.aptyps.echoguard.ACTION_CONFIRM_UI_TOOK_OVER"

    private const val CHANNEL_GUARD = "echoguard_guard_channel"
    private const val CHANNEL_ALERT = "echoguard_alert_channel"
    private const val GUARD_NOTIF_ID = 4001
    private const val ALERT_NOTIF_ID = 4002

    private const val COOLDOWN_MS = 15000L
    private const val HEADLESS_COUNTDOWN_MS = 10000L
  }

  private var wakeLock: PowerManager.WakeLock? = null
  private var sensorManager: SensorManager? = null
  private var accelSensor: Sensor? = null

  private val mainHandler = Handler(Looper.getMainLooper())
  private val motionWindow = ArrayDeque<Float>(8)
  private val micLock = Any()

  @Volatile private var isMonitoring = false
  @Volatile private var micPaused = false
  @Volatile private var thresholdG = 2.8f
  @Volatile private var lastTriggerAtMs = 0L

  private var audioThread: Thread? = null
  private var audioRecord: AudioRecord? = null
  private var pendingReason: String? = null

  private val headlessFallbackRunnable = Runnable {
    val reason = pendingReason ?: "motion"
    pendingReason = null
    dismissAlertNotification()
    triggerHeadlessSos(reason)
  }

  override fun onCreate() {
    super.onCreate()
    createNotificationChannels()
    thresholdG = EchoGuardPrefs.getThresholdG(this)
    sensorManager = getSystemService(Context.SENSOR_SERVICE) as? SensorManager
    accelSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    acquireGuardWakeLock()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val action = intent?.action ?: ACTION_START
    val fromBoot = intent?.getBooleanExtra("from_boot", false) ?: false

    when (action) {
      ACTION_STOP -> {
        cancelPendingAlarm()
        stopAllSensors()
        EchoGuardPrefs.setProtectionEnabled(this, false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
          stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
          @Suppress("DEPRECATION")
          stopForeground(true)
        }
        stopSelf()
        return START_NOT_STICKY
      }

      ACTION_UPDATE_CONFIG -> {
        val next = intent?.getFloatExtra("thresholdG", thresholdG) ?: thresholdG
        thresholdG = next
        EchoGuardPrefs.setThresholdG(this, next)
        return START_STICKY
      }

      ACTION_PAUSE_MIC -> {
        micPaused = true
        stopAudioMonitor()
        return START_STICKY
      }

      ACTION_RESUME_MIC -> {
        micPaused = false
        if (isMonitoring) startAudioMonitor()
        return START_STICKY
      }

      ACTION_CANCEL_PENDING_SOS -> {
        cancelPendingAlarm()
        micPaused = false
        EchoGuardModule.emitCancelledEvent()
        if (isMonitoring) startAudioMonitor()
        return START_STICKY
      }

      ACTION_DISMISS_ALERT -> {
        cancelPendingAlarm()
        return START_STICKY
      }

      ACTION_CONFIRM_UI_TOOK_OVER -> {
        mainHandler.removeCallbacks(headlessFallbackRunnable)
        return START_STICKY
      }

      ACTION_START -> {
        if (intent?.hasExtra("thresholdG") == true) {
          thresholdG = intent.getFloatExtra("thresholdG", thresholdG)
          EchoGuardPrefs.setThresholdG(this, thresholdG)
        }
        EchoGuardPrefs.setProtectionEnabled(this, true)
        val ok = promoteToForeground(fromBoot)
        if (!ok) {
          stopSelf()
          return START_NOT_STICKY
        }
        startAllSensors()
        return START_STICKY
      }
    }

    return START_STICKY
  }

  override fun onDestroy() {
    super.onDestroy()
    cancelPendingAlarm()
    stopAllSensors()
    releaseGuardWakeLock()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun acquireGuardWakeLock() {
    try {
      val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
      if (wakeLock == null) {
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "EchoGuard::GuardWakeLock").apply {
          setReferenceCounted(false)
        }
      }
      if (wakeLock?.isHeld != true) {
        wakeLock?.acquire()
      }
    } catch (_: Throwable) {
    }
  }

  private fun releaseGuardWakeLock() {
    try {
      if (wakeLock?.isHeld == true) {
        wakeLock?.release()
      }
    } catch (_: Throwable) {
    }
  }

  private fun createNotificationChannels() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = getSystemService(NotificationManager::class.java) ?: return

    val guardChannel = NotificationChannel(
      CHANNEL_GUARD,
      "4Safe Background Protection",
      NotificationManager.IMPORTANCE_LOW
    ).apply {
      description = "Keeps offline motion and voice SOS detection active when locked."
      setShowBadge(false)
    }

    val alertChannel = NotificationChannel(
      CHANNEL_ALERT,
      "4Safe Emergency Countdown",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "Urgent alert when SOS impact or voice distress is detected."
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      enableVibration(true)
    }

    nm.createNotificationChannel(guardChannel)
    nm.createNotificationChannel(alertChannel)
  }

  private fun promoteToForeground(fromBoot: Boolean): Boolean {
    val openAppIntent = packageManager.getLaunchIntentForPackage(packageName)
    val contentIntent = PendingIntent.getActivity(
      this,
      0,
      openAppIntent ?: Intent(this, MainActivity::class.java),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val notification = NotificationCompat.Builder(this, CHANNEL_GUARD)
      .setContentTitle("4Safe Guard Active")
      .setContentText("Monitoring impact & acoustic distress even while locked.")
      .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
      .setOngoing(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setCategory(NotificationCompat.CATEGORY_SERVICE)
      .setContentIntent(contentIntent)
      .build()

    val hasFine = ContextCompat.checkSelfPermission(
      this,
      Manifest.permission.ACCESS_FINE_LOCATION
    ) == PackageManager.PERMISSION_GRANTED
    val hasCoarse = ContextCompat.checkSelfPermission(
      this,
      Manifest.permission.ACCESS_COARSE_LOCATION
    ) == PackageManager.PERMISSION_GRANTED
    val hasMic = ContextCompat.checkSelfPermission(
      this,
      Manifest.permission.RECORD_AUDIO
    ) == PackageManager.PERMISSION_GRANTED

    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        var fgsType = 0
        if (hasFine || hasCoarse) {
          fgsType = fgsType or ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
        }
        // Android 14+ blocks microphone FGS directly from BOOT_COMPLETED
        if (hasMic && !fromBoot && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
          fgsType = fgsType or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
        }
        if (fgsType != 0) {
          startForeground(GUARD_NOTIF_ID, notification, fgsType)
        } else if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
          startForeground(GUARD_NOTIF_ID, notification)
        } else {
          // Android 14+ requires a valid declared type permission before startForeground
          return false
        }
      } else {
        startForeground(GUARD_NOTIF_ID, notification)
      }
      true
    } catch (_: Throwable) {
      false
    }
  }

  private fun startAllSensors() {
    if (isMonitoring) return
    isMonitoring = true
    micPaused = false

    accelSensor?.let { sensor ->
      sensorManager?.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME)
    }
    startAudioMonitor()
  }

  private fun stopAllSensors() {
    isMonitoring = false
    sensorManager?.unregisterListener(this)
    stopAudioMonitor()
  }

  override fun onSensorChanged(event: SensorEvent?) {
    if (!isMonitoring || event?.sensor?.type != Sensor.TYPE_ACCELEROMETER) return
    val x = event.values[0]
    val y = event.values[1]
    val z = event.values[2]
    val g = sqrt(x * x + y * y + z * z) / 9.80665f

    if (motionWindow.size >= 8) {
      motionWindow.removeFirst()
    }
    motionWindow.addLast(g)

    var highPeaks = 0
    for (sample in motionWindow) {
      if (sample > thresholdG - 0.45f) highPeaks++
    }

    if (g > thresholdG || highPeaks >= 3) {
      motionWindow.clear()
      onDistressDetected("motion")
    }
  }

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}

  private fun startAudioMonitor() {
    synchronized(micLock) {
      if (micPaused || !isMonitoring || audioThread?.isAlive == true) return
      val hasMic = ContextCompat.checkSelfPermission(
        this,
        Manifest.permission.RECORD_AUDIO
      ) == PackageManager.PERMISSION_GRANTED
      if (!hasMic) return

      val sampleRate = 16000
      val minBuf = AudioRecord.getMinBufferSize(
        sampleRate,
        AudioFormat.CHANNEL_IN_MONO,
        AudioFormat.ENCODING_PCM_16BIT
      )
      if (minBuf <= 0) return

      val recorder = try {
        AudioRecord(
          MediaRecorder.AudioSource.MIC,
          sampleRate,
          AudioFormat.CHANNEL_IN_MONO,
          AudioFormat.ENCODING_PCM_16BIT,
          maxOf(minBuf * 2, 8192)
        )
      } catch (_: Throwable) {
        return
      }

      if (recorder.state != AudioRecord.STATE_INITIALIZED) {
        try {
          recorder.release()
        } catch (_: Throwable) {
        }
        return
      }

      audioRecord = recorder
      audioThread = thread(start = true, isDaemon = true, name = "EchoGuardMicMonitor") {
        val frame = ShortArray(4000) // ~250ms per frame
        val dbHistory = ArrayDeque<Double>(24)
        try {
          recorder.startRecording()
          while (isMonitoring && !micPaused && !Thread.currentThread().isInterrupted) {
            val read = recorder.read(frame, 0, frame.size)
            if (read <= 0) {
              Thread.sleep(100)
              continue
            }
            var sumSq = 0.0
            for (i in 0 until read) {
              val s = frame[i].toDouble()
              sumSq += s * s
            }
            val rms = sqrt(sumSq / read)
            val rawDb = if (rms > 1.0) 20.0 * log10(rms / 32768.0) else -90.0
            val db = maxOf(-65.0, rawDb)

            if (dbHistory.size >= 24) dbHistory.removeFirst()
            dbHistory.addLast(db)

            val list = dbHistory.toList()
            val ambientPool = if (list.size > 6) list.dropLast(4) else list
            val sortedAmbient = ambientPool.sorted()
            val baselineDb = if (sortedAmbient.size >= 4) {
              sortedAmbient[(sortedAmbient.size * 0.4).toInt()]
            } else {
              -48.0
            }

            // Inspect recent ~1.5s (6 frames @ 250ms) with RMS adaptive threshold + impulse rejection
            val burstSlice = list.takeLast(6)
            val burstThreshold = maxOf(-28.0, baselineDb + 14.0)
            val peakThreshold = maxOf(-22.0, baselineDb + 17.0)

            var distressFrames = 0
            var peakDb = -65.0
            for (v in burstSlice) {
              if (v >= burstThreshold) distressFrames++
              if (v > peakDb) peakDb = v
            }

            if (distressFrames >= 2 && peakDb >= peakThreshold) {
              dbHistory.clear()
              onDistressDetected("voice")
            }
          }
        } catch (_: Throwable) {
        } finally {
          synchronized(micLock) {
            try {
              recorder.stop()
            } catch (_: Throwable) {
            }
            try {
              recorder.release()
            } catch (_: Throwable) {
            }
            if (audioRecord === recorder) {
              audioRecord = null
            }
          }
        }
      }
    }
  }

  private fun stopAudioMonitor() {
    synchronized(micLock) {
      audioThread?.interrupt()
      audioThread = null
      try {
        audioRecord?.stop()
      } catch (_: Throwable) {
      }
      try {
        audioRecord?.release()
      } catch (_: Throwable) {
      }
      audioRecord = null
    }
  }

  private fun onDistressDetected(reason: String) {
    val now = System.currentTimeMillis()
    if (now - lastTriggerAtMs < COOLDOWN_MS) return
    lastTriggerAtMs = now

    mainHandler.post {
      // Free mic immediately so 15s SOS evidence recording can run cleanly
      micPaused = true
      stopAudioMonitor()

      vibrateUrgentPulses()
      pendingReason = reason
      EchoGuardModule.setPendingTrigger(reason, now)

      val deliveredToJsUi = EchoGuardModule.emitDistressEvent(reason)
      showUrgentCountdownNotification(reason)
      tryOpenMainActivityOnLockScreen(reason)

      // Keep a 10s native headless safety net until JS UI confirms CountdownModal takeover
      mainHandler.removeCallbacks(headlessFallbackRunnable)
      mainHandler.postDelayed(headlessFallbackRunnable, HEADLESS_COUNTDOWN_MS)
    }
  }

  private fun vibrateUrgentPulses() {
    try {
      val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
        vm?.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
      } ?: return

      val pattern = longArrayOf(0, 220, 120, 220, 120, 320)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
      } else {
        @Suppress("DEPRECATION")
        vibrator.vibrate(pattern, -1)
      }
    } catch (_: Throwable) {
    }
  }

  private fun tryOpenMainActivityOnLockScreen(reason: String) {
    try {
      val intent = Intent(this, MainActivity::class.java).apply {
        addFlags(
          Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_SINGLE_TOP or
          Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
        )
        putExtra("echoguard_trigger_reason", reason)
        putExtra("echoguard_trigger_ts", System.currentTimeMillis())
      }
      startActivity(intent)
    } catch (_: Throwable) {
    }
  }

  private fun showUrgentCountdownNotification(reason: String) {
    val nm = getSystemService(NotificationManager::class.java) ?: return
    val openIntent = Intent(this, MainActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      putExtra("echoguard_trigger_reason", reason)
    }
    val fullScreenPending = PendingIntent.getActivity(
      this,
      10,
      openIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val cancelIntent = Intent(this, EchoGuardService::class.java).apply {
      action = ACTION_CANCEL_PENDING_SOS
    }
    val cancelPending = PendingIntent.getService(
      this,
      11,
      cancelIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val reasonLabel = if (reason == "voice") "Voice Distress" else "Violent Motion"
    val notif = NotificationCompat.Builder(this, CHANNEL_ALERT)
      .setSmallIcon(android.R.drawable.ic_dialog_alert)
      .setContentTitle("4Safe SOS Countdown (10s)")
      .setContentText("$reasonLabel detected. Enter Safe PIN or tap Cancel.")
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setFullScreenIntent(fullScreenPending, true)
      .setContentIntent(fullScreenPending)
      .addAction(android.R.drawable.ic_menu_close_clear_cancel, "I'm Safe (Cancel)", cancelPending)
      .setAutoCancel(true)
      .build()

    nm.notify(ALERT_NOTIF_ID, notif)
  }

  private fun dismissAlertNotification() {
    val nm = getSystemService(NotificationManager::class.java) ?: return
    nm.cancel(ALERT_NOTIF_ID)
  }

  private fun cancelPendingAlarm() {
    pendingReason = null
    EchoGuardModule.clearPendingTrigger()
    mainHandler.removeCallbacks(headlessFallbackRunnable)
    dismissAlertNotification()
  }

  private fun triggerHeadlessSos(reason: String) {
    try {
      val headlessIntent = Intent(this, EchoGuardHeadlessTaskService::class.java).apply {
        putExtra("reason", reason)
      }
      startService(headlessIntent)
    } catch (_: Throwable) {
    }
  }
}
`;

const ECHO_GUARD_MODULE_KT = `package ${PACKAGE_NAME}

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.telephony.SmsManager
import android.view.WindowManager
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.modules.core.DeviceEventManagerModule

class EchoGuardModule(
  private val reactCtx: ReactApplicationContext
) : ReactContextBaseJavaModule(reactCtx) {

  companion object {
    @Volatile private var activeContext: ReactApplicationContext? = null
    @Volatile var pendingTriggerReason: String? = null
    @Volatile var pendingTriggerTs: Double = 0.0

    fun setPendingTrigger(reason: String, ts: Long) {
      pendingTriggerReason = reason
      pendingTriggerTs = ts.toDouble()
    }

    fun clearPendingTrigger() {
      pendingTriggerReason = null
      pendingTriggerTs = 0.0
    }

    fun emitDistressEvent(reason: String): Boolean {
      val ctx = activeContext ?: return false
      if (!ctx.hasActiveReactInstance()) return false
      return try {
        val params = Arguments.createMap().apply {
          putString("reason", reason)
          putDouble("timestamp", System.currentTimeMillis().toDouble())
        }
        ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit("EchoGuardNativeDistress", params)
        true
      } catch (_: Throwable) {
        false
      }
    }

    fun emitCancelledEvent() {
      val ctx = activeContext ?: return
      if (!ctx.hasActiveReactInstance()) return
      try {
        ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit("EchoGuardNativeCancelled", null)
      } catch (_: Throwable) {
      }
    }
  }

  init {
    activeContext = reactCtx
  }

  override fun getName(): String = "EchoGuardModule"

  @ReactMethod
  fun addListener(eventName: String) {
    // Required for React Native NativeEventEmitter compatibility
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required for React Native NativeEventEmitter compatibility
  }

  @ReactMethod
  fun startService(thresholdG: Double, promise: Promise) {
    try {
      val intent = Intent(reactCtx, EchoGuardService::class.java).apply {
        action = EchoGuardService.ACTION_START
        putExtra("thresholdG", thresholdG.toFloat())
      }
      ContextCompat.startForegroundService(reactCtx, intent)
      promise.resolve(true)
    } catch (e: Throwable) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun stopService(promise: Promise) {
    try {
      val intent = Intent(reactCtx, EchoGuardService::class.java).apply {
        action = EchoGuardService.ACTION_STOP
      }
      reactCtx.startService(intent)
      promise.resolve(true)
    } catch (_: Throwable) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun updateThreshold(thresholdG: Double) {
    try {
      val intent = Intent(reactCtx, EchoGuardService::class.java).apply {
        action = EchoGuardService.ACTION_UPDATE_CONFIG
        putExtra("thresholdG", thresholdG.toFloat())
      }
      reactCtx.startService(intent)
    } catch (_: Throwable) {
    }
  }

  @ReactMethod
  fun pauseMicMonitoring() {
    try {
      val intent = Intent(reactCtx, EchoGuardService::class.java).apply {
        action = EchoGuardService.ACTION_PAUSE_MIC
      }
      reactCtx.startService(intent)
    } catch (_: Throwable) {
    }
  }

  @ReactMethod
  fun resumeMicMonitoring() {
    try {
      val intent = Intent(reactCtx, EchoGuardService::class.java).apply {
        action = EchoGuardService.ACTION_RESUME_MIC
      }
      reactCtx.startService(intent)
    } catch (_: Throwable) {
    }
  }

  @ReactMethod
  fun confirmUiCountdownStarted() {
    try {
      val intent = Intent(reactCtx, EchoGuardService::class.java).apply {
        action = EchoGuardService.ACTION_CONFIRM_UI_TOOK_OVER
      }
      reactCtx.startService(intent)
    } catch (_: Throwable) {
    }
  }

  @ReactMethod
  fun cancelNativeCountdown() {
    try {
      val intent = Intent(reactCtx, EchoGuardService::class.java).apply {
        action = EchoGuardService.ACTION_DISMISS_ALERT
      }
      reactCtx.startService(intent)
    } catch (_: Throwable) {
    }
  }

  @ReactMethod
  fun consumePendingTrigger(promise: Promise) {
    val reason = pendingTriggerReason
    val ts = pendingTriggerTs
    clearPendingTrigger()
    if (reason == null) {
      promise.resolve(null)
    } else {
      val map = Arguments.createMap().apply {
        putString("reason", reason)
        putDouble("timestamp", ts)
      }
      promise.resolve(map)
    }
  }

  @ReactMethod
  fun setLockScreenAlertMode(enabled: Boolean) {
    val activity = reactCtx.currentActivity ?: return
    UiThreadUtil.runOnUiThread {
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
          activity.setShowWhenLocked(enabled)
          activity.setTurnScreenOn(enabled)
        }
        if (enabled) {
          activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        } else {
          activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
      } catch (_: Throwable) {
      }
    }
  }

  @ReactMethod
  fun isIgnoringBatteryOptimizations(promise: Promise) {
    try {
      val pm = reactCtx.getSystemService(PowerManager::class.java)
      val ignoring = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && pm != null) {
        pm.isIgnoringBatteryOptimizations(reactCtx.packageName)
      } else {
        true
      }
      promise.resolve(ignoring)
    } catch (_: Throwable) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun requestBatteryOptimizationExemption(promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        val pm = reactCtx.getSystemService(PowerManager::class.java)
        if (pm != null && !pm.isIgnoringBatteryOptimizations(reactCtx.packageName)) {
          val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:" + reactCtx.packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          reactCtx.startActivity(intent)
        }
      }
      promise.resolve(true)
    } catch (_: Throwable) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun sendDirectSms(phoneNumbers: ReadableArray, message: String, promise: Promise) {
    try {
      val hasPerm = ContextCompat.checkSelfPermission(
        reactCtx,
        Manifest.permission.SEND_SMS
      ) == PackageManager.PERMISSION_GRANTED
      if (!hasPerm) {
        promise.resolve(false)
        return
      }

      val smsManager: SmsManager = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        reactCtx.getSystemService(SmsManager::class.java)
      } else {
        @Suppress("DEPRECATION")
        SmsManager.getDefault()
      }

      var sentAny = false
      val parts = smsManager.divideMessage(message)
      for (i in 0 until phoneNumbers.size()) {
        val raw = phoneNumbers.getString(i)?.trim() ?: continue
        if (raw.isEmpty()) continue
        try {
          if (parts.size > 1) {
            smsManager.sendMultipartTextMessage(raw, null, parts, null, null)
          } else {
            smsManager.sendTextMessage(raw, null, message, null, null)
          }
          sentAny = true
        } catch (_: Throwable) {
        }
      }
      promise.resolve(sentAny)
    } catch (_: Throwable) {
      promise.resolve(false)
    }
  }
}
`;

const ECHO_GUARD_PACKAGE_KT = `package ${PACKAGE_NAME}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class EchoGuardPackage : ReactPackage {
  override fun createNativeModules(
    reactContext: ReactApplicationContext
  ): List<NativeModule> = listOf(EchoGuardModule(reactContext))

  override fun createViewManagers(
    reactContext: ReactApplicationContext
  ): List<ViewManager<in Nothing, in Nothing>> = emptyList()
}
`;

function addPermissionIfMissing(manifest, permissionName) {
  manifest['uses-permission'] = manifest['uses-permission'] || [];
  const exists = manifest['uses-permission'].some(
    (p) => p.$ && p.$['android:name'] === permissionName
  );
  if (!exists) {
    manifest['uses-permission'].push({
      $: { 'android:name': permissionName },
    });
  }
}

const withBackgroundGuard = (config) => {
  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;

    const requiredPermissions = [
      'android.permission.RECORD_AUDIO',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_LOCATION',
      'android.permission.FOREGROUND_SERVICE_MICROPHONE',
      'android.permission.WAKE_LOCK',
      'android.permission.VIBRATE',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
      'android.permission.USE_FULL_SCREEN_INTENT',
      'android.permission.SEND_SMS',
    ];
    for (const perm of requiredPermissions) {
      addPermissionIfMissing(manifest, perm);
    }

    const application = manifest.application?.[0];
    if (application) {
      application.service = application.service || [];
      if (
        !application.service.some(
          (s) => s.$?.['android:name'] === '.EchoGuardService'
        )
      ) {
        application.service.push({
          $: {
            'android:name': '.EchoGuardService',
            'android:enabled': 'true',
            'android:exported': 'false',
            'android:foregroundServiceType': 'location|microphone',
          },
        });
      }

      if (
        !application.service.some(
          (s) => s.$?.['android:name'] === '.EchoGuardHeadlessTaskService'
        )
      ) {
        application.service.push({
          $: {
            'android:name': '.EchoGuardHeadlessTaskService',
            'android:enabled': 'true',
            'android:exported': 'false',
          },
        });
      }

      application.receiver = application.receiver || [];
      if (
        !application.receiver.some(
          (r) => r.$?.['android:name'] === '.EchoGuardBootReceiver'
        )
      ) {
        application.receiver.push({
          $: {
            'android:name': '.EchoGuardBootReceiver',
            'android:enabled': 'true',
            'android:exported': 'true',
          },
          'intent-filter': [
            {
              action: [
                { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
                { $: { 'android:name': 'android.intent.action.QUICKBOOT_POWERON' } },
                { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
              ],
            },
          ],
        });
      }
    }

    return mod;
  });

  config = withMainApplication(config, (mod) => {
    let contents = mod.modResults.contents;
    if (!contents.includes('add(EchoGuardPackage())')) {
      contents = contents.replace(
        '// add(MyReactNativePackage())',
        '// add(MyReactNativePackage())\n          add(EchoGuardPackage())'
      );
      if (!contents.includes('add(EchoGuardPackage())')) {
        contents = contents.replace(
          'PackageList(this).packages.apply {',
          'PackageList(this).packages.apply {\n          add(EchoGuardPackage())'
        );
      }
    }
    mod.modResults.contents = contents;
    return mod;
  });

  config = withMainActivity(config, (mod) => {
    let contents = mod.modResults.contents;
    if (!contents.includes('import android.content.Intent')) {
      contents = contents.replace(
        'import android.os.Build',
        'import android.content.Intent\nimport android.os.Build'
      );
    }
    if (!contents.includes('handleAlertIntent')) {
      contents = contents.replace(
        'super.onCreate(null)',
        'super.onCreate(null)\n    handleAlertIntent(intent)'
      );
      const hookMethods = `
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    handleAlertIntent(intent)
  }

  private fun handleAlertIntent(intent: Intent?) {
    val reason = intent?.getStringExtra("echoguard_trigger_reason") ?: return
    val ts = intent.getLongExtra("echoguard_trigger_ts", System.currentTimeMillis())
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    }
    EchoGuardModule.setPendingTrigger(reason, ts)
    EchoGuardModule.emitDistressEvent(reason)
  }
`;
      const lastBrace = contents.lastIndexOf('}');
      if (lastBrace !== -1) {
        contents =
          contents.slice(0, lastBrace) + hookMethods + contents.slice(lastBrace);
      }
    }
    mod.modResults.contents = contents;
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    async (mod) => {
      const targetDir = path.join(
        mod.modRequest.platformProjectRoot,
        'app/src/main/java',
        PACKAGE_PATH
      );
      fs.mkdirSync(targetDir, { recursive: true });

      const files = {
        'EchoGuardPrefs.kt': ECHO_GUARD_PREFS_KT,
        'EchoGuardBootReceiver.kt': ECHO_GUARD_BOOT_RECEIVER_KT,
        'EchoGuardHeadlessTaskService.kt': ECHO_GUARD_HEADLESS_SERVICE_KT,
        'EchoGuardService.kt': ECHO_GUARD_SERVICE_KT,
        'EchoGuardModule.kt': ECHO_GUARD_MODULE_KT,
        'EchoGuardPackage.kt': ECHO_GUARD_PACKAGE_KT,
      };

      for (const [filename, content] of Object.entries(files)) {
        fs.writeFileSync(path.join(targetDir, filename), content, 'utf8');
      }
      return mod;
    },
  ]);

  return config;
};

module.exports = withBackgroundGuard;
