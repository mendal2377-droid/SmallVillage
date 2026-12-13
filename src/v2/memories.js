import {toonUniforms} from './toon.js';
import {SPOTS} from './people.js';
import {STOP} from './entrance.js';

// Fragments of imagined childhood, never objectives. Keep private notes separate from the list of visited places.
const pages = {
  home: ['家门口', 'Home', '还没敲门，先喊了一声妈。', 'Before I knock, I call out for Mum.'],
  evening: ['放学路上', 'The way home', '车铃响了两声，我们就给夏天让了条路。', 'Two rings of a bicycle bell, and we made way for summer.'],
  linen: ['院子里', 'In the yard', '被单晒了一天，晚上盖着太阳睡。', 'After a day on the line, the sheets brought the sun to bed.'],
  shop: ['小卖部', 'The shop', '糖纸摊平了，能看见一个红太阳。', 'Through a candy wrapper, the sun was red.'],
  school: ['学校', 'School', '铃声一响，整条路都是脚步声。', 'One bell, then a whole road full of footsteps.'],
  bus: ['村口', 'The bus stop', '车开远了，还在挥手。', 'The bus was out of sight. We were still waving.'],
  pond: ['塘边', 'The pond', '石子沉下去，天又慢慢合上了。', 'The pebble sank. The sky slowly closed over it.'],
  afterRain: ['雨停了', 'After the rain', '雨明明停了，屋檐还在一滴一滴地数。', 'The rain had stopped. The eaves kept counting.'],
  rain: ['雨天', 'Rain', '檐下伸出一只手，接满了就倒掉。', 'A palm under the eaves. Fill it, tip it out, repeat.'],
  snow: ['雪天', 'Snow', '回去时，踩着来时的脚印。', 'On the way back, I stepped in my own tracks.'],
  night: ['天黑了', 'Nightfall', '再玩一会儿，就一会儿。', 'Five more minutes. Just five.'],
  summer: ['暑假', 'Summer break', '蝉叫了一下午，暑假还很长。', 'Cicadas all afternoon. Weeks of summer left.'],
  lane: ['小路', 'The lane', '小时候，这条路好长。', 'This road used to be so long.'],
};
function pageAt(p, state, water) {
  const near = ([x, z], r) => Math.hypot(p.x - x, p.z - z) < r;
  if (state.afterRain>.2 && state.rain<.05 && near([-54,97.4],8)) return 'afterRain';
  if (state.month>=6 && state.month<=9 && state.hour>=17 && state.hour<18.75 &&
      !['storm','rain'].includes(state.weather) && p.x>-67 && p.x<-42 && Math.abs(p.z-93.5)<6) return 'evening';
  if (p.x>-34 && p.x<-28 && p.z>107 && p.z<115 && p.y<3 && !['rain','storm','snow'].includes(state.weather)) return 'linen';
  if (near(SPOTS.homeGate, 16) || near(SPOTS.home, 14)) return 'home';
  if (near(SPOTS.shop, 12)) return 'shop';
  if (near([-37, -173], 32)) return 'school';
  if (near([STOP.x, STOP.z], 14)) return 'bus';
  if (water < 16) return 'pond';
  if (state.weather === 'snow') return 'snow';
  if (['rain', 'storm'].includes(state.weather)) return 'rain';
  if (state.sun.el < 0) return 'night';
  if (state.month >= 6 && state.month <= 8 && state.sun.el > 20) return 'summer';
  return 'lane';
}

export function createMemories({fishing, ambience, player, climate}) {
  const key = 'sv2-memories';
  const saved = new Set(), seen = new Set();
  try {
    for (const id of JSON.parse(localStorage.getItem(key) || '[]')) {
      if (typeof id === 'string' && Object.hasOwn(pages, id)) saved.add(id);
    }
  } catch { /* A private window can still keep this visit. */ }
  const note = document.createElement('aside');
  note.className = 'v2-memory';
  note.setAttribute('role', 'status');
  document.body.append(note);
  const noteKey = id => 'sv2-note-' + id;
  function personal(id) {
    try { return localStorage.getItem(noteKey(id))?.slice(0, 80) || ''; }
    catch { return ''; }
  }
  // Journal content is HTML. Always encode user text, including on reload.
  function escaped(value) {
    const el = document.createElement('span');
    el.textContent = value;
    return el.innerHTML;
  }
  function journalPage(id) {
    return `<blockquote class="v2-fragment">${lines(id)}
      <details><summary>写给那年的自己 · To my younger self</summary>
        <label>下次停在这里，读到自己的话。 · Read this here next time.
          <textarea maxlength="80" rows="2" data-fragment="${id}" placeholder="那年夏天…  That summer…">${escaped(personal(id))}</textarea>
        </label>
        <small>只存于此浏览器，清空即删除。 · Saved in this browser. Clear to erase.</small>
        <output aria-live="polite"></output>
      </details></blockquote>`;
  }
  document.addEventListener('keydown', e => {
    if (e.target.matches?.('textarea[data-fragment]')) e.stopPropagation();
  });
  document.addEventListener('input', e => {
    const id = e.target.dataset?.fragment;
    if (!saved.has(id)) return;
    const result = e.target.closest('details').querySelector('output');
    const value = e.target.value.trim();
    try {
      if (value) localStorage.setItem(noteKey(id), value);
      else localStorage.removeItem(noteKey(id));
      result.textContent = value ? '已保存 · Saved' : '已删除 · Erased';
      seen.delete(id);
    } catch { result.textContent = '无法保存 · Storage unavailable'; }
  });
  function lines(id, custom = '') {
    const [place, en, zh, text] = pages[id];
    if (custom) return `<small>${place} · ${en}</small><strong>${escaped(custom)}</strong>`;
    return `<small>${place} · ${en}</small><strong lang="zh">${zh}</strong><span>${text}</span>`;
  }
  fishing.setFragments(() => saved.size
    ? '<details class="v2-pages"><summary>旧时光 · Letters home</summary>' +
      [...saved].reverse().map(journalPage).join('') + '</details>'
    : '<p>停一停，听听村子里的声音。 · Stand still for a few seconds and listen.</p>');

  let last = null, stride = 0, still = 0, showing = false;
  function hide() {
    if (showing) {
      delete document.body.dataset.memory;
      note.replaceChildren();
      showing = false;
    }
  }
  function leave() { hide(); last = null; stride = still = 0; }
  // A gesture brings the controls back immediately, even if the child stays put.
  for (const input of ['pointerdown', 'keydown', 'wheel']) {
    window.addEventListener(input, () => { hide(); still = 0; }, {capture: true, passive: true});
  }
  function update(dt, free, water) {
    if (!free || document.hidden) { leave(); return; }
    const p = player.position;
    const distance = last ? Math.hypot(p.x - last.x, p.z - last.z) : 0;
    if (!last) last = p.clone();
    last.copy(p);
    if (distance > 0.0001) {
      hide();
      still = 0;
      if (distance > 1) { stride = 0; return; }
      const speed = distance / Math.max(dt, 0.001);
      stride += distance;
      if (stride >= (speed > 3 ? 0.96 : 0.68)) {
        stride = 0;
        if(climate.state.wet>.12 && p.y<2.1)toonUniforms.uStepRipple.value.set(p.x,p.z,toonUniforms.uTime.value);
        ambience.step(speed, climate.state.afterRain>.32?'rain':climate.state.weather);
      }
      return;
    }
    still += dt;
    if (still >= 12) { hide(); return; }
    if (still < 5 || showing || document.body.dataset.help || document.querySelector('.v2-cal-chip[aria-expanded="true"]')) return;
    const id = pageAt(p, climate.state, water);
    if (seen.has(id)) return;
    seen.add(id);
    saved.add(id);
    try { localStorage.setItem(key, JSON.stringify([...saved])); } catch { /* full */ }
    note.innerHTML = lines(id, personal(id));
    document.body.dataset.memory = id;
    showing = true;
    if (id === 'school' && climate.state.sun.el > 0) ambience.schoolBell();
    else if (id === 'home' || id === 'night' || personal(id)) ambience.letter();
  }
  return {update, leave};
}
