import { writeBank } from '../exporters/mugen/snd.ts';

type Trigger = { state: number; tick: number; cue: string; channel: number; lowPriority?: boolean };
type Contact = { state: number; hit?: string[]; guard?: string; flash?: string };
export interface AudioProfile {
  format: 'fighter-audio/1';
  cues: Record<string, [number, number]>;
  play: Trigger[];
  contacts: Contact[];
  hurt?: string;
}
export interface FighterAudio {
  profile: AudioProfile;
  clips: Record<string, Buffer>;
}

function integer(n: number, max = 65535) {
  if (!Number.isInteger(n) || n < 0 || n > max) throw Error('Invalid audio parameter ' + n);
  return n;
}

// Compile only Character Engine's flat CNS layout. Never evaluate profile text as CNS.
export function applyAudio(source: string, { profile: p, clips }: FighterAudio) {
  if (p.format !== 'fighter-audio/1' || !Array.isArray(p.play) || !Array.isArray(p.contacts))
    throw Error('Expected fighter-audio/1 profile');
  if (/^\s*type\s*=\s*PlaySnd\b/im.test(source))
    throw Error('Use a clean fighter without PlaySnd controllers');
  const samples = Object.entries(p.cues).map(([name, key]) => {
    if (
      !/^[a-z][a-z0-9_-]*$/i.test(name) ||
      !Array.isArray(key) ||
      key.length !== 2 ||
      !Object.hasOwn(clips, name)
    )
      throw Error('Invalid or missing cue ' + name);
    return { group: key[0], item: key[1], wav: clips[name] };
  });
  const snd = writeBank(samples);
  const key = (name: string) => {
    if (typeof name !== 'string' || !Object.hasOwn(p.cues, name)) throw Error('Unknown cue ' + name);
    return 'S' + p.cues[name].join(',');
  };
  if (key('hit') !== 'S5,0' || key('guard') !== 'S6,0')
    throw Error('Reserve S5,0 for hit and S6,0 for guard');
  for (const name of Object.keys(p.cues)) {
    if ((name === 'ko') !== (key(name) === 'S11,0')) throw Error('Reserve S11,0 for KO');
  }
  const states = source.split(/(?=^\[Statedef\s+-?\d+\])/im);
  const ids = states.map((s) => Number(s.match(/^\[Statedef\s+(-?\d+)\]/i)?.[1]));
  function state(id: number) {
    const i = ids.indexOf(id);
    if (i < 0 || ids.lastIndexOf(id) !== i) throw Error('Missing or repeated state ' + id);
    return i;
  }
  const mapped = new Set<number>();
  for (const binding of p.contacts) {
    const i = state(integer(binding.state));
    if (mapped.has(i)) throw Error('Duplicate contact state ' + binding.state);
    mapped.add(i);
    for (const field of ['hit', 'guard', 'flash'] as const) {
      const name = { hit: 'hitsound', guard: 'guardsound', flash: 'sound' }[field];
      const cues = field === 'hit' ? binding.hit : [binding[field]];
      if (binding[field] === undefined) continue;
      if (!Array.isArray(cues) || !cues.length) throw Error('Expected cues for ' + name);
      let n = 0;
      states[i] = states[i].replace(
        new RegExp('^([ \\t]*' + name + '[ \\t]*=[ \\t]*)[SF]\\d+,[ \\t]*\\d+(?=[ \\t]*(?:;|$))', 'gim'),
        (_, prefix) => {
          const cue = cues[n++ % cues.length];
          return prefix + key(cue!);
        },
      );
      if (!n || (cues.length > 1 && cues.length !== n))
        throw Error('Check ' + name + ' count in state ' + binding.state);
    }
  }
  function insert(id: number, when: string, cue: string, channel: number, low = false) {
    const i = state(id);
    const pos = states[i].search(/^\[State\s/im);
    const at = pos < 0 ? states[i].length : pos;
    const controller = `
[State ${id}, Fighter Audio]
type = PlaySnd
trigger1 = ${when}
value = ${key(cue)}
channel = ${integer(channel, 15)}
lowpriority = ${low ? 1 : 0}

`;
    states[i] = states[i].slice(0, at) + controller + states[i].slice(at);
  }
  const slots = new Set<string>();
  for (const t of p.play) {
    if (t.lowPriority !== undefined && typeof t.lowPriority !== 'boolean')
      throw Error('Invalid lowPriority');
    const slot = [t.state, t.tick, t.channel].join('/');
    if (slots.has(slot)) throw Error('Audio channel collision ' + slot);
    slots.add(slot);
    insert(integer(t.state), 'Time = ' + integer(t.tick), t.cue, t.channel, t.lowPriority);
  }
  if (p.hurt)
    insert(
      -3,
      'Alive && MoveType = H && Time = 1 && (StateNo = 5000 || StateNo = 5010 || StateNo = 5020)',
      p.hurt,
      0,
      true,
    );
  const cns = states.join('');
  for (const m of cns.matchAll(/^[ \t]*(?:hitsound|guardsound|sound)\s*=\s*S(\d+),\s*(\d+)/gim)) {
    if (!samples.some((s) => s.group === Number(m[1]) && s.item === Number(m[2])))
      throw Error('Unresolved ' + m[0]);
  }
  return { cns, snd };
}
