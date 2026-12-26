// Two standard PCM WAVE cues at S5,0 (hit) and S6,0 (guard).
export function writeSnd(hit: Buffer, guard: Buffer) {
  const header = Buffer.alloc(24);
  header.write('ElecbyteSnd\0');
  header.writeUInt32LE(0x10000, 12);
  header.writeUInt32LE(2, 16);
  header.writeUInt32LE(24, 20);
  const chunks: Buffer[] = [header];
  let offset = 24;
  for (const [i, wav] of [hit, guard].entries()) {
    if (
      wav.length <= 44 ||
      wav.toString('ascii', 0, 4) !== 'RIFF' ||
      wav.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
      wav.readUInt32LE(4) !== wav.length - 8 ||
      wav.readUInt16LE(20) !== 1 ||
      wav.toString('ascii', 36, 40) !== 'data' ||
      wav.readUInt32LE(40) !== wav.length - 44
    )
      throw Error('Expected PCM WAV with a 44-byte header');
    const rec = Buffer.alloc(16);
    offset += 16 + wav.length;
    rec.writeUInt32LE(i === 0 ? offset : 0, 0);
    rec.writeUInt32LE(wav.length, 4);
    rec.writeUInt32LE(5 + i, 8);
    chunks.push(rec, wav);
  }
  return Buffer.concat(chunks);
}
