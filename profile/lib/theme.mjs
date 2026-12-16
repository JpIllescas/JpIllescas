// Colours for light and dark mode. "squares" go from empty to full,
// like the levels of the GitHub contribution graph.
export const THEMES = {
  light: {
    name: 'light',
    card: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    sub: '#7A5E5A',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    glow: '#FFFFFF',
  },
  dark: {
    name: 'dark',
    card: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    sub: '#A98F8B',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    glow: '#FFD6D6',
  },
};

// The strongest colour of the theme, used for accents and logos.
export const accent = (t) => t.squares[4];

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}

// Spreads the non-empty squares of a theme into `count` shades, from the
// faintest to the strongest. In light mode "strong" means dark red; in
// dark mode it means bright red. That flip is what keeps a face readable.
export function shades(t, count) {
  const stops = t.squares.slice(1).map(hexToRgb);
  const out = [];
  for (let i = 0; i < count; i++) {
    const pos = (i / (count - 1)) * (stops.length - 1);
    const a = Math.floor(pos);
    const b = Math.min(stops.length - 1, a + 1);
    const f = pos - a;
    out.push(rgbToHex(stops[a].map((v, k) => v + (stops[b][k] - v) * f)));
  }
  return out;
}
