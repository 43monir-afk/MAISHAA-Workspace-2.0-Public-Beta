import { describe, it, expect } from 'vitest';
import { GOV_LINKS } from '../data/govLinks';

describe('government links', () => {
  it('only lists https links on .gov.bd hosts', () => {
    expect(GOV_LINKS.length).toBeGreaterThan(0);
    for (const g of GOV_LINKS) {
      const u = new URL(g.url);
      expect(u.protocol).toBe('https:');
      expect(u.hostname.endsWith('.gov.bd')).toBe(true);
    }
  });
  it('has unique ids and both languages filled', () => {
    expect(new Set(GOV_LINKS.map((g) => g.id)).size).toBe(GOV_LINKS.length);
    for (const g of GOV_LINKS) expect(g.titleBn && g.titleEn && g.descBn && g.descEn).toBeTruthy();
  });
});
