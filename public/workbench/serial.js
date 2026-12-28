import { serialValues } from './advanced.js';
export async function acquireSerial({ fs, count, onProgress, signal }) {
  if (!navigator.serial) throw Error('serial_unavailable');
  if (
    !Number.isInteger(count) ||
    count < 16 ||
    count > 10000 ||
    !Number.isFinite(fs) ||
    fs < 0.01 ||
    fs > 1e7
  )
    throw Error('serial_data');
  const port = await navigator.serial.requestPort();
  let reader;
  const cancel = () => {
    reader?.cancel().catch(() => {});
  };
  try {
    if (signal.aborted) throw Error('serial_cancelled');
    await port.open({ baudRate: 115200 });
    reader = port.readable.getReader();
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();
    const decoder = new TextDecoder();
    let pending = '',
      rows = [],
      discardFirst = true;
    while (rows.length < count && !signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      if (pending.length > 65536) throw Error('serial_data');
      const lines = pending.split(/\r?\n/);
      pending = lines.pop();
      for (const line of lines) {
        if (discardFirst) {
          discardFirst = false;
          continue;
        }
        if (line.trim() && rows.length < count) rows.push(line.trim());
      }
      onProgress(rows.length);
    }
    if (rows.length !== count) throw Error('serial_cancelled');
    return serialValues(rows.join('\n'), fs);
  } finally {
    signal.removeEventListener('abort', cancel);
    if (reader) {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    await port.close().catch(() => {});
  }
}
