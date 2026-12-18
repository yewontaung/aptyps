import { FamilyRelayEvent } from '../types';

const MQTT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const SESSION_DEVICE_ID = `dev-${Math.random().toString(36).slice(2, 9)}`;

export function getSessionDeviceId(): string {
  return SESSION_DEVICE_ID;
}

function getRoomTopic(roomCode: string): string {
  const clean = (roomCode || '8829').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return `4safe/aptyps/room/${clean || '8829'}`;
}

function encodeUtf8(str: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const utf8 = unescape(encodeURIComponent(str));
  const arr = new Uint8Array(utf8.length);
  for (let i = 0; i < utf8.length; i++) {
    arr[i] = utf8.charCodeAt(i);
  }
  return arr;
}

function decodeUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder().decode(bytes);
  }
  let s = '';
  for (let i = 0; i < bytes.length; i++) {
    s += String.fromCharCode(bytes[i]);
  }
  return decodeURIComponent(escape(s));
}

function encodeMqttString(str: string): Uint8Array {
  const b = encodeUtf8(str);
  const out = new Uint8Array(2 + b.length);
  out[0] = (b.length >> 8) & 0xff;
  out[1] = b.length & 0xff;
  out.set(b, 2);
  return out;
}

function encodeRemainingLength(len: number): number[] {
  const bytes: number[] = [];
  let x = len;
  do {
    let encoded = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encoded |= 128;
    bytes.push(encoded);
  } while (x > 0);
  return bytes;
}

function buildPacket(headerByte: number, parts: Uint8Array[]): Uint8Array {
  const bodyLen = parts.reduce((acc, p) => acc + p.length, 0);
  const remLenBytes = encodeRemainingLength(bodyLen);
  const packet = new Uint8Array(1 + remLenBytes.length + bodyLen);
  packet[0] = headerByte;
  for (let i = 0; i < remLenBytes.length; i++) {
    packet[1 + i] = remLenBytes[i];
  }
  let offset = 1 + remLenBytes.length;
  for (const p of parts) {
    packet.set(p, offset);
    offset += p.length;
  }
  return packet;
}

function buildConnectPacket(clientId: string): Uint8Array {
  const varHeader = new Uint8Array([
    0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, // "MQTT"
    0x04, // Protocol level 4 (3.1.1)
    0x02, // Clean session
    0x00, 0x28, // Keepalive 40s
  ]);
  return buildPacket(0x10, [varHeader, encodeMqttString(clientId)]);
}

function buildSubscribePacket(packetId: number, topic: string): Uint8Array {
  const idBytes = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const qosByte = new Uint8Array([0x00]);
  return buildPacket(0x82, [idBytes, encodeMqttString(topic), qosByte]);
}

function buildPublishPacket(topic: string, message: string): Uint8Array {
  return buildPacket(0x30, [encodeMqttString(topic), encodeUtf8(message)]);
}

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  if (a.length === 0) return b;
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function parseMqttFrames(
  buffer: Uint8Array,
  onPacket: (packetType: number, body: Uint8Array) => void
): Uint8Array {
  let offset = 0;
  while (offset < buffer.length) {
    const header = buffer[offset];
    let multiplier = 1;
    let remLen = 0;
    let idx = offset + 1;
    let encodedByte = 0;
    let incomplete = false;

    do {
      if (idx >= buffer.length) {
        incomplete = true;
        break;
      }
      encodedByte = buffer[idx++];
      remLen += (encodedByte & 127) * multiplier;
      multiplier *= 128;
    } while ((encodedByte & 128) !== 0);

    if (incomplete || idx + remLen > buffer.length) {
      break;
    }

    const body = buffer.slice(idx, idx + remLen);
    onPacket(header, body);
    offset = idx + remLen;
  }
  return offset === 0 ? buffer : buffer.slice(offset);
}

// Active subscription socket tracked for fast zero-latency publishes in the same room
let activeRoomState: {
  topic: string;
  ws: WebSocket;
  ready: boolean;
  lastRxAt: number;
  awaitingPong: ((ok: boolean) => void) | null;
} | null = null;

function openSocketPromise(
  brokerIndex: number,
  topic: string,
  payloadStr: string
): Promise<boolean> {
  return new Promise((resolve) => {
    if (brokerIndex >= MQTT_BROKERS.length) {
      resolve(false);
      return;
    }

    let settled = false;
    let ws: WebSocket;
    try {
      ws = new WebSocket(MQTT_BROKERS[brokerIndex], 'mqtt');
      ws.binaryType = 'arraybuffer';
    } catch {
      openSocketPromise(brokerIndex + 1, topic, payloadStr).then(resolve);
      return;
    }

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        ws.close();
      } catch {
        // Ignore close error
      }
      if (!ok && brokerIndex + 1 < MQTT_BROKERS.length) {
        openSocketPromise(brokerIndex + 1, topic, payloadStr).then(resolve);
      } else {
        resolve(ok);
      }
    };

    const timer = setTimeout(() => finish(false), 2200);
    let rxBuffer: Uint8Array<ArrayBufferLike> = new Uint8Array(0);

    ws.onopen = () => {
      const pubId = `4safe-pub-${SESSION_DEVICE_ID}-${Math.random().toString(36).slice(2, 6)}`;
      ws.send(buildConnectPacket(pubId));
    };

    ws.onmessage = (evt) => {
      const chunk =
        evt.data instanceof ArrayBuffer
          ? new Uint8Array(evt.data)
          : new Uint8Array(0);
      rxBuffer = concatBytes(rxBuffer, chunk);
      rxBuffer = parseMqttFrames(rxBuffer, (header) => {
        if ((header & 0xf0) === 0x20) {
          // CONNACK received -> publish immediately
          ws.send(buildPublishPacket(topic, payloadStr));
          setTimeout(() => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              try {
                ws.close();
              } catch {
                // Ignore
              }
              resolve(true);
            }
          }, 120);
        }
      });
    };

    ws.onerror = () => finish(false);
    ws.onclose = () => {
      if (!settled) finish(false);
    };
  });
}

/**
 * Broadcasts a Safety Circle event via MQTT-over-WSS (zero CORS, zero rate limits).
 * Uses the already-open room WebSocket when ready for <50ms delivery,
 * or opens a transient broker connection if needed.
 */
export async function publishFamilyEvent(
  roomCode: string,
  payload: Omit<FamilyRelayEvent, 'senderDeviceId'>
): Promise<boolean> {
  if (!roomCode.trim()) return false;
  const topic = getRoomTopic(roomCode);
  const fullPayload: FamilyRelayEvent = {
    ...payload,
    senderDeviceId: SESSION_DEVICE_ID,
  };
  const json = JSON.stringify(fullPayload);

  if (
    activeRoomState &&
    activeRoomState.topic === topic &&
    activeRoomState.ready &&
    activeRoomState.ws.readyState === WebSocket.OPEN
  ) {
    const state = activeRoomState;
    const freshRecently = Date.now() - state.lastRxAt < 4000;
    const alive = freshRecently
      ? true
      : await new Promise<boolean>((resolve) => {
          const t = setTimeout(() => {
            if (state.awaitingPong) state.awaitingPong = null;
            resolve(false);
          }, 1500);
          state.awaitingPong = (ok: boolean) => {
            clearTimeout(t);
            resolve(ok);
          };
          try {
            state.ws.send(new Uint8Array([0xc0, 0x00])); // MQTT PINGREQ
          } catch {
            clearTimeout(t);
            state.awaitingPong = null;
            resolve(false);
          }
        });

    if (alive) {
      try {
        state.ws.send(buildPublishPacket(topic, json));
        return true;
      } catch {
        // Fall through to transient socket
      }
    } else {
      try {
        state.ws.close();
      } catch {
        // Ignore
      }
      if (activeRoomState === state) activeRoomState = null;
    }
  }

  return openSocketPromise(0, topic, json);
}

/**
 * Subscribes to a Safety Circle room over persistent MQTT-over-WSS.
 * Automatically handles broker fallback, keepalive pings, and reconnects.
 */
export function subscribeFamilyRoom(
  roomCode: string,
  onEvent: (event: FamilyRelayEvent) => void,
  onSubscribed?: () => void
): () => void {
  const topic = getRoomTopic(roomCode);
  let disposed = false;
  let brokerIdx = 0;
  let currentWs: WebSocket | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanupTimers = () => {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const connect = () => {
    if (disposed) return;
    cleanupTimers();

    const url = MQTT_BROKERS[brokerIdx % MQTT_BROKERS.length];
    let ws: WebSocket;
    try {
      ws = new WebSocket(url, 'mqtt');
      ws.binaryType = 'arraybuffer';
    } catch {
      brokerIdx += 1;
      reconnectTimer = setTimeout(connect, 1800);
      return;
    }
    currentWs = ws;
    let rxBuffer: Uint8Array<ArrayBufferLike> = new Uint8Array(0);
    let subscribedAcked = false;
    let socketClosed = false;

    const scheduleReconnect = () => {
      if (socketClosed) return;
      socketClosed = true;
      if (activeRoomState?.ws === ws) {
        activeRoomState = null;
      }
      cleanupTimers();
      if (!disposed) {
        if (!subscribedAcked) brokerIdx += 1;
        reconnectTimer = setTimeout(connect, 2000);
      }
    };

    ws.onopen = () => {
      if (disposed) {
        ws.close();
        return;
      }
      const cid = `4safe-${SESSION_DEVICE_ID}-${Math.random().toString(36).slice(2, 6)}`;
      ws.send(buildConnectPacket(cid));
    };

    ws.onmessage = (evt) => {
      if (disposed) return;
      const chunk =
        evt.data instanceof ArrayBuffer
          ? new Uint8Array(evt.data)
          : new Uint8Array(0);
      rxBuffer = concatBytes(rxBuffer, chunk);

      rxBuffer = parseMqttFrames(rxBuffer, (header, body) => {
        if (activeRoomState?.ws === ws) {
          activeRoomState.lastRxAt = Date.now();
        }
        const type = header & 0xf0;
        if (type === 0x20) {
          // CONNACK -> subscribe to room topic
          ws.send(buildSubscribePacket(1, topic));
          pingTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              try {
                ws.send(new Uint8Array([0xc0, 0x00])); // PINGREQ
              } catch {
                // Ignore
              }
            }
          }, 25000);
        } else if (type === 0x90) {
          // SUBACK -> room is live!
          subscribedAcked = true;
          activeRoomState = {
            topic,
            ws,
            ready: true,
            lastRxAt: Date.now(),
            awaitingPong: null,
          };
          onSubscribed?.();
        } else if (type === 0xd0) {
          // PINGRESP -> confirm socket is truly online
          if (activeRoomState?.ws === ws) {
            activeRoomState.lastRxAt = Date.now();
            const cb = activeRoomState.awaitingPong;
            activeRoomState.awaitingPong = null;
            cb?.(true);
          }
        } else if (type === 0x30) {
          // Incoming PUBLISH
          if (body.length < 2) return;
          const tLen = (body[0] << 8) | body[1];
          const qos = (header & 0x06) >> 1;
          const payloadStart = 2 + tLen + (qos > 0 ? 2 : 0);
          if (payloadStart > body.length) return;
          try {
            const msgStr = decodeUtf8(body.slice(payloadStart));
            const ev = JSON.parse(msgStr) as FamilyRelayEvent;
            if (ev && ev.eventType && ev.incidentId) {
              onEvent(ev);
            }
          } catch {
            // Ignore malformed JSON payloads
          }
        }
      });
    };

    ws.onerror = () => scheduleReconnect();
    ws.onclose = () => scheduleReconnect();
  };

  connect();

  return () => {
    disposed = true;
    cleanupTimers();
    if (activeRoomState?.ws === currentWs) {
      activeRoomState = null;
    }
    try {
      currentWs?.close();
    } catch {
      // Ignore
    }
  };
}
