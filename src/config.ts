import "dotenv/config";
import { ReadRange } from "./types.js";

function parseJSON<T>(s: string | undefined, fallback: T): T {
  if (!s) return fallback;
  try { return JSON.parse(s) as T; } catch { return fallback; }
}

export const CFG = {
  modbusMode: (process.env.MODBUS_MODE || "rtu").toLowerCase() as "rtu" | "tcp",
  serial: {
    port: process.env.PORT || "/dev/ttyUSB0",
    baud: Number(process.env.BAUD || 9600),
    parity: (process.env.PARITY || "none") as "none" | "even" | "odd",
    dataBits: Number(process.env.DATABITS || 8),
    stopBits: Number(process.env.STOPBITS || 1),
  },
  tcp: {
    host: process.env.MODBUS_TCP_HOST || "",
    port: Number(process.env.MODBUS_TCP_PORT || 502),
  },
  slaveId: Number(process.env.SLAVE_ID || 1),
  timeoutMs: Number(process.env.MODBUS_TIMEOUT_MS || 2000),
  readRanges: parseJSON<ReadRange[]>(process.env.READ_RANGES_JSON, [[0,45],[45,45]]),
  periodMs: Math.max(1000, Number(process.env.PERIOD_MS || 1000)),

  mqtt: {
    url: process.env.MQTT_URL,
    base: (process.env.MQTT_BASE || "home/solar/spf6000").replace(/\/+$/, ""),
    username: process.env.MQTT_USERNAME,
    password: process.env.MQTT_PASSWORD,
    retainMetrics: /^true$/i.test(process.env.METRICS_RETAIN || "false"),
    retainState:   /^true$/i.test(process.env.STATE_RETAIN   || "false"),
  },

  mapYaml: process.env.MAP_YAML,
  dumpIndexes: (process.env.DUMP_INDEXES || "").toLowerCase(), // head|tail|all|''

  decimalsJson: process.env.DECIMALS_JSON,

  csvPath: process.env.CSV || "spf_telemetry.csv",
};

export const SHOULD_DUMP = CFG.dumpIndexes === "head" || CFG.dumpIndexes === "tail" || CFG.dumpIndexes === "all";

