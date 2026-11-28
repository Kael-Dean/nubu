#!/usr/bin/env node
// One entry point for an episode, ordered cheap → expensive. See docs/WORKFLOW.md.
//   npm run ep -- new    <ep_id> [--from <episode>]   scaffold episodes/<ep_id>/ (compose.json, SHOTLIST.md, STATUS.md)
//   npm run ep -- check  <episode>                     ep-check lint (0 tokens, ~1 s)
//   npm run ep -- stills <episode> [t1,t2,...]         scene backgrounds only (default: the compose.json "contact" times)
//   npm run ep -- draft  <episode>                     check → fast main render → contact sheet (look at ONE image)
//   npm run ep -- final  <episode> [--force]           check must pass → full render (all jobs) → contact sheet; counts finals
//   npm run ep -- contact <episode>                    contact sheet from the existing main video
// <episode> = a folder path, a compose.json path, or a prefix of a folder in episodes/ (e.g. "ep03").
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const [cmd, epArg, ...rest] = process.argv.slice(2);
const has = (f) => rest.includes('--' + f);
const die = (m) => { console.error(m); process.exit(1); };
const run = (script, argv) => {
  const r = spawnSync(process.execPath, [path.join(ROOT, script), ...argv], { stdio: 'inherit', cwd: ROOT });
  return r.status ?? 1;
};

function findEpisode(a) {
  if (!a) die('missing <episode>');
  const p = path.resolve(a);
  if (fs.existsSync(p)) return fs.statSync(p).isDirectory() ? path.join(p, 'compose.json') : p;
  const dir = path.join(ROOT, 'episodes');
  const hits = fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => d.startsWith(a)) : [];
  if (hits.length !== 1) die(hits.length ? `"${a}" matches ${hits.join(', ')}` : `no episode matching "${a}" in episodes/`);
  return path.join(dir, hits[0], 'compose.json');
}

const COMPOSE = 'pipeline/compose/compose.js';
const CHECK = 'pipeline/compose/ep-check.js';

if (cmd === 'new') {
  const id = epArg || die('usage: ep new <ep_id> [--from <episode>]');
  const dir = path.join(ROOT, 'episodes', id);
  if (fs.existsSync(dir)) die(`${dir} already exists`);
  const fromI = rest.indexOf('--from');
  const src = fromI >= 0 ? findEpisode(rest[fromI + 1]) : path.join(ROOT, 'pipeline/compose/templates/ep01_reference_compose.json');
  const cfg = JSON.parse(fs.readFileSync(src, 'utf8'));
  const short = id.split('_')[0];
  cfg.episode = id;
  cfg.voice = 'voice/v1/voice.mp3';
  cfg.alignment = 'voice/v1/alignment.json';
  cfg.nubu = 'render/nubu/nubu_talk.webm';
  cfg.outputs = { main: `../../exports/${short}_9x16.mp4`, contact: `../../exports/${short}_contact.png` };
  cfg.scenes = []; cfg.contact = []; cfg.tags = [];
  if (cfg.subs) cfg.subs.breakBefore = [];
  fs.mkdirSync(path.join(dir, 'voice', 'v1'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'render'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'compose.json'), JSON.stringify(cfg, null, 2) + '\n');
  fs.copyFileSync(path.join(ROOT, 'docs/templates/SHOTLIST.md'), path.join(dir, 'SHOTLIST.md'));
  fs.writeFileSync(path.join(dir, 'STATUS.md'), fs.readFileSync(path.join(ROOT, 'docs/templates/STATUS.md'), 'utf8').replace(/\{\{EP\}\}/g, id));
  console.log(`created episodes/${id}/ (compose.json from ${path.relative(ROOT, src)}, SHOTLIST.md, STATUS.md)`);
  console.log('next: write SHOTLIST.md (script + shots) and get it approved before any voice or render.');
  process.exit(0);
}

const cfgPath = findEpisode(epArg);
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const epDir = path.dirname(cfgPath);

switch (cmd) {
  case 'check':
    process.exit(run(CHECK, [cfgPath, ...rest]));
  case 'stills': {
    const ts = rest.find((a) => !a.startsWith('--')) || (cfg.contact || []).map((c) => c.t).join(',');
    if (!ts) die('give times (e.g. 3,12,30) or fill "contact" in compose.json');
    process.exit(run(COMPOSE, ['--stills', ts, cfgPath]));
  }
  case 'contact':
    process.exit(run(COMPOSE, ['--contact', cfgPath]));
  case 'draft': {
    run(CHECK, [cfgPath, '--quiet']); // draft goes ahead with errors, so they can be seen in the picture
    // drafts go to render/_ep_draft.mp4 (+ _ep_draft_contact.png) and never overwrite the export
    const out = path.join(epDir, 'render', '_ep_draft.mp4');
    const cache = path.join(epDir, 'render', 'compose_cache_draft');
    const s = run(COMPOSE, ['--job', 'main', '--draft', '--out', out, '--cache', cache, cfgPath]);
    if (s) process.exit(s);
    process.exit(run(COMPOSE, ['--contact', '--out', out, '--cache', cache, cfgPath]));
  }
  case 'final': {
    if (run(CHECK, [cfgPath, '--quiet']) && !has('force')) die('ep-check has errors → fix them (or --force if the owner accepted them). No final render.');
    const logf = path.join(epDir, 'render', 'finals.log');
    fs.mkdirSync(path.dirname(logf), { recursive: true });
    const n = (fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8').split('\n').filter(Boolean).length : 0) + 1;
    fs.appendFileSync(logf, `${new Date().toISOString()} final #${n}${has('force') ? ' (forced)' : ''}\n`);
    if (n > 2) console.warn(`⚠ final #${n} for this episode (target ≤ 2). Approve changes on stills/draft first.`);
    const s = run(COMPOSE, ['--job', 'all', cfgPath]);
    if (s) process.exit(s);
    process.exit(run(COMPOSE, ['--contact', cfgPath]));
  }
  default:
    die('usage: ep <new|check|stills|draft|final|contact> <episode> — see docs/WORKFLOW.md');
}
