// src/mqtt.js
import mqtt, { MqttClient } from "mqtt";
import { CFG } from "./config.js";
import { prettyKeyName } from "./utils.js";
import { MetricsDict } from "./types.js";

let client: MqttClient | null = null;

function resolveMqttUrl() {
  // priority: CFG.mqtt.url -> ENV -> explicit localhost fallback
  return CFG?.mqtt?.url || process.env.MQTT_URL || "mqtt://127.0.0.1:1883";
}

export function connectMQTT() {
  if (client) return;

  const url = resolveMqttUrl();
  const opts = {
    // reasonable reconnection defaults
    reconnectPeriod: 3000,
    connectTimeout: 10_000,
    clean: true,
    // don't spam with keepalive too often
    keepalive: 30,
    // add credentials from config
    ...(CFG.mqtt.username && { username: CFG.mqtt.username }),
    ...(CFG.mqtt.password && { password: CFG.mqtt.password }),
  };

  console.log(`MQTT: connecting to ${url} ...`);
  client = mqtt.connect(url, opts);

  client.on("connect", () => {
    console.log(`MQTT connected: ${url}`);
  });

  client.on("reconnect", () => {
    // short informative log without spam
    console.log("MQTT reconnecting...");
  });

  client.on("error", (e) => {
    // AggregateError in node:net when trying ::1 and 127.0.0.1
    const msg = e?.message || e;
    console.error("MQTT error:", msg);
  });

  client.on("close", () => {
    console.log("MQTT connection closed");
  });
}

function pub(topic: string, payload: string, opts?: any): void {
  if (!client) return;
  client.publish(topic, payload, { qos: 0, retain: false, ...(opts || {}) });
}

export function publishAllRawAndMetrics(R: number[], metrics: MetricsDict, decimals: any, note?: string): void {
  // Publishing "raw" registers
  try {
    const rawTopic = `${CFG.mqtt.base}/raw/input_regs`;
    const raw = {
      ts: new Date().toISOString(),
      start: CFG.readRanges?.[0]?.[0] ?? 0,
      count: R.length,
      data: R,
    };
    pub(rawTopic, JSON.stringify(raw), {});
  } catch { }

  // Individual metrics and aggregates (full descriptive keys)
  try {
    for (const [k, v] of Object.entries(metrics)) {
      if (typeof v === "number") {
        const prettyKey = prettyKeyName(k);
        pub(`${CFG.mqtt.base}/metrics/${prettyKey}`, String(v), { retain: CFG.mqtt.retainMetrics });
      }
    }
  } catch { }

  // Summary state (short keys — as before)
  try {
    const stateTopic = `${CFG.mqtt.base}/state`;
    const state = { ts: new Date().toISOString(), ...metrics, note };
    pub(stateTopic, JSON.stringify(state), { retain: CFG.mqtt.retainState });
  } catch { }
}

// New: state with "human-readable" key names
export function publishStatePretty(statePretty: MetricsDict, note?: string): void {
  try {
    const topic = `${CFG.mqtt.base}/state_pretty`;
    const payload = { ...statePretty, note };
    pub(topic, JSON.stringify(payload), { retain: CFG.mqtt.retainState });
  } catch { }
}
