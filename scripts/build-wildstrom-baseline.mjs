import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

// Approved Meadow deployment (#57). Keep fixed until the architecture review is complete.
const BASE = '700c3201b67ba12d009b25283c3d572158356581';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.wildstrom-parity');
const target = join(out, 'baseline.css');
const board = join(out, 'plan-board.css');
const timeRange = join(out, 'time-range.css');
const proposedDates = join(out, 'proposed-dates.css');
const monthCalendar = join(out, 'month-calendar.css');
const litWaves = join(out, 'lit-waves.css');
const schedule = join(out, 'schedule-layout.css');
const ventureCard = join(out, 'venture-card.css');
const temporary = mkdtempSync(join(tmpdir(), 'wildstrom-parity-'));
const worktree = join(temporary, 'baseline');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
let added = false;
const git = (args) => execFileSync('git', args, { cwd: root, stdio: 'inherit' });
mkdirSync(out, { recursive: true });
rmSync(board, { force: true });
rmSync(timeRange, { force: true });
rmSync(proposedDates, { force: true });
rmSync(monthCalendar, { force: true });
rmSync(schedule, { force: true });
rmSync(ventureCard, { force: true });
rmSync(target, { force: true }); // Never allow an old build to hide a failed preparation.
try {
  git(['worktree', 'add', '--detach', '--quiet', worktree, BASE]);
  added = true;
  // Identical lockfiles permit reuse of the npm ci installation. If the lockfile
  // changes in future work, install the original baseline dependencies instead.
  const lock = readFileSync(join(worktree, 'package-lock.json'));
  if (lock.equals(readFileSync(join(root, 'package-lock.json')))) {
    symlinkSync(join(root, 'node_modules'), join(worktree, 'node_modules'), 'junction');
  } else {
    execFileSync(npm, ['ci'], { cwd: worktree, stdio: 'inherit' });
  }
  execFileSync(npm, ['run', 'build'], { cwd: worktree, stdio: 'inherit' });
  const dist = join(worktree, 'dist');
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  // Vite emits stylesheet links for the entry point. Read them in document order.
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map(m => m[0])
    .filter(tag => /\brel=["']stylesheet["']/i.test(tag))
    .map(tag => tag.match(/\bhref=["']([^"']+)["']/i)?.[1])
    .filter(href => href && !/^(?:[a-z]+:|\/\/)/i.test(href));
  if (!links.length) throw new Error('Deployed baseline produced no local stylesheets');
  const css = links.map(href => {
    const file = resolve(dist, href.replace(/^\//, ''));
    if (!file.startsWith(dist + '/') && !file.startsWith(dist + '\\')) throw new Error('Unexpected baseline CSS path: ' + href);
    return readFileSync(file, 'utf8');
  }).join('\n');
  if (!css.trim()) throw new Error('Deployed baseline CSS is empty');
  writeFileSync(target, css);
  console.log('Compiled WILDSTROM baseline ' + BASE.slice(0, 7) + ': ' + links.length + ' stylesheet(s).');
} finally {
  try {
    if (added) git(['worktree', 'remove', '--force', worktree]);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

// The board, time picker, month calendar, proposed dates, lit waves and Venture card were added after Meadow. Schedule already existed,
// so compile its approved layout from a fixed test fixture, never from wizard.css.
// Keep the deployed baseline.css intact.
for (const [input, output] of [
  ['src/wildstrom/plan-board.css', board],
  ['src/wildstrom/time-range.css', timeRange],
  ['src/wildstrom/proposed-dates.css', proposedDates],
  ['src/wildstrom/month-calendar.css', monthCalendar],
  ['src/wildstrom/lit-waves.css', litWaves],
  ['src/wildstrom/venture-card.css', ventureCard],
  ['e2e/fixtures/schedule-layout.css', schedule],
]) {
  const result = await build({
    root, configFile: false, logLevel: 'error',
    build: {
      write: false,
      rolldownOptions: { input: join(root, input) },
    },
  });
  const assets = (Array.isArray(result) ? result : [result]).flatMap(chunk => chunk.output);
  const sheet = assets.find(asset => asset.type === 'asset' && asset.fileName.endsWith('.css'));
  if (!sheet?.source?.length) throw new Error(`No compiled stylesheet for ${input}`);
  writeFileSync(output, sheet.source);
}
