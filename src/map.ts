import fs from "node:fs";
import YAML from "yaml";
import { MetricSpec } from "./types.js";

// минимальный builtin (остальное — в YAML)
const builtinMap: MetricSpec[] = [
  { kind: "u32", regHi: 3, regLo: 4, scale: 0.1, topic: "metrics/pv1W", name: "pv1W" },
  { kind: "u32", regHi: 5, regLo: 6, scale: 0.1, topic: "metrics/pv2W", name: "pv2W" },
  { kind: "u32", regHi: 9, regLo: 10, scale: 0.1, topic: "metrics/outW", name: "outW" },

  { kind: "u16", reg: 17, scale: 0.01, topic: "metrics/battV", name: "battV" },
  { kind: "u16", reg: 18, topic: "metrics/soc", name: "soc" },

  { kind: "u16", reg: 20, scale: 0.1, topic: "metrics/gridV", name: "gridV" },
  { kind: "u16", reg: 21, scale: 0.01, topic: "metrics/gridFreq", name: "gridFreq" },
  { kind: "u16", reg: 22, scale: 0.1, topic: "metrics/acOutV", name: "acOutV" },
  { kind: "u16", reg: 23, scale: 0.01, topic: "metrics/acFreq", name: "acFreq" },

  { kind: "u16", reg: 1, scale: 0.1, topic: "metrics/pv1V", name: "pv1V" },
  { kind: "u16", reg: 2, scale: 0.1, topic: "metrics/pv2V", name: "pv2V" },

  { kind: "i32", regHi: 36, regLo: 37, scale: 0.1, topic: "metrics/gridW", name: "gridW" },
  { kind: "i32", regHi: 77, regLo: 78, scale: 0.1, topic: "metrics/battW", name: "battW" },

  { kind: "u32", regHi: 48, regLo: 49, scale: 0.1, topic: "energy/pv1TodayKWh", name: "pv1TodayKWh" },
  { kind: "u32", regHi: 50, regLo: 51, scale: 0.1, topic: "energy/pv1TotalKWh", name: "pv1TotalKWh" },
  { kind: "u32", regHi: 52, regLo: 53, scale: 0.1, topic: "energy/pv2TodayKWh", name: "pv2TodayKWh" },
  { kind: "u32", regHi: 54, regLo: 55, scale: 0.1, topic: "energy/pv2TotalKWh", name: "pv2TotalKWh" }
];

export function loadMetricMap(mapYamlPath?: string): MetricSpec[] {
  if (!mapYamlPath) return builtinMap;
  try {
    const txt = fs.readFileSync(mapYamlPath, "utf8");
    const parsed = YAML.parse(txt);
    if (Array.isArray(parsed)) {
      return parsed.filter(Boolean) as MetricSpec[];
    }
    console.warn("MAP_YAML: не массив, использую встроенную карту");
    return builtinMap;
  } catch (e: any) {
    console.warn("Не удалось прочитать MAP_YAML:", e?.message ?? e);
    return builtinMap;
  }
}

