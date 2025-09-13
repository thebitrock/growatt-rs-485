import { MetricSpec, NumericDict, MetricsDict } from "./types.js";
import { u32, i32 } from "./utils.js";

function sanitizeU16(v: number): number {
  // Treat typical "invalid" placeholders as NaN
  if (v === 65535 || v >= 65400) return NaN;
  return v;
}

function fmtFwDsp(raw: number | undefined): string | undefined {
  if (!raw || Number.isNaN(raw)) return undefined;
  const A = Math.floor(raw / 10000);
  const BC = Math.floor((raw % 10000) / 100);
  const DE = raw % 100;
  return `${A}.${String(BC).padStart(2, "0")}.${String(DE).padStart(2, "0")}`;
}

/** ====== PV2 ENERGY ESTIMATOR ======
 * In SPF6000 ES firmware, separate PV2 counters are often missing,
 * so we integrate PV2 power over time and publish an estimate in Wh.
 */
let lastTsMs: number | null = null;
let pv2TodayWh_est = 0;   // Wh
let pv2TotalWh_est = 0;   // Wh

function integWh(powerW: number, dtSec: number): number {
  // Wh = W * (seconds / 3600)
  return (powerW * dtSec) / 3600;
}

export function extractMetrics(R: number[], metricMap: MetricSpec[]): MetricsDict {
  const out: MetricsDict = {};
  for (const m of metricMap) {
    try {
      if (m.kind === "u16") {
        const v = sanitizeU16(R[m.reg] ?? 0);
        out[m.name || m.topic] = m.scale ? v * m.scale : v;
      } else if (m.kind === "i16") {
        let v = sanitizeU16(R[m.reg] ?? 0);
        if (v & 0x8000) v = v - 0x10000;
        out[m.name || m.topic] = m.scale ? v * m.scale : v;
      } else if (m.kind === "u32") {
        const hi = sanitizeU16(R[m.regHi] ?? 0);
        const lo = sanitizeU16(R[m.regLo] ?? 0);
        const v = (Number.isNaN(hi) || Number.isNaN(lo)) ? NaN : u32(hi, lo);
        out[m.name || m.topic] = m.scale ? v * m.scale : v;
      } else if (m.kind === "i32") {
        const hi = sanitizeU16(R[m.regHi] ?? 0);
        const lo = sanitizeU16(R[m.regLo] ?? 0);
        const v = (Number.isNaN(hi) || Number.isNaN(lo)) ? NaN : i32(hi, lo);
        out[m.name || m.topic] = m.scale ? v * m.scale : v;
      }
    } catch { }
  }

  // ---- Derived ----
  const pv1W = Number(out.pv1W ?? out["metrics/pv1W"]);
  const pv2W = Number(out.pv2W ?? out["metrics/pv2W"]);
  if (!isNaN(pv1W) || !isNaN(pv2W)) out.pvW = (isNaN(pv1W) ? 0 : pv1W) + (isNaN(pv2W) ? 0 : pv2W);

  const pv1V = Number(out.pv1V ?? out["metrics/pv1V"]);
  const pv2V = Number(out.pv2V ?? out["metrics/pv2V"]);
  if (!isNaN(pv1W) && !isNaN(pv1V) && pv1V > 0) out.pv1A_est = pv1W / pv1V;
  if (!isNaN(pv2W) && !isNaN(pv2V) && pv2V > 0) out.pv2A_est = pv2W / pv2V;

  const gridW = Number(out.gridW ?? out["metrics/gridW"]);     // +import / -export
  if (!isNaN(gridW)) {
    out.gridImportW = Math.max(gridW, 0);
    out.gridExportW = Math.max(-gridW, 0);
  }

  const battV = Number(out.battV ?? out["metrics/battV"]);
  const battW = Number(out.battW ?? out["metrics/battW"]);     // +discharge / -charge
  if (!isNaN(battW) && !isNaN(battV) && battV > 0) out.battA = battW / battV;

  // Native (from registers) energies in kWh
  const pv1Today = Number(out.pv1TodayKWh ?? out["energy/pv1TodayKWh"]);
  const pv2Today = Number(out.pv2TodayKWh ?? out["energy/pv2TodayKWh"]);
  const pv1Total = Number(out.pv1TotalKWh ?? out["energy/pv1TotalKWh"]);
  const pv2Total = Number(out.pv2TotalKWh ?? out["energy/pv2TotalKWh"]);

  // PV2 integration in Wh, if "native" PV2 energies are missing
  const now = Date.now();
  const dtSec = lastTsMs == null ? 0 : Math.max(0, (now - lastTsMs) / 1000);
  lastTsMs = now;

  const pv2NativeMissing = Number.isNaN(pv2Today) || pv2Today === 0;
  if (pv2NativeMissing && !Number.isNaN(pv2W) && pv2W > 10) { // noise threshold ~10W
    const incWh = integWh(pv2W, dtSec);
    pv2TodayWh_est += incWh;
    pv2TotalWh_est += incWh;
  }

  // Total energies from "native" registers
  // (individual pv1*/pv2* metrics not published — avoid duplication/zeros)
  const sumToday = (isNaN(pv1Today) ? 0 : pv1Today) + (isNaN(pv2Today) ? 0 : pv2Today);
  const sumTotal = (isNaN(pv1Total) ? 0 : pv1Total) + (isNaN(pv2Total) ? 0 : pv2Total);

  out.pvTodayKWh = sumToday;
  out.pvTotalKWh = sumTotal;

  // If PV2 is missing — publish Wh estimate and adjust sum with its share (kWh)
  if (pv2NativeMissing) {
    out.pv2TodayWh_est = pv2TodayWh_est;
    out.pv2TotalWh_est = pv2TotalWh_est;

    out.pvTodayKWh += pv2TodayWh_est / 1000;
    out.pvTotalKWh += pv2TotalWh_est / 1000;
  }

  // Human-readable DSP version
  const raw = Number(out.fwDspVerRaw ?? out["info/fwDspVerRaw"]);
  const ver = fmtFwDsp(Number.isNaN(raw) ? undefined : raw);
  if (ver) out.fwDspVersion = ver;

  // Remove "extra" fields if they accidentally got into out from the map
  delete (out as any).pv1TodayKWh;
  delete (out as any).pv1TotalKWh;
  delete (out as any).pv2TodayKWh;
  delete (out as any).pv2TotalKWh;

  return out;
}
