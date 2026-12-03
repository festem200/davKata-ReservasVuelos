export function numeroVuelo(id: string) {
  return /^([A-Z][0-9]{3})-[0-9]{8}$/.exec(id)?.[1] ?? id;
}
