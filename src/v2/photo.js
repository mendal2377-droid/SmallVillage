// The old camera (Phase 10): P or the 📷 button takes a picture of the view and develops it as a faded 1990s
// print — warm and soft, grain and a vignette, a white border and the orange date stamp of a compact camera
// (the village calendar's month and hour). Prints can be saved as files and the last 12 stay in the album
// (localStorage `sv2-album`, small JPEGs), shown in the journal. The same look as the Old Memory Series photos.
const KEY = 'sv2-album';
function loadAlbum() {
  try { const a = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(a)) return a; } catch { /* private window */ }
  return [];
}

export function createPhoto({renderer, scene, camera, render = null, getMonth, getHour, sounds, isWalking}) {
  let album = loadAlbum();
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <button id="v2-photo-btn" class="v2-photo-btn" type="button" hidden title="拍照 Take a photo (P)">📷</button>
    <div id="v2-flash" class="v2-flash" hidden></div>
    <section id="v2-print" class="v2-print" hidden aria-label="Photo">
      <img alt="A photo of the village, developed like an old print">
      <div class="v2-print-row">
        <button type="button" data-k="save">💾 保存 Save</button>
        <button type="button" data-k="close">✕ 收起 Close</button>
      </div>
    </section>`;
  document.body.append(...wrap.children);
  const btn = document.getElementById('v2-photo-btn'), flash = document.getElementById('v2-flash'), print = document.getElementById('v2-print');
  const img = print.querySelector('img');
  let lastUrl = '';

  function develop(src) {
    // a 4:3 crop of the frame, aged on a 2D canvas
    const W = 960, H = 720, B = 36;
    const sw = src.width, sh = src.height, k = Math.min(sw / W, sh / H);
    const c = document.createElement('canvas');
    c.width = W + 2 * B; c.height = H + 2 * B + 30;
    const g = c.getContext('2d');
    g.fillStyle = '#f0ead8'; g.fillRect(0, 0, c.width, c.height);
    g.filter = 'blur(0.5px) saturate(0.82) contrast(0.93) sepia(0.2)';
    g.drawImage(src, (sw - W * k) / 2, (sh - H * k) / 2, W * k, H * k, B, B, W, H);
    g.filter = 'none';
    // warm lift of the blacks, a vignette and an uneven fade to one corner
    g.fillStyle = 'rgba(255, 214, 150, 0.08)'; g.fillRect(B, B, W, H);
    const v = g.createRadialGradient(B + W / 2, B + H / 2, H * 0.35, B + W / 2, B + H / 2, H * 0.85);
    v.addColorStop(0, 'rgba(60, 35, 10, 0)'); v.addColorStop(1, 'rgba(60, 35, 10, 0.38)');
    g.fillStyle = v; g.fillRect(B, B, W, H);
    const f = g.createLinearGradient(B, B, B + W, B + H);
    f.addColorStop(0.6, 'rgba(250, 235, 200, 0)'); f.addColorStop(1, 'rgba(250, 235, 200, 0.2)');
    g.fillStyle = f; g.fillRect(B, B, W, H);
    // grain
    const d = g.getImageData(B, B, W, H), px = d.data;
    for (let i = 0; i < px.length; i += 4) { const n = (Math.random() - 0.5) * 22; px[i] += n; px[i + 1] += n; px[i + 2] += n; }
    g.putImageData(d, B, B);
    // the date stamp, in the orange of a compact camera ('98 is the year of the series' first photo)
    const hr = getHour();
    g.font = 'bold 30px Consolas, "Courier New", monospace';
    g.fillStyle = 'rgba(255, 140, 40, 0.88)';
    g.shadowColor = 'rgba(255, 90, 20, 0.6)'; g.shadowBlur = 6;
    g.fillText(`'98 ${getMonth()} ${String(Math.floor(hr)).padStart(2, '0')}:${String(Math.floor((hr % 1) * 60)).padStart(2, '0')}`, B + W - 230, B + H - 26);
    g.shadowBlur = 0;
    return c;
  }

  function take() {
    if (!isWalking()) return;
    sounds.unlock();
    if (render) render(); else renderer.render(scene, camera);  // read the frame in the same task it is drawn
    const c = develop(renderer.domElement);
    lastUrl = c.toDataURL('image/jpeg', 0.9);
    img.src = lastUrl;
    flash.hidden = false;
    flash.classList.remove('v2-flash-go'); void flash.offsetWidth; flash.classList.add('v2-flash-go');
    setTimeout(() => { flash.hidden = true; }, 450);
    sounds.snap();
    print.hidden = false;
    // a small copy for the album
    const t = document.createElement('canvas');
    t.width = 300; t.height = Math.round(300 * c.height / c.width);
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    album.push({src: t.toDataURL('image/jpeg', 0.7), m: getMonth(), h: Math.floor(getHour())});
    album = album.slice(-12);
    try { localStorage.setItem(KEY, JSON.stringify(album)); } catch { album.shift(); }
  }
  btn.addEventListener('click', take);
  print.querySelector('[data-k="close"]').addEventListener('click', () => { print.hidden = true; });
  print.querySelector('[data-k="save"]').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = lastUrl; a.download = `village-photo-${Date.now()}.jpg`; a.click();
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input,select,textarea') || e.repeat) return;
    if (e.code === 'KeyP') take();
    if (e.code === 'Escape' && !print.hidden) print.hidden = true;
  });
  return {
    take,
    get album() { return album; },
    update() { btn.hidden = !isWalking(); },
    journalHtml() {
      if (!album.length) return '<h3 class="v2-diary-title">相册 · Album</h3><p class="v2-album-empty">按 P 或 📷 拍照 — press P or 📷 to take a photo</p>';
      return `<h3 class="v2-diary-title">相册 · Album (${album.length})</h3><div class="v2-album">${album.slice().reverse().map((p) => `<img src="${p.src}" alt="${p.m}月 ${p.h}点">`).join('')}</div>`;
    },
  };
}
