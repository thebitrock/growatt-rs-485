import fs from "node:fs";
import { CFG } from "./config.js";

const HEADER = [
  "ts","pv1W","pv2W","pvW","outW",
  "gridW","gridImportW","gridExportW",
  "battV","battW","battA","battW_est",
  "gridV","gridFreq","acOutV","acFreq",
  "tempInvC","tempTrafoC","pv1V","pv2V","pv1A_est","pv2A_est",
  "pv1TodayKWh","pv2TodayKWh","pvTodayKWh","pv1TotalKWh","pv2TotalKWh","pvTotalKWh"
];

export function ensureCSV() {
  if (!fs.existsSync(CFG.csvPath)) {
    fs.writeFileSync(CFG.csvPath, HEADER.join(",") + "\n");
  }
}

export function csvAppend(row: Record<string, any>) {
  const line = HEADER.map(k => row[k] ?? "").join(",") + "\n";
  fs.appendFileSync(CFG.csvPath, line);
}

