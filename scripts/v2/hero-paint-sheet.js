// scripts/v2/hero-paint-sheet.js — H1d review: review/hero/paint-turntable.png = the painted Casual hero (front, 3/4, side, back, 390 px tiles) next to the Casual reference crop,
// + review/hero/paint-gate.json (the paint rule on every part's real pixels). `node scripts/v2/hero-paint-sheet.js`
import {writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {startServer} from './server.js';
import {launch} from './browser.js';

const OUT = 'review/hero', W = 390, H = 700, yaws = [['front', 0], ['3/4', 40], ['side', 90], ['back', 180]];
mkdirSync(OUT, {recursive: true});
const server = await startServer(), browser = await launch();
try {
  const page = await browser.newPage({viewport: {width: 400, height: 720}}), errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(r.status() + ' ' + r.url()); });
  await page.goto(`${server.url}/engine/fixtures/paint/index.html`); await page.waitForFunction(() => window.__paint || null, null, {timeout: 600000});
  for (const [name, yaw] of yaws) { const url = await page.evaluate(([y, w, h]) => window.__paint.render(y, w, h), [yaw, W, H]); writeFileSync(`${OUT}/paint-${name.replace('/', '')}.png`, Buffer.from(url.split(',')[1], 'base64')); }
  const audit = await page.evaluate(() => window.__paint.audit()), stats = await page.evaluate(() => window.__paint.stats);
  const bad = audit.filter(a => a.fails?.length); writeFileSync(`${OUT}/paint-gate.json`, JSON.stringify({stats, parts: audit, pass: !bad.length && !errs.length, errors: errs}, null, 1));
  console.log(`${bad.length || errs.length ? 'FAIL' : 'PASS'} paint rule: ${audit.length} painted parts, colours ${audit.map(a => a.colours).join('/')}, noise ${audit.map(a => a.noise).join('/')}${errs.length ? ' errors: ' + errs.join('; ') : ''}`);
} finally { await browser.close(); server.close(); }
execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw
W,H=${W},${H}; names=${JSON.stringify(yaws.map(y => y[0].replace('/', '')))}
ref=Image.open('docs/hero/ref/hero-v2-casual.png').convert('RGB'); rw,rh=ref.size
crop=ref.crop((int(rw*.805),int(rh*.395),int(rw*.965),int(rh*.625))); s=H/crop.height; crop=crop.resize((int(crop.width*s*.9),int(H*.9)),Image.LANCZOS)
sheet=Image.new('RGB',(W*4+crop.width+10,H),(185,198,228))
for i,n in enumerate(names): sheet.paste(Image.open(f'${OUT}/paint-{n}.png').convert('RGB'),(i*W,0))
sheet.paste(crop,(W*4+10,(H-crop.height)//2)); sheet.save('${OUT}/paint-turntable.png')
`], {stdio: 'inherit'});
console.log('wrote review/hero/paint-turntable.png');
