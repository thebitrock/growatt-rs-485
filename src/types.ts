export type MetricSpecCommon = { topic: string; name?: string; scale?: number };

export type MetricSpec =
  | (MetricSpecCommon & { kind: "u16"; reg: number })
  | (MetricSpecCommon & { kind: "i16"; reg: number })
  | (MetricSpecCommon & { kind: "u32"; regHi: number; regLo: number })
  | (MetricSpecCommon & { kind: "i32"; regHi: number; regLo: number });

export type ReadRange = [start: number, count: number];

export type NumericDict = Record<string, number>;

export type MetricsDict = Record<string, number | string>;

export interface DecimalsDict { [k: string]: number; }
