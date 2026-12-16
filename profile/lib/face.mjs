// Turns the photo into a 40x40 grid of levels: -1 is background (empty
// square), 0..6 is how strong the square is. Light mode makes dark pixels
// strong; dark mode makes bright pixels strong, so the face always reads.
import { access } from 'node:fs/promises';
import sharp from 'sharp';
import { pixelText } from './pixelfont.mjs';

export const GRID = 40;
const LEVELS = 7;

export async function facePixels(file, crop = {}) {
  try {
    await access(file);
  } catch {
    return null;
  }
  const image = sharp(file).rotate();
  const { width, height } = await image.metadata();
  const side = Math.min(width, height);
  const size = Math.round(side * (crop.size ?? 1));
  const left = Math.max(0, Math.min(width - size, Math.round(width * (crop.left ?? 0))));
  const top = Math.max(0, Math.min(height - size, Math.round(height * (crop.top ?? 0))));
  // Local contrast first, on the full-size crop, so eyes, brows and the
  // hairline survive the 40x40 grid. (sharp would run it after resizing
  // if both were in one pipeline.)
  const window = Math.max(3, Math.round(size / 8));
  const contrasted = await image
    .extract({ left, top, width: size, height: size })
    .clahe({ width: window, height: window, maxSlope: 3 })
    .toBuffer();
  const { data } = await sharp(contrasted)
    .resize(GRID, GRID, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const px = [];
  for (let i = 0; i < GRID * GRID; i++) px.push([data[i * 3], data[i * 3 + 1], data[i * 3 + 2]]);

  // The background colour is the median of the border pixels.
  const border = px.filter((_, i) => {
    const r = Math.floor(i / GRID);
    const c = i % GRID;
    return r === 0 || c === 0 || r === GRID - 1 || c === GRID - 1;
  });
  const median = [0, 1, 2].map((k) => border.map((p) => p[k]).sort((a, b) => a - b)[Math.floor(border.length / 2)]);
  const dist = (p) => Math.hypot(p[0] - median[0], p[1] - median[1], p[2] - median[2]);
  const luminance = (p) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];

  // Optional oval around the head, as fractions of the crop. Anything
  // outside it is background too: useful when the wall isn't plain.
  const oval = crop.oval;
  const outsideOval = (i) => {
    if (!oval) return false;
    const x = ((i % GRID) + 0.5) / GRID;
    const y = (Math.floor(i / GRID) + 0.5) / GRID;
    return ((x - oval.cx) / oval.rx) ** 2 + ((y - oval.cy) / oval.ry) ** 2 > 1;
  };
  const isBackground = px.map((p, i) => outsideOval(i) || dist(p) < 34);
  // Rank the face pixels by brightness so all 7 shades get used.
  const order = px
    .map((p, i) => ({ i, l: luminance(p) }))
    .filter(({ i }) => !isBackground[i])
    .sort((a, b) => a.l - b.l);
  const rank = new Map(order.map(({ i }, k) => [i, k / Math.max(1, order.length - 1)]));

  const grid = (flip) =>
    Array.from({ length: GRID }, (_, r) =>
      Array.from({ length: GRID }, (_, c) => {
        const i = r * GRID + c;
        if (isBackground[i]) return -1;
        const brightness = rank.get(i);
        const strength = flip ? brightness : 1 - brightness;
        return Math.min(LEVELS - 1, Math.floor(strength * LEVELS));
      }),
    );
  return { light: grid(false), dark: grid(true) };
}

// Used when there is no photo: initials drawn large on the same grid.
export function monogram(text) {
  const { width, rows } = pixelText(text.slice(0, 2));
  const scale = 4;
  const offX = Math.floor((GRID - width * scale) / 2);
  const offY = Math.floor((GRID - 7 * scale) / 2);
  const grid = Array.from({ length: GRID }, (_, r) =>
    Array.from({ length: GRID }, (_, c) => {
      const rr = Math.floor((r - offY) / scale);
      const cc = Math.floor((c - offX) / scale);
      const on = rr >= 0 && rr < 7 && cc >= 0 && cc < width && rows[rr][cc];
      return on ? 6 - ((r + c) % 2) : -1;
    }),
  );
  return { light: grid, dark: grid };
}
