// Record a social-media clip from the web village, frame by frame (smooth whatever the machine's speed):
//   node scripts/clips/capture.mjs <shots.json> <out dir> [--from N] [--to N] [--test]
// The dev server must be running (npm run dev, port 4173). Frames are 1080x1920 PNGs, the page's own HTML (map,
// buttons, radar) is never in them: only the WebGL canvas is read.
// A shot list: {fps, size: [w, h], segments: [{frames, month, hour, weather, festival, sky, cam: [[t, x, y, z, lx, ly, lz,
//   fov?], ...]}]} - camera keys at t in 0..1 over the segment, eased, position and look-at point.
import {chromium} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const [, , shotsFile, outDir, ...rest] = process.argv;
const opt = (k, d) => (rest.includes(k) ? Number(rest[rest.indexOf(k) + 1]) : d);
const TEST = rest.includes('--test');
const shots = JSON.parse(fs.readFileSync(shotsFile, 'utf8'));
const [W, H] = shots.size || [1080, 1920];
fs.mkdirSync(outDir, {recursive: true});

const browser = await chromium.launch({channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']});
const page = await browser.newPage({viewport: {width: W, height: H}, deviceScaleFactor: 1});
page.on('pageerror', (e) => console.error('PAGE', e.message));
await page.goto('http://127.0.0.1:4173/?view=overview&quality=high&hour=12', {waitUntil: 'load'});
await page.waitForFunction(() => document.getElementById('v2-canvas')?.dataset.full === 'true', null, {timeout: 180000});  // flowers, grass and the festival come in after the first picture
await page.addScriptTag({path: new URL('./scenes.js', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')});
console.log('renderer', await page.evaluate(() => {
  const gl = window.__sv2.renderer.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info');
  return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown';
}));

let global = 0;
const from = opt('--from', 0), to = opt('--to', Infinity);
const t0 = Date.now();
for (const seg of shots.segments) {
  const n = TEST ? 2 : seg.frames;
  // set the scene for this segment, then let the village settle (crops, flowers, lights)
  await page.evaluate((seg) => {
    const s = window.__sv2;
    s.landing.hideAll();
    s.renderer.setAnimationLoop(null);  // only this script moves time on
    s.renderer.setPixelRatio(1);
    if (s.walk.enabled) s.walk.exit();
    s.setMonth(seg.month ?? 6);
    s.setHour(seg.hour ?? 12);
    s.climate().state.runs = false;
    if (seg.weather) s.setWeather(seg.weather);
    s.setSky(seg.sky || '');
    s.festival().set(Boolean(seg.festival));
    s.festival().setBoost(seg.boost || 1);
    // a segment with the boy: walking mode (villagers, the dog and the traffic come out), the boy led along seg.kid
    if (seg.kid) {
      const [, x, z] = seg.kid[0];
      s.startWalking(x, z, 0);
      s.setFirstPerson(false);
    }
    window.__clipSeg = seg;
    if (seg.scene) window.__scenes[seg.scene].setup(s, seg);
  }, seg);
  for (let i = 0; i < n; i++, global++) {
    if (global < from || global > to) continue;
    const t = n > 1 ? i / (n - 1) : 0;
    const png = await page.evaluate(async ({t, warm, fps}) => {
      const s = window.__sv2, seg = window.__clipSeg, cam = s.camera;
      const ease = seg.linear ? (u) => u : (u) => u * u * (3 - 2 * u);
      // camera keys: find the pair around t and blend, eased
      const K = seg.cam;
      let k = 0;
      while (k < K.length - 2 && t > K[k + 1][0]) k++;
      const [ta, ...a] = K[k], [tb, ...b] = K[Math.min(k + 1, K.length - 1)];
      let v;
      if (seg.spline) {  // a drone: a smooth Catmull-Rom path through the keys, never stopping at them
        const u = tb > ta ? Math.min(1, Math.max(0, (t - ta) / (tb - ta))) : 0;
        const p0 = K[Math.max(0, k - 1)].slice(1), p3 = K[Math.min(K.length - 1, k + 2)].slice(1);
        v = a.map((p1, j) => {
          const p2 = b[j] ?? p1, q0 = p0[j] ?? p1, q3 = p3[j] ?? p2;
          return 0.5 * ((2 * p1) + (-q0 + p2) * u + (2 * q0 - 5 * p1 + 4 * p2 - q3) * u * u + (-q0 + 3 * p1 - 3 * p2 + q3) * u * u * u);
        });
      } else {
        const u = tb > ta ? ease(Math.min(1, Math.max(0, (t - ta) / (tb - ta)))) : 0;
        v = a.map((x, j) => x + ((b[j] ?? x) - x) * u);
      }
      cam.position.set(v[0], v[1], v[2]);
      cam.fov = v[6] ?? 50;
      cam.updateProjectionMatrix();
      cam.lookAt(v[3], v[4], v[5]);
      if (seg.hourTo !== undefined) s.setHour(seg.hour + (seg.hourTo - seg.hour) * t);
      if (seg.kid) {  // lead the boy: position on his path (linear, so he walks at an even pace), facing where he goes
        const P = seg.kid;
        let j = 0;
        while (j < P.length - 2 && t > P[j + 1][0]) j++;
        const [pa, xa, za] = P[j], [pb, xb, zb] = P[Math.min(j + 1, P.length - 1)];
        const w = pb > pa ? Math.min(1, Math.max(0, (t - pa) / (pb - pa))) : 0;
        const x = xa + (xb - xa) * w, z = za + (zb - za) * w;
        const g = s.village.data.nav.ground, h = s.walk.standAt(x, z, g) ?? g;
        const yaw = (xb !== xa || zb !== za) ? Math.atan2(-(xb - xa), -(zb - za)) : s.walk.yaw;
        s.walk.place(x, h + s.walk.eyeHeight, z, yaw);
      }
      // advance the living things (fireworks, sky lanterns, water, wind) by one frame; the first frame also warms up
      for (let w = 0; w < (warm ? 90 : 1); w++) s.step(1 / fps);
      if (seg.scene) window.__scenes[seg.scene].tick(s, seg, t, 1 / fps);
      cam.position.set(v[0], v[1], v[2]);
      cam.lookAt(v[3], v[4], v[5]);
      s.village.updateLod(cam);
      if (seg.kid || ['kite', 'roast', 'fishing', 'rabbit', 'nap', 'sunset'].includes(seg.scene)) s.life().child.root.visible = true;
      s.frame();
      return s.renderer.domElement.toDataURL('image/jpeg', 0.93);
    }, {t, warm: i === 0, fps: shots.fps || 30});
    if (i === n - 1 && seg.scene) await page.evaluate(() => window.__scenes[window.__clipSeg.scene].done(window.__sv2));
    fs.writeFileSync(path.join(outDir, `${String(global).padStart(4, '0')}.jpg`), Buffer.from(png.split(',')[1], 'base64'));
    if (global % 30 === 0) console.log('FRAME', global, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
}
await browser.close();
console.log('DONE', global, 'frames', `${((Date.now() - t0) / 1000).toFixed(0)} s`);
