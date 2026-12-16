export const PRESETS = {
  Crimson: '#dc143c',
  Amber: '#e59117',
  Gold: '#c6a04c',
  Emerald: '#13885a',
  Teal: '#078686',
  Azure: '#137bd4',
  Indigo: '#5051b8',
  Violet: '#9354ce',
  Rose: '#df4781',
};

export function validHex(value: string) {
  return /^#[0-9a-f]{6}$/i.test(value);
}

function luminance(rgb: number[]) {
  const [r = 0, g = 0, b = 0] = rgb.map((byte) => {
    const s = byte / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function contrast(a: string, b: string) {
  const x = luminance(channels(a));
  const y = luminance(channels(b));
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// Move toward the readable endpoint in sRGB. Check the rounded bytes the browser will paint.
function shade(hex: string, dark: boolean, hover: boolean) {
  const source = channels(hex);
  const ground = dark ? '#2a2a27' : '#ebe4d7';
  const end = dark ? 255 : 0;
  let amount = 0;
  let result: string;
  do {
    result =
      '#' +
      source
        .map((c) =>
          Math.round(c + ((end - c) * amount) / 100)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('');
    amount++;
  } while (contrast(result, ground) < (hover ? 7 : 5.6));
  if (hover && result === hex) {
    // At black or white there is no further shade in this direction.
    return dark ? '#dedede' : '#383838';
  }
  return result;
}

// Empty overrides select the tested Crimson defaults in globals.css.
export function accentTokens(value: string) {
  if (!validHex(value) || value.toLowerCase() === PRESETS.Crimson) return '';
  const pair = (hover: boolean) =>
    `light-dark(${shade(value, false, hover)},${shade(value, true, hover)})`;
  return `--primary:${pair(false)};--primary-hover:${pair(true)};--primary-foreground:light-dark(#ffffff,#111111);--ring:var(--primary);--action:${shade(value, false, false)};--action-hover:${shade(value, false, true)};`;
}

interface Preference {
  accent: string;
  useUniverseAccent: boolean;
}

export function effectiveAccent(account: Preference | null, universe?: string) {
  if (account?.useUniverseAccent && universe && validHex(universe)) return universe;
  return account && validHex(account.accent) ? account.accent : PRESETS.Crimson;
}

// The SSR rule outranks base tokens regardless of stylesheet load order.
export function accentRule(value: string, universe = false) {
  return `:root:root${universe ? ':root' : ''}{${accentTokens(value)}}`;
}
