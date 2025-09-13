// src/utils.ts
import { DecimalsDict } from "./types.js";

export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
export const u32 = (hi: number, lo: number) => ((hi & 0xffff) * 65536 + (lo & 0xffff));
export function i32(hi: number, lo: number) {
  const u = u32(hi, lo);
  return u > 0x7fffffff ? u - 0x100000000 : u;
}

/** Дефолтные правила округления для метрик.
 * По умолчанию — 2 знака после запятой.
 * W/VA/проценты — целые; kWh — 2; оценки в Wh — целые.
 */
const DEFAULT_DECIMALS: DecimalsDict = {
  // Watts / VA
  pv1W: 0, pv2W: 0, pvW: 0, outW: 0, gridW: 0, gridImportW: 0, gridExportW: 0, battW: 0, acChrW: 0,
  outVA: 0, gridVA: 0, acChrVA: 0,

  // Токи и производные
  pv1A_est: 2, pv2A_est: 2, battA: 2, totalChgA: 2, totalDischgA: 2, acChrBattA: 2, paraChgA: 2,

  // Напряжения / частоты
  pv1V: 2, pv2V: 2, battV: 2, busV: 2, battPortV: 2, battBusV: 2,
  gridV: 2, acOutV: 2, outDCV: 2, gridFreq: 2, acFreq: 2,

  // Температуры / проценты
  tempInvC: 2, tempDcDcC: 2, buck2NTC: 2, loadPct: 2, invFanPct: 0, mpptFanPct: 0, soc: 0,

  // Энергии (kWh)
  pvTodayKWh: 2, pvTotalKWh: 2,
  acChargeTodayKWh: 2, acChargeTotalKWh: 2,
  battDischgTodayKWh: 2, battDischgTotalKWh: 2,
  acDischgTodayKWh: 2, acDischgTotalKWh: 2,

  // Оценки PV2 в Wh
  pv2TodayWh_est: 0, pv2TotalWh_est: 0,
};

export function buildDecimals(overrideJson?: string): DecimalsDict {
  let res: DecimalsDict = { ...DEFAULT_DECIMALS };
  if (overrideJson) {
    try {
      const extra = JSON.parse(overrideJson);
      if (extra && typeof extra === "object") res = { ...res, ...extra };
    } catch { }
  }
  return res;
}

export function roundBy(key: string, v: number | undefined, decimals: DecimalsDict) {
  if (v === undefined || v === null || Number.isNaN(v)) return v as any;
  const d = decimals[key] ?? 2; // по умолчанию не более 2 знаков
  const p = Math.pow(10, d);
  return Math.round(v * p) / p;
}

/** Отображаемые «человеческие» имена метрик для state_pretty/лога. */
const PRETTY_NAME_MAP: Record<string, string> = {
  // PV
  pv1V: "pv1_voltage_V",
  pv2V: "pv2_voltage_V",
  pv1W: "pv1_power_W",
  pv2W: "pv2_power_W",
  pvW: "pv_total_power_W",
  pv1A_est: "pv1_current_est_A",
  pv2A_est: "pv2_current_est_A",
  pv2TodayWh_est: "pv2_today_energy_est_Wh",
  pv2TotalWh_est: "pv2_total_energy_est_Wh",
  pvTodayKWh: "pv_total_today_kWh",
  pvTotalKWh: "pv_total_lifetime_kWh",
  pv1BuckA: "pv1_buck_current_A",
  pv2BuckA: "pv2_buck_current_A",

  // AC Output / Load
  outW: "ac_output_active_power_W",
  outVA: "ac_output_apparent_power_VA",
  outA: "ac_output_current_A",
  loadPct: "load_percent_pct",

  // AC Charge
  acChrW: "ac_charge_power_W",
  acChrVA: "ac_charge_apparent_power_VA",
  acChrBattA: "ac_charge_battery_current_A",

  // Battery
  battV: "battery_voltage_V",
  battW: "battery_power_W",       // + discharge / - charge
  battA: "battery_current_A",
  soc: "battery_state_of_charge_pct",

  // Bus/DC
  busV: "dc_bus_voltage_V",
  outDCV: "dc_output_voltage_V",
  battPortV: "battery_port_voltage_V",
  battBusV: "battery_bus_voltage_V",

  // Grid / AC
  gridV: "grid_input_voltage_V",
  gridFreq: "grid_input_frequency_Hz",
  acOutV: "ac_output_voltage_V",
  acFreq: "ac_output_frequency_Hz",
  gridW: "grid_power_W",
  gridVA: "grid_apparent_power_VA",
  gridImportW: "grid_import_power_W",
  gridExportW: "grid_export_power_W",

  // Temps / Fans
  tempInvC: "inverter_temperature_C",
  tempDcDcC: "dcdc_temperature_C",
  buck2NTC: "buck2_ntc_temperature_C",
  invFanPct: "inverter_fan_speed_pct",
  mpptFanPct: "mppt_fan_speed_pct",

  totalChgA: "total_charge_current_A",
  totalDischgA: "total_discharge_current_A",
  paraChgA: "parallel_charge_current_A",

  // Energy buckets (kWh)
  acChargeTodayKWh: "ac_charge_today_kWh",
  acChargeTotalKWh: "ac_charge_total_kWh",
  battDischgTodayKWh: "battery_discharge_today_kWh",
  battDischgTotalKWh: "battery_discharge_total_kWh",
  acDischgTodayKWh: "ac_discharge_today_kWh",
  acDischgTotalKWh: "ac_discharge_total_kWh",

  // Firmware
  fwDspVerRaw: "dsp_firmware_version_raw",
  fwDspVersion: "dsp_firmware_version",

  // Ранее пропущенный ключ:
  invA: "inverter_current_A",
};

export function prettyKeyName(key: string): string {
  return PRETTY_NAME_MAP[key] || key;
}
