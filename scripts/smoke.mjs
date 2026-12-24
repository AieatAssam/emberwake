#!/usr/bin/env node
// Smoke test: boots the game, starts a run from the menus, then plays a short simulated run.
// Fails on any page error, a missing title screen, a save that does not load, or a run that does not progress.
//
//   npm run smoke
//
// It starts and stops its own dev server on the first free port from 5490 (window.__sim exists only there). Playwright is not a project
// dependency: install it anywhere and point PLAYWRIGHT at its index.mjs; PW_CHROMIUM picks the browser.
import { createServer } from 'vite';

const SIM_SECS = 120;
const LIMIT_MS = 180000;
const problems = [];

async function loadPlaywright() {
  for (const from of [process.env.PLAYWRIGHT, 'playwright', '/opt/node-tools/node_modules/playwright/index.mjs']) {
    if (!from) continue;
    try { return await import(from); } catch { /* try the next place */ }
  }
  return null;
}

const pw = await loadPlaywright();
const chromium = pw && (pw.chromium || pw.default?.chromium);
if (!chromium) {
  console.error('SMOKE FAILED: Playwright was not found, so nothing was tested.\n'
    + 'Install it outside the project (npm install --prefix ~/pw playwright && npx --prefix ~/pw playwright install chromium),\n'
    + 'then run: PLAYWRIGHT=~/pw/node_modules/playwright/index.mjs npm run smoke');
  process.exit(1);
}

let server = null, browser = null;
const watchdog = setTimeout(() => { console.error(`SMOKE FAILED: not finished after ${LIMIT_MS / 1000}s`); process.exit(1); }, LIMIT_MS);

async function play() {
  server = await createServer({ logLevel: 'error', server: { port: 5490, host: '127.0.0.1' } });
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM || undefined,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => problems.push(`page error: ${e.stack || e}`));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) problems.push(`console error: ${m.text()}`); });
  // web fonts are decoration; do not let the network decide the result
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.addInitScript(() => localStorage.setItem('emberwake_save_v1', '{"cinders":777}'));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);

  const title = await page.waitForSelector('.title-wrap [data-a="play"]').catch(() => null);
  if (!title) { problems.push('the title screen did not appear'); return; }

  if (!(await page.textContent('[data-a="hearth"]')).includes('777')) problems.push('a saved game does not load');

  // the real path: menus, HUD, rendering and the page's own ticker
  await page.click('[data-a="play"]');
  await page.click('[data-a="go"]');
  const ran = await page.waitForFunction(() => window.__game && window.__game.time > 2 && document.querySelector('#timer').textContent !== '00:00').catch(() => null);
  if (!ran) { problems.push('a run started from the menus does not advance'); return; }

  // then a bot run, with its effects drawn
  const res = await Promise.race([
    page.evaluate((secs) => window.__sim(secs, 'warden', { skill: 'skilled', stage: 'gloam', difficulty: 'easy', meta: 0.5, seed: 1, dt: 0.05, render: true }), SIM_SECS),
    new Promise((_, rej) => { setTimeout(() => rej(new Error('the simulated run did not finish')), 90000).unref(); }),
  ]);
  console.log(`simulated ${res.time}s: level ${res.level}, ${res.kills} kills, ${res.dead ? `killed by ${res.killedBy}` : 'alive'}`);
  // far below what any bot reaches, so luck cannot fail it (sims are not reproducible run to run)
  if (res.time < 30 || res.kills < 20 || res.level < 3) problems.push(`the simulated run does not progress: ${res.time}s, ${res.kills} kills, level ${res.level}`);
}

try { await play(); } catch (e) { problems.push(String(e.message || e).split('\n')[0]); }
await browser?.close().catch(() => {});
await server?.close();
clearTimeout(watchdog);
if (problems.length) { console.error(`SMOKE FAILED\n- ${[...new Set(problems)].slice(0, 8).join('\n- ')}`); process.exit(1); }
console.log('smoke ok');
process.exit(0);
