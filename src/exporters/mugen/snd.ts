export type Sample = { group: number; item: number; wav: Buffer };

export function writeSnd(hit: Buffer, guard: Buffer) {
  return writeBank([
    { group: 5, item: 0, wav: hit },
    { group: 6, item: 0, wav: guard },
  ]);
}

// Elecbyte SND v1 stores a linked list of complete PCM WAVE files.
export function writeBank(samples: Sample[]) {
  if (!samples.length) throw Error('Empty sound bank');
  const header = Buffer.alloc(24);
  header.write('ElecbyteSnd\0');
  header.writeUInt32LE(0x00010000, 12);
  header.writeUInt32LE(samples.length, 16);
  header.writeUInt32LE(24, 20);
  const chunks: Buffer[] = [header];
  const keys = new Set<string>();
  let offset = 24;
  for (const [i, { group, item, wav }] of samples.entries()) {
    const key = group + ',' + item;
    if (![group, item].every((n) => Number.isInteger(n) && n >= 0 && n <= 65535) || keys.has(key))
      throw Error('Invalid or duplicate SND key ' + key);
    keys.add(key);
    if (!Buffer.isBuffer(wav) || wav.length <= 44) throw Error('Expected PCM WAV for ' + key);
    const channels = wav.readUInt16LE(22),
      rate = wav.readUInt32LE(24),
      width = wav.readUInt16LE(34) / 8;
    if (
      wav.toString('binary', 0, 4) !== 'RIFF' ||
      wav.toString('binary', 8, 16) !== 'WAVEfmt ' ||
      wav.readUInt32LE(4) !== wav.length - 8 ||
      wav.readUInt32LE(16) !== 16 ||
      wav.readUInt16LE(20) !== 1 ||
      ![1, 2].includes(channels) ||
      ![1, 2].includes(width) ||
      !rate ||
      wav.readUInt32LE(28) !== rate * channels * width ||
      wav.readUInt16LE(32) !== channels * width ||
      wav.toString('binary', 36, 40) !== 'data' ||
      wav.readUInt32LE(40) !== wav.length - 44 ||
      (wav.length - 44) % (channels * width)
    )
      throw Error('Expected PCM WAV with a 44-byte header for ' + key);
    const rec = Buffer.alloc(16);
    offset += 16 + wav.length;
    rec.writeUInt32LE(i + 1 < samples.length ? offset : 0, 0);
    rec.writeUInt32LE(wav.length, 4);
    rec.writeUInt32LE(group, 8);
    rec.writeUInt32LE(item, 12);
    chunks.push(rec, wav);
  }
  return Buffer.concat(chunks);
}
