import ModbusRTU from "modbus-serial";
import { CFG } from "./config.js";
import { sleep } from "./utils.js";

export const modbus = new ModbusRTU();
export let modbusConnected = false;

export async function connectModbus() {
  if (modbusConnected) return;
  if (CFG.modbusMode === "tcp") {
    if (!CFG.tcp.host) throw new Error("MODBUS_TCP_HOST is required in tcp mode");
    await modbus.connectTCP(CFG.tcp.host, { port: CFG.tcp.port });
    console.log(`Modbus TCP connected: ${CFG.tcp.host}:${CFG.tcp.port}`);
  } else {
    await modbus.connectRTUBuffered(CFG.serial.port, {
      baudRate: CFG.serial.baud,
      parity: CFG.serial.parity,
      dataBits: CFG.serial.dataBits,
      stopBits: CFG.serial.stopBits,
    });
    console.log(`Modbus RTU connected: ${CFG.serial.port} @ ${CFG.serial.baud}bps ${CFG.serial.dataBits}${CFG.serial.parity[0].toUpperCase()}${CFG.serial.stopBits}`);
  }
  modbus.setID(CFG.slaveId);
  modbus.setTimeout(CFG.timeoutMs);
  modbusConnected = true;
}

export async function readMergedOnce(): Promise<number[]> {
  const parts: number[][] = [];
  for (let i = 0; i < CFG.readRanges.length; i++) {
    const [start, count] = CFG.readRanges[i];
    const res = await modbus.readInputRegisters(start, count);
    parts.push(res.data);
    if (i < CFG.readRanges.length - 1) await sleep(1000); // ≥ 1s between blocks
  }
  const maxEnd = Math.max(...CFG.readRanges.map(([s, c]) => s + c));
  const merged = new Array<number>(maxEnd).fill(0);
  CFG.readRanges.forEach(([s, _c], idx) => {
    const arr = parts[idx];
    for (let j = 0; j < arr.length; j++) merged[s + j] = arr[j];
  });
  return merged;
}

