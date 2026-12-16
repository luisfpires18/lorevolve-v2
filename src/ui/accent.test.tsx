import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vitest';
import { accentTokens, effectiveAccent, contrast, PRESETS, validHex } from './accent';
import { AccentPicker } from './accent-picker.client';

it('keeps the CSS defaults for Crimson and rejects malformed CSS', () => {
  expect(accentTokens('#DC143C')).toBe('');
  for (const bad of ['#123', '', '#123456;}', '#000000</style>', 'red', '#gggggg']) {
    expect(validHex(bad)).toBe(false);
    expect(accentTokens(bad)).toBe('');
  }
});

it('names each preset and announces invalid custom input', () => {
  const render = (value: string) =>
    renderToStaticMarkup(<AccentPicker value={value} onChange={() => undefined} />);
  const html = render(PRESETS.Crimson);
  for (const name of Object.keys(PRESETS)) expect(html).toContain(`aria-label="${name}"`);
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(render('#zzzzzz')).toContain('aria-invalid="true"');
});

it.each([
  ...Object.values(PRESETS).slice(1),
  '#000000',
  '#ffffff',
  '#ff0000',
  '#00ff00',
  '#0000ff',
  '#888888',
  '#ffff00',
])('keeps links, button labels and rings legible for %s', (hex) => {
  const tokens = accentTokens(hex);
  const pairs = [...tokens.matchAll(/light-dark\((#\w+),(#\w+)\)/g)];
  expect(pairs).toHaveLength(3);
  for (const [mode, grounds] of [
    [1, ['#f4efe5', '#ebe4d7', '#fffaf2']],
    [2, ['#1e1e1d', '#161615', '#2a2a27']],
  ] as const) {
    for (const pair of pairs.slice(0, 2)) {
      const colour = pair[mode] ?? '';
      for (const ground of grounds) expect(contrast(colour, ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colour, pairs[2]?.[mode] ?? '')).toBeGreaterThanOrEqual(4.5);
    }
  }
  for (const token of ['action', 'action-hover']) {
    const fill = tokens.split('--' + token + ':')[1]?.slice(0, 7) ?? '';
    expect(contrast(fill, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  }
  expect(tokens).toContain('--ring:var(--primary)');
});

it('uses a universe colour only when available and enabled', () => {
  const prefs = { accent: '#aabbcc', useUniverseAccent: true };
  expect(effectiveAccent(null)).toBe(PRESETS.Crimson);
  expect(effectiveAccent({ ...prefs, accent: 'invalid' })).toBe(PRESETS.Crimson);
  expect(effectiveAccent(prefs)).toBe(prefs.accent);
  expect(effectiveAccent(prefs, 'bad')).toBe(prefs.accent);
  expect(effectiveAccent(prefs, '#112233')).toBe('#112233');
  expect(effectiveAccent({ ...prefs, useUniverseAccent: false }, '#112233')).toBe(prefs.accent);
});
