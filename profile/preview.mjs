// Builds profile/preview.html: the README as GitHub would show it, in light
// and dark side by side, at GitHub's README width. Run after render.mjs.
// Open it with: npx serve .   then visit /profile/preview.html
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const readme = await readFile(path.join(path.dirname(here), 'README.md'), 'utf8');

// Inside each column, force one mode: drop the <source> tags and point
// every <img> at that mode's file.
const forMode = (mode) =>
  readme
    .replace(/<!--.*?-->/g, '')
    .replace(/<source [^>]*>/g, '')
    .replaceAll('src="profile/', 'src="')
    .replaceAll('-light.svg"', `-${mode}.svg"`);

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile README preview</title>
<style>
  body { margin: 0; font-family: system-ui, sans-serif; background: #888; }
  .cols { display: flex; flex-wrap: wrap; gap: 24px; justify-content: center; padding: 24px; }
  .col { width: 830px; max-width: 100%; padding: 24px; border-radius: 12px; box-sizing: border-box; }
  .light { background: #ffffff; color: #1f2328; }
  .dark { background: #0d1117; color: #e6edf3; }
  h2 { margin: 0 0 16px; font-size: 14px; font-weight: 600; opacity: .7; }
  p { margin: 0 0 8px; text-align: center; }
  img { max-width: 100%; vertical-align: top; }
</style>
</head>
<body>
<div class="cols">
  <div class="col light"><h2>Light mode</h2>${forMode('light')}</div>
  <div class="col dark"><h2>Dark mode</h2>${forMode('dark')}</div>
</div>
</body>
</html>
`;
await writeFile(path.join(here, 'preview.html'), page);
console.log('Wrote profile/preview.html');
