import { CFG, SHOULD_DUMP } from "./config.js";
import { loadMetricMap } from "./map.js";
import { connectModbus, modbus, modbusConnected, readMergedOnce } from "./modbus.js";
import { extractMetrics } from "./metrics.js";
import { connectMQTT, publishAllRawAndMetrics, publishStatePretty } from "./mqtt.js";
import { ensureCSV, csvAppend } from "./csv.js";
import { buildDecimals, sleep, roundBy, prettyKeyName } from "./utils.js";

// ---- robust logging for warnings & crashes ----
process.on("warning", (w) => {
  console.warn("[WARNING]", w.name, w.message);
  if (w.stack) console.warn(w.stack);
});
process.on("uncaughtException", (err) => {
  const asObj = (e: any) => {
    if (e instanceof Error) return { name: e.name, message: e.message, stack: e.stack };
    try { return { thrown: JSON.stringify(e), stack: (e && e.stack) || undefined }; } catch { return { thrown: String(e) }; }
  };
  console.error("[UNCAUGHT_EXCEPTION]", asObj(err));
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  const asObj = (e: any) => {
    if (e instanceof Error) return { name: e.name, message: e.message, stack: e.stack };
    try { return { thrown: JSON.stringify(e), stack: (e && e.stack) || undefined }; } catch { return { thrown: String(e) }; }
  };
  console.error("[UNHANDLED_REJECTION]", asObj(reason));
  process.exit(1);
});

// флаг логирования state в консоль
const LOG_STATE = process.env.LOG_STATE === "1";

const decimals = buildDecimals(CFG.decimalsJson);
const metricMap = loadMetricMap(CFG.mapYaml);

function dumpIndexesOnce(R: number[]) {
  if (!SHOULD_DUMP) return;
  const n = R.length;
  const out: string[] = [];
  const line = (i: number) => `[${String(i).padStart(2, "0")}] = ${R[i]}`;
  const mode = CFG.dumpIndexes; // "head" | "tail" | "all"
  if ((globalThis as any).__dumped) return;

  if (mode === "head") {
    const lim = Math.min(32, n);
    for (let i = 0; i < lim; i++) out.push(line(i));
  } else if (mode === "tail") {
    const lim = Math.min(32, n);
    for (let i = n - lim; i < n; i++) out.push(line(i));
  } else if (mode === "all") {
    for (let i = 0; i < n; i++) out.push(line(i));
  }

  console.log(out.join("\n"));
  (globalThis as any).__dumped = true;
}

function buildReadNote(): string {
  const ranges = CFG.readRanges.map(([s, c]) => `${s}..${s + c - 1}`).join(", ");
  return `FC4/InputRegs merged ranges: ${ranges}; pause ≥1s`;
}

function buildPrettyObject(metrics: Record<string, any>) {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(metrics)) {
    const name = prettyKeyName(k);
    out[name] = v;
  }
  return out;
}

async function main() {
  ensureCSV();
  connectMQTT();
  await connectModbus();

  const note = buildReadNote();

  while (true) {
    try {
      if (!modbusConnected) await connectModbus();

      const R = await readMergedOnce();

      // Разовый дамп индексов
      dumpIndexesOnce(R);

      // Извлечь метрики (краткие ключи)
      const metrics = extractMetrics(R, metricMap);

      // Округление для всех числовых значений
      const rounded: any = {};
      for (const [k, v] of Object.entries(metrics)) {
        rounded[k] = typeof v === "number" ? roundBy(k, v, decimals) : v;
      }

      // Человеческие имена
      const pretty = buildPrettyObject(rounded);

      // Консольный лог
      if (LOG_STATE) {
        console.log({ ts: new Date().toISOString(), ...pretty });
      }

      // Публикация (как раньше) — по коротким ключам:
      publishAllRawAndMetrics(R, rounded, decimals, note);

      // Дополнительно — публикуем state_pretty с полными именами
      publishStatePretty({ ts: new Date().toISOString(), ...pretty }, note);

      // CSV лог (с полными именами — удобнее читать)
      if (CFG.csvPath) {
        csvAppend({ ts: new Date().toISOString(), ...pretty });
      }
    } catch (err: any) {
      console.error("Modbus read error:", err?.message || err);
      try { modbus.close(); } catch { }
      (globalThis as any).__dumped = false;
    }

    await sleep(CFG.periodMs);
  }
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
