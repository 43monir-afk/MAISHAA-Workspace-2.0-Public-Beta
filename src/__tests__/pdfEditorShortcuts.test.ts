// @vitest-environment node
//
// The shortcut sheet is written by hand while the keys are read from TOOL_KEYS, so the two can drift apart and
// the sheet would then promise a key that does nothing. This test ties them together.
import { describe, it, expect } from 'vitest';
import { SHORTCUTS, TOOL_KEYS } from '../components/pdf/PdfEditor';

describe('PDF editor keyboard shortcuts', () => {
  it('lists every tool key, and lists no tool key that does nothing', () => {
    const listed = new Set(
      SHORTCUTS.map(([k]) => k).filter((k) => /^[A-Z]$/.test(k)).map((k) => k.toLowerCase()),
    );
    expect([...listed].sort()).toEqual(Object.keys(TOOL_KEYS).sort());
  });

  it('keeps the single-letter keys free of the ones the editor needs for other things', () => {
    // Ctrl+Z / Ctrl+Y / Ctrl+D are handled before single letters, so only a bare letter matters here.
    for (const k of Object.keys(TOOL_KEYS)) expect(k).toMatch(/^[a-z]$/);
  });

  it('describes each shortcut in both languages', () => {
    for (const [key, bn, en] of SHORTCUTS) {
      expect(key.length).toBeGreaterThan(0);
      expect(bn.trim().length).toBeGreaterThan(0);
      expect(en.trim().length).toBeGreaterThan(0);
      expect(bn).not.toBe(en);
    }
  });
});
