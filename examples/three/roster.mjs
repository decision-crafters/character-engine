export const roster = ['bennu', 'kaia', 'anvil', 'lotus', 'sable', 'renzo'];
export const label = (id) => (id === 'renzo' ? 'Renzo 3D' : id[0].toUpperCase() + id.slice(1));
export function selected() {
  const names = process.argv.slice(2);
  for (const name of names) if (!roster.includes(name)) throw Error('Choose ' + roster.join(', '));
  return names.length ? names : roster;
}
