export interface ResourceEntry {
  readonly name: string;
}

const LOCAL = /^(data|blob):/i;

/** Requests that actually went over the network: data: and blob: URLs never do. */
export function countNetworkRequests(entries: readonly ResourceEntry[]): number {
  return entries.filter((e) => !LOCAL.test(e.name)).length;
}
