import type { Box, Cel } from './types.ts';
function boxes(k: number, list: Box[]) {
  return list.length
    ? [
        'Clsn' + k + ': ' + list.length,
        ...list.map((v, i) => ' Clsn' + k + '[' + i + '] = ' + v.join(', ')),
      ]
    : [];
}

export function air(actions: Map<number, Cel[]>) {
  const lines: string[] = [];
  for (const [id, cels] of actions) {
    lines.push('[Begin Action ' + id + ']');
    for (const c of cels)
      lines.push(...boxes(2, c.hurt), ...boxes(1, c.hit), [c.group, c.image, 0, 0, c.ticks].join(', '));
  }
  return lines.join('\n') + '\n';
}
