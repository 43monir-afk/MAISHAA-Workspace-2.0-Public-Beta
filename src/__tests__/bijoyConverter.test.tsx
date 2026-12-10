import { describe, it, expect } from 'vitest';
import { convertBijoyToUnicode, looksLikeBijoy, hasBengaliUnicode } from 'bijoy2unicode';

describe('Bijoy to Unicode (bundled library)', () => {
  const cases: [string, string][] = [
    ['Avgvi ‡mvbvi evsjv', 'আমার সোনার বাংলা'],
    ['Avcbvi w`bwU ïf ‡nvK|', 'আপনার দিনটি শুভ হোক।'],
    ['evsjv‡`k miKv‡ii Av‡e`b dig', 'বাংলাদেশ সরকারের আবেদন ফরম'],
    ['j¶¨', 'লক্ষ্য'],
    ['weÁvb', 'বিজ্ঞান'],
  ];
  it.each(cases)('%s', (src, expected) => {
    expect(convertBijoyToUnicode(src)).toBe(expected);
  });
  it('detection helpers tell Bijoy, English and Unicode apart where they can', () => {
    expect(looksLikeBijoy('Avgvi ‡mvbvi evsjv')).toBe(true);
    expect(looksLikeBijoy('Hello 2026 this is English')).toBe(false);
    expect(hasBengaliUnicode('আমার সোনার বাংলা')).toBe(true);
    expect(hasBengaliUnicode('Avgvi evsjv')).toBe(false);
  });
});
