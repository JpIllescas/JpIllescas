// Loads the fetched GitHub data, or builds sample data when there is none.
// Never invents numbers silently: sample data is flagged so the cards can
// show a "Sample data" label.
import { readFile } from 'node:fs/promises';
import { rng } from './svg.mjs';

export async function loadData(dataFile, username) {
  try {
    const data = JSON.parse(await readFile(dataFile, 'utf8'));
    return { ...data, sample: false };
  } catch {
    return sampleData(username);
  }
}

const isoDay = (d) => d.toISOString().slice(0, 10);

function sampleData(username) {
  const rand = rng(`sample:${username}`);
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 364);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay()); // back to Sunday
  const calendar = [];
  const streakStart = 190;
  for (let d = new Date(start), i = 0; d <= end; d.setUTCDate(d.getUTCDate() + 1), i++) {
    const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
    const active = (i >= streakStart && i < streakStart + 24) || rand() < (weekend ? 0.3 : 0.62);
    calendar.push({ date: isoDay(d), count: active ? 1 + Math.floor(rand() ** 2 * 12) : 0 });
  }
  return {
    sample: true,
    username,
    stats: { commits: 412, pullRequests: 38, issues: 21, stars: 9, repos: 30, followers: 3 },
    totalContributions: calendar.reduce((s, d) => s + d.count, 0),
    calendar,
    languages: [
      { name: 'TypeScript', size: 380 },
      { name: 'JavaScript', size: 240 },
      { name: 'Python', size: 160 },
      { name: 'C++', size: 120 },
      { name: 'Vue', size: 60 },
      { name: 'HTML', size: 40 },
    ],
  };
}

// Longest and current streak from the calendar. The current streak still
// counts if today has no contributions yet but yesterday did.
export function streaks(calendar) {
  let longest = { length: 0, start: null, end: null, from: -1 };
  let run = 0;
  calendar.forEach((day, i) => {
    run = day.count > 0 ? run + 1 : 0;
    if (run > longest.length) {
      longest = { length: run, start: calendar[i - run + 1].date, end: day.date, from: i - run + 1 };
    }
  });
  let i = calendar.length - 1;
  if (i >= 0 && calendar[i].count === 0) i--;
  let currentLength = 0;
  while (i >= 0 && calendar[i].count > 0) {
    currentLength++;
    i--;
  }
  const last = calendar.length - 1;
  const endIndex = calendar[last]?.count > 0 ? last : last - 1;
  const current = {
    length: currentLength,
    start: currentLength ? calendar[endIndex - currentLength + 1].date : null,
    end: currentLength ? calendar[endIndex].date : null,
  };
  return { longest, current };
}

// Top languages as whole percentages that always add up to 100.
export function languageShares(languages, maxEntries = 5) {
  const total = languages.reduce((s, l) => s + l.size, 0);
  if (!total) return [];
  let entries = languages.slice(0, maxEntries - 1).map((l) => ({ name: l.name, size: l.size }));
  const rest = languages.slice(maxEntries - 1).reduce((s, l) => s + l.size, 0);
  if (languages.length === maxEntries) entries.push({ name: languages[maxEntries - 1].name, size: rest });
  else if (rest > 0) entries.push({ name: 'Other', size: rest });
  entries = entries.map((e) => ({ ...e, exact: (e.size / total) * 100 }));
  entries.forEach((e) => (e.percent = Math.floor(e.exact)));
  let missing = 100 - entries.reduce((s, e) => s + e.percent, 0);
  [...entries]
    .sort((a, b) => b.exact - b.percent - (a.exact - a.percent))
    .forEach((e) => {
      if (missing > 0) {
        e.percent++;
        missing--;
      }
    });
  return entries.filter((e) => e.percent > 0);
}

export function compact(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}k`;
  return String(n);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function shortDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}
export const monthName = (m) => MONTHS[m];
