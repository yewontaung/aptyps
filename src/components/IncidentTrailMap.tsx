import React, { createElement, useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { createAudioPlayer } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { GeoPoint } from '../types';
import { classifyMovementSpeed } from '../services/localAiService';
import { openGoogleMapsPin } from '../services/deviceService';
import { useLanguage } from '../i18n/LanguageContext';

interface IncidentTrailMapProps {
  originLocation?: GeoPoint;
  liveLocation?: GeoPoint;
  speedKmh?: number;
  audioUri?: string;
  isRecordingAudio?: boolean;
  height?: number;
}

function buildLeafletHtml(
  origin: GeoPoint,
  live: GeoPoint,
  speedLabel: string,
  isEn: boolean
): string {
  // If origin and live are identical, nudge live slightly (~35m) only when distinct point isn't present yet?
  // Actually keep exact real coordinates; if distance < 0.00008, offset marker anchor slightly in pixels or keep exact.
  const sameSpot =
    Math.abs(origin.latitude - live.latitude) < 0.00005 &&
    Math.abs(origin.longitude - live.longitude) < 0.00005;

  const pin2Lat = sameSpot ? live.latitude + 0.00035 : live.latitude;
  const pin2Lng = sameSpot ? live.longitude + 0.00035 : live.longitude;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="referrer" content="strict-origin-when-cross-origin" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #EFEAE1; font-family: system-ui, -apple-system, sans-serif; }
    .pin-origin {
      width: 22px; height: 22px; border-radius: 50%;
      background: #D97706; border: 3px solid #FFFFFF;
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
    }
    .pin-live-wrap { position: relative; width: 26px; height: 26px; }
    .pin-live-pulse {
      position: absolute; inset: -8px; border-radius: 50%;
      background: rgba(148, 27, 37, 0.28);
      animation: pulse 1.6s infinite ease-out;
    }
    .pin-live-core {
      position: absolute; inset: 2px; border-radius: 50%;
      background: #941B25; border: 3px solid #FFFFFF;
      box-shadow: 0 2px 8px rgba(116,17,22,0.55);
    }
    @keyframes pulse {
      0% { transform: scale(0.7); opacity: 0.95; }
      100% { transform: scale(1.7); opacity: 0; }
    }
    .leaflet-popup-content-wrapper {
      background: #FFFCF8; color: #4F1115; border-radius: 12px;
      border: 1px solid #EDE4D9; font-size: 12px; font-weight: 600;
    }
    .leaflet-control-attribution { font-size: 9px !important; background: rgba(255,252,248,0.75) !important; }
    #offlineFallback {
      display: none; width: 100%; height: 100%;
      align-items: center; justify-content: center; flex-direction: column;
      background: #F6F0E4; color: #4F1115; text-align: center; padding: 14px; box-sizing: border-box;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="offlineFallback">
    <div style="font-weight:800;font-size:13px;margin-bottom:6px;">🗺️ Offline GPS Trail Mode</div>
    <div style="font-size:11px;color:#6e5a55;">Pin 1 (${isEn ? 'Origin' : 'စဖြစ်ရာနေရာ'}): ${origin.latitude.toFixed(4)}, ${origin.longitude.toFixed(4)}</div>
    <div style="font-size:11px;color:#941B25;font-weight:700;margin-top:4px;">Pin 2 (${isEn ? 'Live' : 'ယခု'}): ${live.latitude.toFixed(4)}, ${live.longitude.toFixed(4)}</div>
  </div>
  <script>
    (function() {
      if (typeof L === 'undefined') {
        document.getElementById('map').style.display = 'none';
        document.getElementById('offlineFallback').style.display = 'flex';
        return;
      }
      var p1 = [${origin.latitude}, ${origin.longitude}];
      var p2 = [${pin2Lat}, ${pin2Lng}];
      var map = L.map('map', { zoomControl: false }).setView(p2, 16);

      // Primary: Official OpenStreetMap tiles (renders Myanmar street names, zero API key)
      var osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(map);

      // Automatic fallback to Esri World Street Map if OSM blocks referrer
      var switchedFallback = false;
      osmLayer.on('tileerror', function() {
        if (!switchedFallback) {
          switchedFallback = true;
          map.removeLayer(osmLayer);
          L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap / Esri'
          }).addTo(map);
        }
      });

      var originIcon = L.divIcon({
        className: '',
        html: '<div class="pin-origin"></div>',
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });

      var liveIcon = L.divIcon({
        className: '',
        html: '<div class="pin-live-wrap"><div class="pin-live-pulse"></div><div class="pin-live-core"></div></div>',
        iconSize: [26, 26],
        iconAnchor: [13, 13]
      });

      var m1 = L.marker(p1, { icon: originIcon }).addTo(map)
        .bindPopup(${JSON.stringify(isEn ? '📍 Incident Origin (Pin 1)<br/>15s audio evidence captured here' : '📍 စဖြစ်ပွားရာနေရာ (Pin 1)<br/>15s အသံသက်သေ ဖမ်းယူခဲ့သည့်နေရာ')});

      var m2 = L.marker(p2, { icon: liveIcon }).addTo(map)
        .bindPopup(${JSON.stringify(isEn ? '🔴 Current Location (Pin 2)<br/>' : '🔴 လက်ရှိတည်နေရာ (Pin 2)<br/>')} + ${JSON.stringify(speedLabel)});

      var line = L.polyline([p1, p2], {
        color: '#741116',
        weight: 4,
        dashArray: '7, 7',
        opacity: 0.9
      }).addTo(map);

      map.fitBounds(line.getBounds(), { padding: [36, 36], maxZoom: 16 });
    })();
  </script>
</body>
</html>`;
}

export function IncidentTrailMap({
  originLocation,
  liveLocation,
  speedKmh = 0,
  audioUri,
  isRecordingAudio = false,
  height = 215,
}: IncidentTrailMapProps) {
  const { language, L } = useLanguage();
  const isEn = language === 'en';
  const origin = originLocation ?? { latitude: 16.8409, longitude: 96.1735 };
  const live = liveLocation ?? origin;
  const movement = classifyMovementSpeed(speedKmh);
  const movementLabel = isEn ? movement.labelEn : movement.labelMy;

  const [isPlaying, setIsPlaying] = useState(false);
  const [playerObj, setPlayerObj] = useState<AudioPlayer | null>(null);

  useEffect(() => {
    return () => {
      playerObj?.remove();
    };
  }, [playerObj]);

  const html = useMemo(
    () => buildLeafletHtml(origin, live, movementLabel, isEn),
    [origin.latitude, origin.longitude, live.latitude, live.longitude, movementLabel, isEn]
  );

  const handleToggleAudioPin = () => {
    if (isRecordingAudio) {
      Alert.alert(
        L('အသံဖမ်းနေဆဲ', 'Recording Active'),
        L('၁၅ စက္ကန့် အသံသက်သေ ဖမ်းယူနေဆဲ ဖြစ်ပါသည်။', 'Still capturing 15-second audio evidence.')
      );
      return;
    }
    if (isPlaying) {
      playerObj?.pause();
      setIsPlaying(false);
      return;
    }
    if (!audioUri) {
      Alert.alert(
        '15s Audio Pin',
        L(
          'စဖြစ်ပွားရာ Pin 1 တွင် ဖမ်းထားသော ၁၅ စက္ကန့် အသံသက်သေ (Demo Sample)။ တကယ့် SOS ဖမ်းပြီးပါက အသံအစစ် ပွင့်လာပါမည်။',
          '15-second audio evidence marker at Origin Pin 1 (Demo Sample). Trigger a real SOS to play live recorded audio.'
        )
      );
      return;
    }
    try {
      playerObj?.remove();
      const player = createAudioPlayer({ uri: audioUri });
      setPlayerObj(player);
      setIsPlaying(true);
      player.addListener('playbackStatusUpdate', (st) => {
        if (st.didJustFinish) setIsPlaying(false);
      });
      player.play();
    } catch {
      Alert.alert(L('အမှား', 'Error'), L('အသံဖိုင် ဖွင့်၍မရပါ။', 'Unable to play audio clip.'));
    }
  };

  return (
    <View className="rounded-2xl border border-[#EDE4D9] overflow-hidden bg-[#FFFCF8]">
      {/* Map Header Legend */}
      <View className="px-3.5 py-2 bg-[#F6F0E4] border-b border-[#EDE4D9] flex-row items-center justify-between">
        <View className="flex-row items-center gap-3">
          <View className="flex-row items-center gap-1">
            <View className="w-2.5 h-2.5 rounded-full bg-amber-600" />
            <Text className="text-[11px] font-bold text-[#4F1115]">
              {L('Pin 1: စဖြစ်ရာ', 'Pin 1: Origin')}
            </Text>
          </View>
          <View className="flex-row items-center gap-1">
            <View className="w-2.5 h-2.5 rounded-full bg-[#941B25]" />
            <Text className="text-[11px] font-bold text-[#941B25]">
              {L('Pin 2: ယခု', 'Pin 2: Live')}
            </Text>
          </View>
        </View>
        <View className="px-2 py-0.5 rounded-full bg-[#741116]">
          <Text className="text-[10px] font-bold text-white">
            {movement.state === 'vehicle'
              ? `🚗 ${speedKmh} km/h`
              : movement.state === 'walking'
              ? `🚶 ${speedKmh} km/h`
              : L('📍 ရပ်နေသည်', '📍 Stationary')}
          </Text>
        </View>
      </View>

      {/* Interactive Leaflet + OpenStreetMap Container */}
      <View style={{ height, width: '100%', position: 'relative' }}>
        {Platform.OS === 'web' ? (
          createElement('iframe', {
            srcDoc: html,
            title: '4Safe Incident Trail Map',
            style: { width: '100%', height: '100%', border: 'none' },
          })
        ) : (
          <WebView
            originWhitelist={['*']}
            source={{ html, baseUrl: 'https://4safe.aptyps.org/' }}
            style={{ flex: 1, backgroundColor: '#EFEAE1' }}
            javaScriptEnabled
            domStorageEnabled
            scrollEnabled={false}
          />
        )}

        {/* Floating Pin 1 Audio Evidence Pill */}
        <TouchableOpacity
          onPress={handleToggleAudioPin}
          activeOpacity={0.85}
          className="absolute bottom-2.5 left-2.5 bg-[#FFFCF8] border-2 border-[#741116] rounded-full px-3 py-1.5 flex-row items-center gap-1.5 shadow"
        >
          <View className="w-5 h-5 rounded-full bg-[#741116] items-center justify-center">
            <Ionicons
              name={isPlaying ? 'pause' : isRecordingAudio ? 'mic' : 'play'}
              size={11}
              color="#FFFFFF"
            />
          </View>
          <Text className="text-[11px] font-extrabold text-[#4F1115]">
            {isRecordingAudio
              ? L('အသံဖမ်းနေဆဲ...', 'Recording audio...')
              : isPlaying
              ? L('ဖွင့်ပြနေသည်...', 'Playing audio...')
              : L('Pin 1 • 15s အသံနားထောင်ရန်', 'Pin 1 • Play 15s Audio')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Footer Bar: Movement Description + 1-Tap Google Maps Directions */}
      <View className="px-3.5 py-2.5 bg-[#FFFCF8] border-t border-[#EDE4D9] flex-row items-center justify-between">
        <Text className="text-[11px] text-[#6e5a55] font-semibold flex-1 mr-2" numberOfLines={1}>
          {movementLabel}
        </Text>
        <TouchableOpacity
          onPress={() => openGoogleMapsPin(live.latitude, live.longitude)}
          activeOpacity={0.8}
          className="px-3 py-1.5 rounded-xl bg-[#F6F0E4] border border-[#741116] flex-row items-center gap-1"
        >
          <Ionicons name="navigate" size={12} color="#741116" />
          <Text className="text-[11px] font-bold text-[#741116]">
            {L('Google Maps လမ်းညွှန်', 'Open Google Maps')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
