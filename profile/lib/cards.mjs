// The nine cards. Each function takes a theme and returns the SVG text.
import { createHash } from 'node:crypto';
import { Card, ellipsize, rng, textWidth, wrap } from './svg.mjs';
import { accent, shades } from './theme.mjs';
import { pixelText } from './pixelfont.mjs';
import { icon } from './icons.mjs';
import { GRID } from './face.mjs';
import { compact, languageShares, monthName, shortDate, streaks } from './data.mjs';

const FULL = 1280;
const HALF = 630;

// Small accent square + bold title + optional grey caption.
function title(c, x, y, label, caption, start = 0.1) {
  const t = c.theme;
  const cls = c.tl.cls([['fade', start, 0.4]]);
  let out = `<g class="${cls}"><rect x="${x}" y="${y - 15}" width="16" height="16" rx="3" fill="${accent(t)}"/>`;
  out += c.text(x + 28, y, label, { size: 22, weight: 700 });
  if (caption) out += c.text(x + 28 + textWidth(label, 22) + 14, y, caption, { size: 15, fill: t.sub });
  return out + '</g>';
}

// Dashed pill in the top-right corner when the card uses sample numbers.
function sampleLabel(c, right, y) {
  const label = 'Sample data';
  const w = textWidth(label, 13) + 22;
  return (
    `<rect x="${right - w}" y="${y - 17}" width="${w}" height="24" rx="12" fill="none" ` +
    `stroke="${c.theme.sub}" stroke-dasharray="4 3"/>` +
    c.text(right - w / 2, y, label, { size: 13, fill: c.theme.sub, anchor: 'middle' })
  );
}

export async function header(theme, cfg, face) {
  const c = new Card(theme, { width: FULL, height: 420, period: 13, title: `${cfg.fullName}: ${cfg.role}` });
  const sq = theme.squares;
  const tones = shades(theme, 7);

  // Left: the photo as 40x40 squares, built as a diagonal wave.
  const levels = face[theme.name];
  const cell = 340 / GRID;
  for (let r = 0; r < GRID; r++) {
    for (let col = 0; col < GRID; col++) {
      const lvl = levels[r][col];
      const fill = lvl < 0 ? sq[0] : tones[lvl];
      const cls = c.tl.cls([['pop', 0.1 + (r + col) * 0.014, 0.3]]);
      c.add(
        `<rect x="${(40 + col * cell).toFixed(1)}" y="${(40 + r * cell).toFixed(1)}" width="7" height="7" rx="1.6" fill="${fill}" class="${cls}"/>`,
      );
    }
  }

  // Right: a random contribution graph whose squares then spell the name.
  const x0 = 430;
  const area = 810;
  const name = pixelText(cfg.shortName);
  const step = Math.min(22, Math.floor(area / (name.width + 2)));
  const cols = Math.floor(area / step);
  const rows = 9;
  const y0 = 98;
  const rand = rng(`header:${cfg.username}`);
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const lit = r >= 1 && r <= 7 && col >= 1 && col - 1 < name.width && name.rows[r - 1][col - 1];
      const random = rand() < 0.35 ? sq[0] : sq[1 + Math.floor(rand() * 4)];
      const x = x0 + col * step;
      const y = y0 + r * step;
      const size = step - 4;
      const back = c.tl.cls([['pop', 0.15 + col * 0.025 + rand() * 0.2, 0.3]]);
      const front = c.tl.cls([['fade', 1.6 + col * 0.045, 0.25]]);
      c.add(
        `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="3" fill="${random}" class="${back}"/>`,
        `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="3" fill="${lit ? sq[4] : sq[0]}" class="${front}"/>`,
      );
    }
  }

  // A soft light sweeps across the name once it is spelled.
  const gridW = cols * step;
  const gridH = rows * step;
  const T = c.tl.T;
  const p = (t) => `${((t / T) * 100).toFixed(2)}%`;
  c.tl.raw(
    `@keyframes sweep{0%,${p(3.0)}{opacity:0;transform:translateX(0)}${p(3.1)}{opacity:1}` +
      `${p(4.1)}{opacity:1;transform:translateX(${gridW + 200}px)}${p(4.2)},100%{opacity:0;transform:translateX(${gridW + 200}px)}}` +
      `.sweep{opacity:0;animation:sweep ${T}s linear infinite;mix-blend-mode:screen}`,
  );
  c.add(
    `<defs><linearGradient id="glow" x1="0" x2="1"><stop offset="0" stop-color="${theme.glow}" stop-opacity="0"/>` +
      `<stop offset="0.5" stop-color="${theme.glow}" stop-opacity="0.55"/><stop offset="1" stop-color="${theme.glow}" stop-opacity="0"/></linearGradient>` +
      `<clipPath id="nameclip"><rect x="${x0}" y="${y0}" width="${gridW}" height="${gridH}"/></clipPath></defs>`,
    `<g clip-path="url(#nameclip)"><rect class="sweep" x="${x0 - 180}" y="${y0}" width="160" height="${gridH}" fill="url(#glow)"/></g>`,
  );

  const top = c.tl.cls([['rise', 0.3, 0.4]]);
  c.add(c.text(x0, 76, `${cfg.fullName} · @${cfg.username}`, { size: 17, fill: theme.sub, cls: top }));

  const roleY = y0 + gridH + 44;
  const roleSize = Math.min(22, Math.floor(area / ([...cfg.role].length * 0.6)));
  c.add(c.text(x0, roleY, cfg.role, { size: roleSize, weight: 700, cls: c.tl.cls([['rise', 2.2, 0.4]]) }));
  const loc = c.tl.cls([['rise', 2.4, 0.4]]);
  c.add(
    `<g class="${loc}"><rect x="${x0}" y="${roleY + 22}" width="11" height="11" rx="2" fill="${sq[3]}"/>` +
      c.text(x0 + 20, roleY + 33, cfg.location, { size: 17, fill: theme.sub }) +
      '</g>',
  );
  return c.render();
}

export async function about(theme, cfg) {
  const items = cfg.about;
  const rowH = 58;
  const y0 = 122;
  const height = y0 + (items.length - 1) * rowH + 52;
  const c = new Card(theme, { width: FULL, height, period: 12, title: 'About me, as a git log' });
  const sq = theme.squares;
  const head = c.tl.cls([['fade', 0.1, 0.4]]);
  c.add(
    `<g class="${head}">` +
      c.text(48, 62, '$', { size: 18, weight: 700, fill: accent(theme) }) +
      c.text(70, 62, 'git log --graph --oneline', { size: 18, fill: theme.sub }) +
      '</g>',
  );
  const step = 0.45;
  if (items.length > 1) {
    const line = c.tl.cls([['growY', 0.3, items.length * step]], { origin: 'top' });
    c.add(`<rect x="62" y="${y0 - 7}" width="3" height="${(items.length - 1) * rowH}" fill="${sq[2]}" class="${line}"/>`);
  }
  items.forEach((item, i) => {
    const y = y0 + i * rowH;
    const dot = c.tl.cls([['pop', 0.3 + i * step, 0.3]]);
    c.add(`<rect x="56" y="${y - 14}" width="15" height="15" rx="3" fill="${i === 0 ? accent(theme) : sq[3]}" class="${dot}"/>`);
    const hash = createHash('sha1').update(item.message).digest('hex').slice(0, 7);
    let x = 96;
    let line = c.text(x, y, hash, { size: 18, weight: 700, fill: accent(theme) });
    x += textWidth(hash + ' ', 18);
    if (i === 0) {
      line += c.text(x, y, '(HEAD -> main)', { size: 18, weight: 700 });
      x += textWidth('(HEAD -> main) ', 18);
    }
    const dateW = textWidth(item.date, 16);
    const msg = ellipsize(item.message, 18, 1232 - dateW - 28 - x);
    line += c.text(x, y, msg, { size: 18 });
    line += c.text(1232, y, item.date, { size: 16, fill: theme.sub, anchor: 'end' });
    c.add(`<g class="${c.tl.cls([['rise', 0.4 + i * step, 0.4]])}">${line}</g>`);
  });
  return c.render();
}

export async function stack(theme, cfg) {
  const tools = cfg.stack.slice(0, 16);
  const perRow = 8;
  const gap = 16;
  const tileW = (FULL - 96 - (perRow - 1) * gap) / perRow;
  const tileH = 118;
  const rows = Math.ceil(tools.length / perRow);
  const y0 = 88;
  const height = y0 + rows * tileH + (rows - 1) * gap + 40;
  const c = new Card(theme, { width: FULL, height, period: 12, title: `Stack: ${tools.map((t) => t.name).join(', ')}` });
  c.add(title(c, 48, 56, 'Stack', 'tools I build with'));
  tools.forEach((tool, i) => {
    const x = 48 + (i % perRow) * (tileW + gap);
    const y = y0 + Math.floor(i / perRow) * (tileH + gap);
    const cls = c.tl.cls([['flip', 0.3 + i * 0.12, 0.4]]);
    c.add(
      `<g class="${cls}"><rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}"/>` +
        icon(tool.icon, x + tileW / 2 - 18, y + 22, 36, accent(theme)) +
        c.text(x + tileW / 2, y + 94, ellipsize(tool.name, 15, tileW - 16), { size: 15, anchor: 'middle' }) +
        '</g>',
    );
  });
  return c.render();
}

export async function stats(theme, cfg, data) {
  const s = data.stats;
  const items = [
    ['Commits', s.commits],
    ['PRs', s.pullRequests],
    ['Issues', s.issues],
    ['Stars', s.stars],
    ['Repos', s.repos],
  ];
  const c = new Card(theme, {
    width: HALF,
    height: 420,
    period: 12,
    title: `GitHub stats: ${items.map(([l, v]) => `${v} ${l.toLowerCase()}`).join(', ')}`,
  });
  c.add(title(c, 36, 56, 'Stats', 'commits: last year'));
  if (data.sample) c.add(sampleLabel(c, 594, 56));
  const max = Math.max(1, ...items.map(([, v]) => v));
  const tones = shades(theme, 10);
  const colW = (HALF - 72) / items.length;
  const base = 346;
  c.add(`<rect x="36" y="${base + 6}" width="${HALF - 72}" height="2" fill="${theme.border}"/>`);
  items.forEach(([label, value], i) => {
    // Log scale, so 9 stars still get a visible tower next to 400 commits.
    const blocks = value <= 0 ? 0 : Math.max(1, Math.ceil((10 * Math.log10(value + 1)) / Math.log10(max + 1)));
    const bx = 36 + i * colW + (colW - 60) / 2;
    const start = 0.3 + i * 0.22;
    for (let j = 0; j < blocks; j++) {
      const cls = c.tl.cls([['drop', start + j * 0.07, 0.35]]);
      c.add(`<rect x="${bx}" y="${base - (j + 1) * 22 + 4}" width="60" height="18" rx="3" fill="${tones[j]}" class="${cls}"/>`);
    }
    const topY = base - blocks * 22 - 8;
    const num = c.tl.cls([['rise', start + blocks * 0.07 + 0.2, 0.3]]);
    c.add(c.text(bx + 30, topY, compact(value), { size: 22, weight: 700, anchor: 'middle', cls: num }));
    c.add(c.text(bx + 30, base + 34, label, { size: 14, fill: theme.sub, anchor: 'middle' }));
  });
  return c.render();
}

export async function languages(theme, cfg, data) {
  const shares = languageShares(data.languages, 5);
  const c = new Card(theme, {
    width: HALF,
    height: 420,
    period: 12,
    title: `Languages: ${shares.map((l) => `${l.name} ${l.percent}%`).join(', ')}`,
  });
  c.add(title(c, 36, 56, 'Languages', '1 square = 1%'));
  if (data.sample) c.add(sampleLabel(c, 594, 56));
  const sq = theme.squares;
  const colors = [sq[4], sq[3], sq[2], sq[1], theme.sub];
  const owner = [];
  shares.forEach((l, i) => {
    for (let k = 0; k < l.percent; k++) owner.push(i);
  });
  const x0 = 36;
  const y0 = 92;
  for (let k = 0; k < 100; k++) {
    const x = x0 + (k % 10) * 28;
    const y = y0 + Math.floor(k / 10) * 28;
    c.add(`<rect x="${x}" y="${y}" width="24" height="24" rx="4" fill="${sq[0]}"/>`);
    if (owner[k] !== undefined) {
      const cls = c.tl.cls([['pop', 0.3 + k * 0.028, 0.3]]);
      c.add(`<rect x="${x}" y="${y}" width="24" height="24" rx="4" fill="${colors[owner[k]]}" class="${cls}"/>`);
    }
  }
  shares.forEach((l, i) => {
    const y = 128 + i * 48;
    const cls = c.tl.cls([['rise', 0.5 + i * 0.25, 0.4]]);
    c.add(
      `<g class="${cls}"><rect x="356" y="${y - 14}" width="16" height="16" rx="3" fill="${colors[i]}"/>` +
        c.text(382, y, ellipsize(l.name, 17, 150), { size: 17 }) +
        c.text(594, y, `${l.percent}%`, { size: 17, weight: 700, anchor: 'end' }) +
        '</g>',
    );
  });
  return c.render();
}

export async function streak(theme, cfg, data) {
  const cal = data.calendar;
  const { longest, current } = streaks(cal);
  const c = new Card(theme, {
    width: FULL,
    height: 332,
    period: 13,
    title: `${data.totalContributions} contributions in the last year. Longest streak: ${longest.length} days.`,
  });
  c.add(title(c, 48, 56, 'Streak', 'a year of contributions'));
  if (data.sample) c.add(sampleLabel(c, 1232, 56));
  const sq = theme.squares;
  const x0 = 48;
  const y0 = 122;
  const step = 17;
  const offset = cal.length ? new Date(`${cal[0].date}T00:00:00Z`).getUTCDay() : 0;
  const max = Math.max(1, ...cal.map((d) => d.count));
  const pos = (i) => ({ col: Math.floor((i + offset) / 7), row: (i + offset) % 7 });
  let lastLabel = -10;
  cal.forEach((day, i) => {
    const { col, row } = pos(i);
    if (day.date.endsWith('-01') && col - lastLabel >= 3) {
      c.add(c.text(x0 + col * step, y0 - 10, monthName(Number(day.date.slice(5, 7)) - 1), { size: 12, fill: theme.sub }));
      lastLabel = col;
    }
    const level = day.count === 0 ? 0 : Math.min(4, Math.ceil((day.count / max) * 4));
    const cls = c.tl.cls([['pop', 0.2 + col * 0.022, 0.3]]);
    c.add(`<rect x="${x0 + col * step}" y="${y0 + row * step}" width="14" height="14" rx="3" fill="${sq[level]}" class="${cls}"/>`);
  });
  // The longest streak lights up one day at a time.
  const delay = Math.min(0.12, 3 / Math.max(1, longest.length));
  for (let k = 0; k < longest.length; k++) {
    const { col, row } = pos(longest.from + k);
    const cls = c.tl.cls([['pop', 1.8 + k * delay, 0.25]]);
    c.add(
      `<rect x="${x0 + col * step + 1}" y="${y0 + row * step + 1}" width="12" height="12" rx="2.5" fill="${accent(theme)}" ` +
        `stroke="${theme.text}" stroke-width="1.5" class="${cls}"/>`,
    );
  }
  const px = 1000;
  const range = (s) => (s.length ? `${shortDate(s.start)} – ${shortDate(s.end)}` : 'no streak yet');
  const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const blocks = [
    c.text(px, 118, 'Contributions', { size: 15, fill: theme.sub }) +
      c.text(px, 154, compact(data.totalContributions), { size: 32, weight: 700, fill: accent(theme) }),
    c.text(px, 192, 'Current streak', { size: 15, fill: theme.sub }) +
      c.text(px, 218, days(current.length), { size: 20, weight: 700 }) +
      c.text(px, 238, range(current), { size: 12, fill: theme.sub }),
    c.text(px, 268, 'Longest streak', { size: 15, fill: theme.sub }) +
      c.text(px, 294, days(longest.length), { size: 20, weight: 700 }) +
      c.text(px, 314, range(longest), { size: 12, fill: theme.sub }),
  ];
  blocks.forEach((b, i) => c.add(`<g class="${c.tl.cls([['rise', 1.6 + i * 0.25, 0.4]])}">${b}</g>`));
  return c.render();
}

export async function projectsHeading(theme, cfg) {
  const c = new Card(theme, { width: FULL, height: 110, period: 12, title: 'Projects' });
  const label = 'Projects';
  const cls = c.tl.cls([['fade', 0.1, 0.4]]);
  c.add(
    `<g class="${cls}">` +
      c.text(48, 66, label, { size: 30, weight: 700 }) +
      c.text(48 + textWidth(label, 30) + 18, 66, 'click a card to open the repo', { size: 16, fill: theme.sub }) +
      '</g>',
  );
  const rand = rng(`projects:${cfg.username}`);
  const cols = 24;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < cols; col++) {
      const level = rand() < 0.3 ? 0 : 1 + Math.floor(rand() * 4);
      const pop = c.tl.cls([['pop', 0.2 + col * 0.03 + rand() * 0.1, 0.3]]);
      c.add(
        `<rect x="${1232 - (cols - col) * 16 + 4}" y="${24 + r * 16}" width="12" height="12" rx="2.5" fill="${theme.squares[level]}" class="${pop}"/>`,
      );
    }
  }
  return c.render();
}

export async function project(theme, cfg, p) {
  const c = new Card(theme, { width: HALF, height: 210, period: 12, title: `${p.name}: ${p.description}` });
  c.add(c.text(32, 60, ellipsize(p.name, 24, 500), { size: 24, weight: 700, cls: c.tl.cls([['rise', 0.2, 0.4]]) }));
  c.add(`<g class="${c.tl.cls([['pop', 0.35, 0.3]])}">${icon('link', 572, 38, 24, theme.sub)}</g>`);
  const lines = wrap(p.description, 16, HALF - 64, 2);
  const desc = lines.map((l, i) => c.text(32, 98 + i * 24, l, { size: 16, fill: theme.sub })).join('');
  c.add(`<g class="${c.tl.cls([['rise', 0.45, 0.4]])}">${desc}</g>`);
  const y = 172;
  c.add(
    `<g class="${c.tl.cls([['pop', 0.7, 0.3]])}"><rect x="32" y="${y - 12}" width="13" height="13" rx="3" fill="${accent(theme)}"/>` +
      c.text(53, y, p.language, { size: 15 }) +
      '</g>',
  );
  let x = 53 + textWidth(p.language, 15) + 20;
  (p.tags ?? []).slice(0, 3).forEach((tag, i) => {
    const w = textWidth(tag, 13) + 20;
    if (x + w > HALF - 28) return;
    const cls = c.tl.cls([['pop', 0.8 + i * 0.12, 0.3]]);
    c.add(
      `<g class="${cls}"><rect x="${x}" y="${y - 18}" width="${w}" height="26" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}"/>` +
        c.text(x + 10, y, tag, { size: 13, fill: theme.sub }) +
        '</g>',
    );
    x += w + 8;
  });
  return c.render();
}

export const LINKS = {
  instagram: { label: 'Instagram', icon: 'instagram' },
  github: { label: 'GitHub', icon: 'github' },
  linkedin: { label: 'LinkedIn', icon: 'linkedin' },
  email: { label: 'Email', icon: 'email' },
};

export async function linkButton(theme, kind) {
  const { label, icon: slug } = LINKS[kind];
  const c = new Card(theme, { width: 290, height: 84, period: 12, title: label });
  c.add(`<g class="${c.tl.cls([['pop', 0.2, 0.3]])}">${icon(slug, 26, 27, 30, accent(theme))}</g>`);
  c.add(c.text(72, 50, label, { size: 19, weight: 700, cls: c.tl.cls([['rise', 0.35, 0.4]]) }));
  [2, 3, 4].forEach((level, i) => {
    const cls = c.tl.cls([['pop', 0.5 + i * 0.1, 0.3]]);
    c.add(`<rect x="${226 + i * 14}" y="37" width="10" height="10" rx="2" fill="${theme.squares[level]}" class="${cls}"/>`);
  });
  return c.render();
}

export async function footer(theme, cfg) {
  const c = new Card(theme, { width: FULL, height: 214, period: 12, title: 'git push origin main: Everything up-to-date' });
  const command = 'git push origin main';
  c.add(c.text(48, 64, '$', { size: 20, weight: 700, fill: accent(theme) }));
  c.add(c.text(72, 64, command, { size: 20 }));
  // A strip in the card colour slides off the command, letter by letter.
  const cover = c.tl.cls([['uncover', 0.3, 1.1, { steps: command.length }]], {
    origin: 'right',
    base: 'transform:scaleX(0)',
  });
  c.add(`<rect x="70" y="40" width="${textWidth(command, 20) + 8}" height="32" fill="${theme.card}" class="${cover}"/>`);
  const remote = `To github.com/${cfg.username}/${cfg.username}.git`;
  c.add(c.text(48, 102, remote, { size: 16, fill: theme.sub, cls: c.tl.cls([['fade', 1.5, 0.3]]) }));
  const count = 48;
  const tones = shades(theme, count);
  for (let k = 0; k < count; k++) {
    const x = 48 + k * 21;
    c.add(`<rect x="${x}" y="120" width="16" height="16" rx="3" fill="${theme.squares[0]}"/>`);
    const cls = c.tl.cls([['pop', 1.7 + k * 0.035, 0.25]]);
    c.add(`<rect x="${x}" y="120" width="16" height="16" rx="3" fill="${tones[k]}" class="${cls}"/>`);
  }
  c.add(c.text(48 + count * 21 + 10, 134, '100%', { size: 16, weight: 700, cls: c.tl.cls([['fade', 3.4, 0.3]]) }));
  c.add(
    c.text(48, 180, 'Everything up-to-date', {
      size: 20,
      weight: 700,
      fill: accent(theme),
      cls: c.tl.cls([['rise', 3.6, 0.4]]),
    }),
  );
  return c.render();
}
