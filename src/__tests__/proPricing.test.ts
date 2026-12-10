// @vitest-environment node
//
// The price is a business decision kept in one place. These tests do not say what it should be; they say the
// block stays coherent, so a later change cannot quietly leave a key's life out of step with its price.
import { describe, it, expect } from 'vitest';
import { PRO_PRICES, PRO_CURRENCY, PRO_RECOMMENDED } from '../config/plans';

describe('Pro prices', () => {
  it('offers monthly, yearly and lifetime, each priced above zero', () => {
    expect(PRO_PRICES.map((p) => p.id)).toEqual(['monthly', 'yearly', 'lifetime']);
    for (const p of PRO_PRICES) expect(p.amount).toBeGreaterThan(0);
  });

  it('makes the yearly price cheaper per month than paying monthly', () => {
    const m = PRO_PRICES.find((p) => p.id === 'monthly')!;
    const y = PRO_PRICES.find((p) => p.id === 'yearly')!;
    expect(y.amount / 12).toBeLessThan(m.amount);
  });

  it('prices lifetime above a single year, or it would undercut the yearly plan', () => {
    const y = PRO_PRICES.find((p) => p.id === 'yearly')!;
    const l = PRO_PRICES.find((p) => p.id === 'lifetime')!;
    expect(l.amount).toBeGreaterThan(y.amount);
    expect(l.days).toBeNull();
  });

  it('gives each paid term a key life that matches what was sold', () => {
    expect(PRO_PRICES.find((p) => p.id === 'monthly')!.days).toBe(30);
    expect(PRO_PRICES.find((p) => p.id === 'yearly')!.days).toBe(365);
  });

  it('recommends a term that actually exists, and prices in taka', () => {
    expect(PRO_PRICES.some((p) => p.id === PRO_RECOMMENDED)).toBe(true);
    expect(PRO_CURRENCY).toBe('৳');
  });

  it('writes both languages for every term', () => {
    for (const p of PRO_PRICES) {
      expect(p.labelBn.trim().length).toBeGreaterThan(0);
      expect(p.labelEn.trim().length).toBeGreaterThan(0);
      expect(p.labelBn).not.toBe(p.labelEn);
    }
  });
});

describe('the price search engines see', () => {
  it('names every term in both languages, so a price search is answered', async () => {
    const { PUBLIC_ROUTES_SEO } = await import('../config/seoConfig');
    const p = PUBLIC_ROUTES_SEO['/pricing'];
    for (const price of PRO_PRICES) {
      expect(p.summaryEn).toContain(String(price.amount.toLocaleString('en-US')));
      expect(p.summaryBn).toContain(price.amount.toLocaleString('bn-BD'));
    }
  });

  it('answers "how much does Pro cost" in the FAQ the server renders', async () => {
    const { PUBLIC_ROUTES_SEO } = await import('../config/seoConfig');
    const faq = PUBLIC_ROUTES_SEO['/pricing'].faqs;
    const priced = faq.find((f) => /cost/i.test(f.questionEn));
    expect(priced).toBeTruthy();
    expect(priced!.answerEn).toContain('199');
    expect(priced!.answerBn).toContain('১৯৯');
  });
});
