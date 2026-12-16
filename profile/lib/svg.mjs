// Shared tools for drawing a card: text with the embedded font, a timeline
// that turns "appear at second X" into CSS keyframes, and the SVG wrapper.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// JetBrains Mono is monospaced: every character is 0.6 em wide.
export const textWidth = (str, size) => [...String(str)].length * size * 0.6;

export function ellipsize(str, size, maxWidth) {
  const chars = [...String(str)];
  const max = Math.floor(maxWidth / (size * 0.6));
  return chars.length <= max ? str : chars.slice(0, Math.max(1, max - 1)).join('') + '…';
}

export function wrap(str, size, maxWidth, maxLines) {
  const max = Math.floor(maxWidth / (size * 0.6));
  const lines = [];
  let line = '';
  for (const word of String(str).split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if ([...next].length > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = ellipsize(kept[maxLines - 1] + ' …', size, maxWidth);
    return kept;
  }
  return lines;
}

// Small seeded random generator, so the cards come out the same every run
// and the workflow only commits when something real changed.
export function rng(seedText) {
  let h = 1779033703;
  for (const c of String(seedText)) h = Math.imul(h ^ c.charCodeAt(0), 3432918353);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Each effect has a hidden state (H), an optional overshoot (O) and a shown
// state (S). The resting state of every element, when nothing animates,
// is always the shown one: that is what prefers-reduced-motion sees.
const KINDS = {
  pop: { H: 'opacity:0;transform:scale(0)', O: 'opacity:1;transform:scale(1.25)', S: 'opacity:1;transform:scale(1)' },
  fade: { H: 'opacity:0', S: 'opacity:1' },
  rise: { H: 'opacity:0;transform:translateY(12px)', S: 'opacity:1;transform:translateY(0)' },
  drop: { H: 'opacity:0;transform:translateY(-90px)', O: 'opacity:1;transform:translateY(5px)', S: 'opacity:1;transform:translateY(0)' },
  flip: { H: 'opacity:0;transform:scaleX(0)', O: 'opacity:1;transform:scaleX(1.08)', S: 'opacity:1;transform:scaleX(1)' },
  growY: { H: 'transform:scaleY(0)', S: 'transform:scaleY(1)' },
  growX: { H: 'transform:scaleX(0)', S: 'transform:scaleX(1)' },
  uncover: { H: 'transform:scaleX(1)', S: 'transform:scaleX(0)' },
};

// One loop for the whole card: everything builds, holds, clears together,
// then builds again. Each element gets keyframes for its own start time.
export class Timeline {
  constructor(period, clearAt = period - 1.9) {
    this.T = period;
    this.clearAt = clearAt;
    this.frames = new Map();
    this.classes = new Map();
    this.css = [];
  }

  pct(t) {
    return `${((Math.max(0, Math.min(this.T, t)) / this.T) * 100).toFixed(2)}%`;
  }

  keyframes(kind, start, dur = 0.35, opt = {}) {
    start = Math.round(start / 0.03) * 0.03;
    const key = `${kind}|${start.toFixed(2)}|${dur}|${opt.steps ?? ''}`;
    if (this.frames.has(key)) return this.frames.get(key);
    const name = `k${this.frames.size}`;
    this.frames.set(key, name);
    const K = KINDS[kind];
    const timing = opt.steps ? `animation-timing-function:steps(${opt.steps},end)` : 'animation-timing-function:ease-out';
    // Clearing ripples in the same order as the build, just faster.
    const clear = this.clearAt + Math.min(start, 3) * 0.15;
    const p = (t) => this.pct(t);
    this.css.push(
      `@keyframes ${name}{0%{${K.H}}${p(start)}{${K.H};${timing}}` +
        (K.O ? `${p(start + dur * 0.6)}{${K.O}}` : '') +
        `${p(start + dur)},${p(clear)}{${K.S}}${p(clear + 0.4)},100%{${K.H}}}`,
    );
    return name;
  }

  // Returns a class that runs one or more effects. `origin` sets where
  // scaling grows from; `base` is extra resting style.
  cls(effects, { origin = 'center', base = '' } = {}) {
    const names = effects.map(([kind, start, dur, opt]) => this.keyframes(kind, start, dur, opt));
    const key = `${names.join(',')}|${origin}|${base}`;
    if (this.classes.has(key)) return this.classes.get(key);
    const name = `a${this.classes.size}`;
    this.classes.set(key, name);
    this.css.push(
      `.${name}{animation:${names.map((n) => `${n} ${this.T}s linear infinite`).join(',')};` +
        `transform-box:fill-box;transform-origin:${origin};${base}}`,
    );
    return name;
  }

  raw(css) {
    this.css.push(css);
  }
}

export class Card {
  constructor(theme, { width, height, period = 12, title }) {
    this.theme = theme;
    this.width = width;
    this.height = height;
    this.title = title;
    this.tl = new Timeline(period);
    this.parts = [];
    this.chars = new Set(title);
  }

  add(...svg) {
    this.parts.push(...svg);
    return this;
  }

  // Returns a <text> element and remembers its letters for the font subset.
  text(x, y, str, { size = 16, weight = 400, fill = this.theme.text, anchor = 'start', cls = '', extra = '' } = {}) {
    for (const c of String(str)) this.chars.add(c);
    return (
      `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}"` +
      (anchor !== 'start' ? ` text-anchor="${anchor}"` : '') +
      (cls ? ` class="${cls}"` : '') +
      `${extra}>${esc(str)}</text>`
    );
  }

  async render() {
    const t = this.theme;
    const fonts = await fontCss([...this.chars].join(''));
    const css =
      fonts +
      'text{font-family:JBM,ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre}' +
      this.tl.css.join('') +
      '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${this.width}" height="${this.height}" ` +
      `viewBox="0 0 ${this.width} ${this.height}" role="img" aria-labelledby="title">` +
      `<title id="title">${esc(this.title)}</title><style>${css}</style>` +
      `<rect x="1" y="1" width="${this.width - 2}" height="${this.height - 2}" rx="14" ` +
      `fill="${t.card}" stroke="${t.border}" stroke-width="2"/>` +
      this.parts.join('') +
      '</svg>\n'
    );
  }
}

// JetBrains Mono, cut down to only the letters a card uses and embedded as
// base64, because an SVG shown as an image cannot load outside files.
const fontFiles = {
  400: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  700: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'),
};
const fontBuffers = {};
const fontCache = new Map();

async function fontCss(chars) {
  const key = [...new Set(chars)].sort().join('');
  if (fontCache.has(key)) return fontCache.get(key);
  let css = '';
  for (const weight of [400, 700]) {
    fontBuffers[weight] ??= await readFile(fontFiles[weight]);
    const subset = await subsetFont(fontBuffers[weight], key + ' ', { targetFormat: 'woff2' });
    css +=
      `@font-face{font-family:JBM;font-weight:${weight};` +
      `src:url(data:font/woff2;base64,${subset.toString('base64')}) format("woff2")}`;
  }
  fontCache.set(key, css);
  return css;
}
