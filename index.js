import ModbusRTU from "modbus-serial";

async function main() {
console.log('started');
  const client = new ModbusRTU();
console.log('started');
  await client.connectRTUBuffered("/dev/ttyUSB0", { baudRate: 9600, parity: "none", dataBits: 8, stopBits: 1 });
console.log('started');
  client.setID(1);

  const data = await client.readHoldingRegisters(0x3100, 2);
  console.log("Raw registers:", data.data);
}

main().catch(console.error);

