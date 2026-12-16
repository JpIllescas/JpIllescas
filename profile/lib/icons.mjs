// Logos from simple-icons, with simple line icons for anything it lacks.
import * as simpleIcons from 'simple-icons';

const bySlug = new Map(
  Object.values(simpleIcons)
    .filter((icon) => icon && typeof icon === 'object' && icon.slug && icon.path)
    .map((icon) => [icon.slug, icon]),
);

// Line icons on a 24x24 grid, drawn with a stroke instead of a fill.
const LINE_ICONS = {
  aws: '<path d="M7 18h10.5a4 4 0 0 0 .4-7.98A6 6 0 0 0 6.2 9.3 4.4 4.4 0 0 0 7 18z"/>',
  linkedin:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V17M8 7.3v.1M12 17v-6.5M12 13.5a2.5 2.5 0 0 1 5 0V17"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  default: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
};

// Draws a logo of `size` pixels with its top-left corner at (x, y).
export function icon(slug, x, y, size, color) {
  const scale = size / 24;
  const found = bySlug.get(slug);
  if (found) {
    return `<g transform="translate(${x} ${y}) scale(${scale})"><path d="${found.path}" fill="${color}"/></g>`;
  }
  const line = LINE_ICONS[slug] ?? LINE_ICONS.default;
  return (
    `<g transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${color}" ` +
    `stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${line}</g>`
  );
}
