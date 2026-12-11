// What a picture costs on this computer, measured in a hidden browser: the answer to "it is laggy on pc" before
// anything in the game is changed (Robin, 2026-12-11: "Its laggy like crazy on pc"; docs/lessons.md, 43 and 44).
// The game must be served first (the pane's server, or `npm run dev`).
//
//   npm run frames                                        Norrköping, this screen's size, 20 seconds, W held
//   npm run frames -- --town miami --drive fly:250        through the town at 250 km/h, walls off (new parts built)
//   npm run frames -- --sound                             with the sound on (the tests are muted otherwise)
//   npm run frames -- --profile                           where the script's time goes, by function
//   npm run frames -- --no-card                           a browser drawing without the graphics card
//   npm run frames -- --no-jit                            a browser with its fast script engine off (Edge's "enhanced security")
//   npm run frames -- --slow 16                           the processor 16 times slower, from after the start
//   npm run frames -- --browser edge --url https://mrdriver.pages.dev/
//
// It prints the pictures a second, the script's part of a picture, the game's own log (the level it chose, the
// graphics card, the script's speed, what it changed) and what it kept for next time. It ends by stopping every
// process that holds its browser's profile and printing how many hidden browsers are left: that must be 0.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};
const BROWSERS = {
  chrome: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  edge: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
};
const pick = opt('browser', existsSync(BROWSERS.chrome) ? 'chrome' : 'edge');
const exe = BROWSERS[pick] || pick;
const size = opt('size', '1920x1080');
const [w, h] = size.split('x').map(Number);
const seconds = Number(opt('seconds', '20'));
const drive = opt('drive', 'gears'); // 'gears' (W held, five shifts up) | 'idle' | 'fly:<km/h>'
const base = opt('url', 'http://localhost:5174/');
const url = base.includes('?') ? base : `${base}?town=${opt('town', 'norrkoping')}${flag('sound') ? '' : '&mute=1'}${opt('q', '') ? `&q=${opt('q')}` : ''}`;
const extra = [];
if (flag('no-card')) extra.push('--disable-gpu');
if (flag('no-jit')) extra.push('--js-flags=--jitless');
if (flag('sound')) extra.push('--autoplay-policy=no-user-gesture-required');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9400 + Math.floor(Math.random() * 400);
const profile = mkdtempSync(join(tmpdir(), 'frames-'));
const hidden = () => {
  if (process.platform !== 'win32') return [];
  const out = spawnSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -match '--headless' } | ForEach-Object { "$($_.ProcessId) $($_.CommandLine)" }`], { encoding: 'utf8' });
  return String(out.stdout || '').split(/\r?\n/).filter(Boolean);
};
// Edge starts itself again under another process id, so killing the one spawned leaves the browser running, with
// the game in it (twelve were left on Robin's computer, 2026-12-11, and made every later number wrong). Whatever
// still holds this run's profile is stopped when the script ends, however it ends.
const stopAll = () => {
  if (process.platform !== 'win32') return;
  for (const line of hidden()) if (line.includes(basename(profile))) spawnSync('taskkill', ['/PID', line.split(' ')[0], '/T', '/F'], { stdio: 'ignore' });
};
process.on('exit', stopAll);

const before = hidden().length;
if (before) console.log(`NOTE: ${before} hidden browser processes were already running on this computer: the numbers below are not to be trusted until they are stopped.`);
const browser = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${w},${h}`, '--no-first-run', '--mute-audio', ...extra, 'about:blank'], { stdio: 'ignore' });
let target = null;
for (let i = 0; i < 60 && !target; i++) {
  try {
    target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  } catch {
    await sleep(250);
  }
}
if (!target) {
  console.log(`The browser did not start: ${exe}`);
  process.exit(1);
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d);
    pending.delete(d.id);
  }
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
});
const send = (method, params = {}) => new Promise((r) => {
  const n = ++id;
  pending.set(n, r);
  ws.send(JSON.stringify({ id: n, method, params }));
});
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  return r.result.exceptionDetails ? `ERR ${r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text}` : r.result.result.value;
};
const key = (type, code) => ev(`window.dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', bubbles: true })); 1`);

await send('Runtime.enable');
await send('Page.enable');
await send('Profiler.enable');
await send('Page.navigate', { url });
let town = null;
for (let i = 0; i < 240 && !town; i++) {
  await sleep(250);
  town = await ev(`typeof dev !== 'undefined' && dev.town() ? dev.town().id : null`);
}
if (!town || String(town).startsWith('ERR')) {
  console.log(`No town after a minute at ${url}: is the game served there?`);
  process.exit(1);
}
await ev(`(() => { for (const b of document.querySelectorAll('#howto .go, .sheet:not([hidden]) .go')) b.click(); return 1; })()`);
await sleep(2500);
// Every picture: the time since the last one, and the time its script took. Flying moves the car west and back
// each picture with the walls off, so new parts of the town are built as at speed.
await ev(`(() => {
  window.__js = []; window.__gap = []; window.__fly = 0; window.__x0 = dev.car().x;
  let last = performance.now();
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => {
    const gap = t - last; last = t; __gap.push(gap);
    if (__fly) { const c = dev.car(); if (Math.abs(c.x - __x0) > 2500) { __fly = -__fly; c.x = __x0 + Math.sign(c.x - __x0) * 2499; } c.x -= __fly * Math.min(0.1, gap / 1000); }
    const a = performance.now(); cb(t); __js.push(performance.now() - a);
  });
  return 1;
})()`);
if (drive.startsWith('fly:')) await ev(`(() => { const w = dev.world(); const hit = w.collide; w.collide = (x, z, r) => ({ ...hit(x, z, r), hit: false, x, z }); window.__fly = ${Number(drive.slice(4)) / 3.6}; return 1; })()`);
if (opt('slow', '')) await send('Emulation.setCPUThrottlingRate', { rate: Number(opt('slow')) });
if (drive !== 'idle') await key('keydown', 'KeyW');
if (flag('profile')) {
  await send('Profiler.setSamplingInterval', { interval: 250 });
  await send('Profiler.start');
}
const t0 = Date.now();
let shifts = 0;
while (Date.now() - t0 < seconds * 1000) {
  await sleep(1500);
  if (drive === 'gears' && shifts < 5) {
    await key('keydown', 'ShiftLeft');
    await key('keyup', 'ShiftLeft');
    shifts++;
  }
}
const cpu = flag('profile') ? (await send('Profiler.stop')).result.profile : null;

const at = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
const round = (x) => Math.round(x * 10) / 10;
const js = JSON.parse(await ev(`JSON.stringify(__js)`));
const gap = JSON.parse(await ev(`JSON.stringify(__gap)`)).slice(3);
const jsSorted = js.slice().sort((a, b) => a - b);
const gapSorted = gap.slice().sort((a, b) => a - b);
const total = gap.reduce((n, x) => n + x, 0);
console.log(`${town}, ${size}, ${pick}, ${drive}${extra.length ? `, ${extra.join(' ')}` : ''}${opt('slow', '') ? `, processor ${opt('slow')} times slower` : ''}`);
console.log(`  ${gap.length} pictures in ${round(total / 1000)} s: ${Math.round((gap.length * 1000) / total)} a second`);
console.log(`  between pictures: median ${round(at(gapSorted, 0.5))} ms, 95% ${round(at(gapSorted, 0.95))}, 99% ${round(at(gapSorted, 0.99))}, worst ${Math.round(gapSorted[gapSorted.length - 1])}`);
console.log(`  the script's part of a picture: median ${round(at(jsSorted, 0.5))} ms, 95% ${round(at(jsSorted, 0.95))}, 99% ${round(at(jsSorted, 0.99))}, worst ${Math.round(jsSorted[jsSorted.length - 1])}`);
console.log(`  pictures whose script took over 25 ms: ${js.filter((x) => x > 25).length}, over 50: ${js.filter((x) => x > 50).length}, over 100: ${js.filter((x) => x > 100).length}`);
console.log(String(await ev(`dev.report()`)).split('\n').slice(1).map((l) => `  ${l}`).join('\n'));
console.log(`  the start screen's warning: ${await ev(`(() => { const n = document.getElementById('slowNote'); return n && !n.hidden ? n.textContent : 'none'; })()`)}`);
console.log(`  kept for next time: ${await ev(`(() => { try { const s = JSON.parse(localStorage.getItem('mrdriver.settings') || '{}'); return JSON.stringify({ detected: s.detected ?? null, detectedScale: s.detectedScale ?? null }); } catch (e) { return String(e); } })()`)}`);
if (errors.length) console.log(`  errors: ${errors.slice(0, 5).join(' | ').slice(0, 600)}`);

if (cpu) {
  // The script's own time by function, in ms a picture.
  const self = new Map();
  const dt = cpu.timeDeltas;
  const byId = new Map(cpu.nodes.map((n) => [n.id, n]));
  cpu.samples.forEach((nodeId, i) => {
    const f = byId.get(nodeId).callFrame;
    const name = `${f.functionName || '(anonymous)'} ${f.url.split('/').slice(-2).join('/').split('?')[0]}:${f.lineNumber}`;
    self.set(name, (self.get(name) || 0) + (dt[i] || 0) / 1000);
  });
  console.log('  where the time goes (own time, ms a picture):');
  for (const [name, ms] of [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`    ${(ms / gap.length).toFixed(2).padStart(7)}  ${name}`);
}

ws.close();
browser.kill();
await sleep(600);
stopAll();
try {
  rmSync(profile, { recursive: true, force: true });
} catch {
  // (the browser may still hold a file for a moment; the temp folder is cleared by the system)
}
console.log(`  hidden browsers left on this computer: ${hidden().length}`);
process.exit(errors.length ? 1 : 0);
