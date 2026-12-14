import { gzipSync } from 'node:zlib';

import { fetchStaticData, unshuffleStaticBytes } from '@/shared/io/fetchStaticData';

describe('Pages binary transport', () => {
  it.each([0, 1, 7, 8, 9, 1024, 1027])('restores every byte of a %i-byte dataset', (length) => {
    const source = Uint8Array.from({ length }, (_, i) => (i * 37) % 256);
    const planes: number[] = [];
    for (let lane = 0; lane < 8; lane += 1) {
      for (let i = lane; i < length; i += 8) planes.push(source[i]!);
    }
    expect(unshuffleStaticBytes(Uint8Array.from(planes))).toEqual(source);
  });
});


it('loads a compressed Pages dataset and preserves its Float64 bytes', async () => {
  const source = new Uint8Array(new Float64Array([0.1, -273.5432109876543, 440000.5]).buffer);
  const planes: number[] = [];
  for (let lane = 0; lane < 8; lane += 1) {
    for (let i = lane; i < source.length; i += 8) planes.push(source[i]!);
  }
  const request = vi.fn(async () => new Response(new Uint8Array(gzipSync(Uint8Array.from(planes)))));
  vi.stubEnv('PROD', true);
  vi.stubGlobal('fetch', request);
  try {
    const response = await fetchStaticData('/zest/zeros-of-f/example.bin');
    expect(request).toHaveBeenCalledWith('/zest/zeros-of-f/example.bin.packed', undefined);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(source);
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});
