// src/mqtt.js
import mqtt from "mqtt";
import { CFG } from "./config.js";
import { prettyKeyName } from "./utils.js";

let client = null;

function resolveMqttUrl() {
  // приоритет: CFG.mqtt.url -> ENV -> явный localhost-заглушка
  return CFG?.mqtt?.url || process.env.MQTT_URL || "mqtt://127.0.0.1:1883";
}

export function connectMQTT() {
  if (client) return;

  const url = resolveMqttUrl();
  const opts = {
    // разумные дефолты переподключения
    reconnectPeriod: 3000,
    connectTimeout: 10_000,
    clean: true,
    // не шумим keepalive'ом слишком часто
    keepalive: 30,
    // добавляем учетные данные из конфига
    ...(CFG.mqtt.username && { username: CFG.mqtt.username }),
    ...(CFG.mqtt.password && { password: CFG.mqtt.password }),
  };

  console.log(`MQTT: connecting to ${url} ...`);
  client = mqtt.connect(url, opts);

  client.on("connect", () => {
    console.log(`MQTT connected: ${url}`);
  });

  client.on("reconnect", () => {
    // короткий информативный лог без спама
    console.log("MQTT reconnecting...");
  });

  client.on("error", (e) => {
    // AggregateError в node:net при попытке к ::1 и 127.0.0.1
    const msg = e?.message || e;
    console.error("MQTT error:", msg);
  });

  client.on("close", () => {
    console.log("MQTT connection closed");
  });
}

function pub(topic, payload, opts) {
  if (!client) return;
  client.publish(topic, payload, { qos: 0, retain: false, ...(opts || {}) });
}

export function publishAllRawAndMetrics(R, metrics, decimals, note) {
  // Публикация «сырых» регистров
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

  // Индивидуальные метрики и агрегаты (полные описательные ключи)
  try {
    for (const [k, v] of Object.entries(metrics)) {
      if (typeof v === "number") {
        const prettyKey = prettyKeyName(k);
        pub(`${CFG.mqtt.base}/metrics/${prettyKey}`, String(v), { retain: CFG.mqtt.retainMetrics });
      }
    }
  } catch { }

  // Сводный state (короткие ключи — как раньше)
  try {
    const stateTopic = `${CFG.mqtt.base}/state`;
    const state = { ts: new Date().toISOString(), ...metrics, note };
    pub(stateTopic, JSON.stringify(state), { retain: CFG.mqtt.retainState });
  } catch { }
}

// Новый: state с «человеческими» именами ключей
export function publishStatePretty(statePretty, note) {
  try {
    const topic = `${CFG.mqtt.base}/state_pretty`;
    const payload = { ...statePretty, note };
    pub(topic, JSON.stringify(payload), { retain: CFG.mqtt.retainState });
  } catch { }
}
