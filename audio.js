export function toDataUrl(parts) {
  let bin = '';
  for (const bytes of parts) {
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:audio/mpeg;base64,${btoa(bin)}`;
}
