export function spliceOnce(source: string, marker: string, replacement: string) {
  if (source.split(marker).length !== 2)
    throw new Error('Incompatible kit. Expected a single ' + marker);
  return source.replace(marker, () => replacement);
}
