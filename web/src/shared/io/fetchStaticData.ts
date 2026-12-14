/** Restore the byte planes used by the Pages dataset transport, without rounding. */
export function unshuffleStaticBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(bytes.length);
  let at = 0;
  for (let lane = 0; lane < 8; lane += 1) {
    for (let i = lane; i < out.length; i += 8) out[i] = bytes[at++]!;
  }
  return out;
}

/** Fetch a public dataset; Pages stores large data losslessly compressed. */
export async function fetchStaticData(url: string, init?: RequestInit): Promise<Response> {
  if (!import.meta.env.PROD) return fetch(url, init);
  const binary = url.endsWith('.bin');
  const csv = url.endsWith('.csv');
  if (!binary && !csv) return fetch(url, init);
  const packedUrl = url + '.packed';
  const response = await fetch(packedUrl, init);
  // Also accept a raw CSV when the provider does not publish a packed copy.
  if (!response.ok && csv && response.status === 404) return fetch(url, init);
  if (!response.ok || response.body === null) return response;
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  if (!binary) return new Response(stream, { headers: { 'Content-Type': 'text/csv' } });
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return new Response(unshuffleStaticBytes(bytes), { headers: { 'Content-Type': 'application/octet-stream' } });
}
