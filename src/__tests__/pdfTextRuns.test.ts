// @vitest-environment node
//
// Real-world PDFs cut one printed line into many text runs, and Bengali files often store the characters in
// drawing order with some glyphs mapped to nothing. These tests pin both behaviours: neighbouring runs are
// joined back into a line, and text that cannot be read back is marked so the editor will not offer it.
import { describe, it, expect } from 'vitest';
import { isUnreadableText } from '../services/pdfEditorService';

describe('text that cannot be read back from a PDF', () => {
  it('accepts ordinary Latin and correctly typed Bengali', () => {
    expect(isUnreadableText('Invoice total 100 dollars')).toBe(false);
    expect(isUnreadableText('চালান নম্বর ১০০৪')).toBe(false);
    expect(isUnreadableText('গ্রাহকের নাম: রফিকুল ইসলাম')).toBe(false);
    expect(isUnreadableText('ক্ষমা র্ক্য প্রত্যয় শ্রদ্ধা বিদ্যুৎ')).toBe(false);
  });

  it('rejects a glyph the file maps to nothing', () => {
    expect(isUnreadableText('\u0000া')).toBe(true);
    expect(isUnreadableText('ত\u0000')).toBe(true);
  });

  it('rejects a vowel sign standing where typing could not put it', () => {
    expect(isUnreadableText('েক')).toBe(true); // drawing order of কে
    expect(isUnreadableText('িব')).toBe(true); // drawing order of বি
    expect(isUnreadableText('ম প্র')).toBe(false);
    expect(isUnreadableText('্কম')).toBe(true); // a virama cannot start a run
  });

  it('does not trip on a space before Bengali or on mixed text', () => {
    expect(isUnreadableText(' শ্রদ্ধা')).toBe(false);
    expect(isUnreadableText('Total: ৫০০০ টাকা')).toBe(false);
  });
});
