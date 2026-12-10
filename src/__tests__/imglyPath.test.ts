import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { resolveImglyPublicPath, resetImglyPathCacheForTests } from '../services/aiSegmentationService';

describe('resolveImglyPublicPath', () => {
  const realFetch = globalThis.fetch;
  beforeEach(() => resetImglyPathCacheForTests());
  afterEach(() => { globalThis.fetch = realFetch; });

  it('uses the local copy when /imgly/resources.json is served as JSON', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })) as any;
    expect(await resolveImglyPublicPath()).toMatch(/\/imgly\/$/);
  });

  it('falls back to the CDN when the file is missing or the SPA returns HTML', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } })) as any;
    expect(await resolveImglyPublicPath()).toContain('staticimgly.com');
  });

  it('falls back to the CDN when the request fails', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;
    expect(await resolveImglyPublicPath()).toContain('staticimgly.com');
  });
});
