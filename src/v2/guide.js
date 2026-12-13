// A guide for a first visit and for finding things after it:
//  - the first walk: a few short steps on a glass card (walk, look round, run and jump, go to the shop for Mum, come
//    home, open the journal), each ticking itself off when done; skippable, and never shown again once finished;
//  - 「要做的事」 at the top of the journal: the places and the things to do, ticked as they are found, each with a
//    hint for the ones still to find; places are found by going there, activities by doing them;
//  - on the radar, a small ❔ for each place not yet found within reach, and the next stop of the first walk.
// Kept in localStorage: sv2-tour (the first walk), sv2-found (what has been found).
import {GARDEN, inGarden} from './garden.js';
import {onIsland} from './island.js';
import {STOP} from './entrance.js';
import {SPOTS} from './people.js';

const TOUR_KEY = 'sv2-tour', FOUND_KEY = 'sv2-found';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };
const near = (p, x, z, r) => Math.hypot(p.x - x, p.z - z) < r;

// [id, icon, zh, en, hint, found(ctx)]  ctx: {p (the child), diary, fishCount, festival, coast}
const THINGS = [
  ['home', '🏠', '老家', 'Home', '家在村子南边的巷子里 · in the lane on the south side', (c) => near(c.p, ...SPOTS.homeGate, 7) || near(c.p, ...SPOTS.home, 9)],
  ['shop', '🏪', '小卖部', 'The village shop', '家西边的巷子里 · along the lane, west of home', (c) => near(c.p, ...SPOTS.shop, 5)],
  ['garden', '🥬', '菜园', 'The vegetable garden', '家南边，竹篱笆围着 · south of home, behind a bamboo fence', (c) => inGarden(c.p.x, c.p.z, 1)],
  ['still', '🍃', '静心', 'Sit still', '在菜园或竹岛上按「静心」 · in the garden or on the island', (c) => Boolean(c.diary.still)],
  ['pond', '🦆', '南坑塘', 'The south pond', '鸭子和鹅在那儿 · where the ducks and geese swim', (c) => near(c.p, -206, 76, 28)],
  ['fish', '🎣', '钓鱼', 'Fishing', '走到塘边按 F · walk to a pond edge, press F', (c) => c.fishCount > 0],
  ['island', '🎋', '竹岛', 'The bamboo island', '北坑塘中间，走木板桥过去 · the north pond, over the plank bridge', (c) => onIsland(c.p.x, c.p.z)],
  ['school', '🏫', '学校', 'The school', '村子北边 · on the north side of the village', (c) => near(c.p, -37, -173, 25)],
  ['bus', '🚌', '村口', 'The bus stop', '大路往东走到村口 · east along the main road', (c) => near(c.p, STOP.x, STOP.z, 6)],
  ['city', '🏙', '进城', 'Into the city', '在村口等车 · wait at the bus stop', (c) => Boolean(c.diary.city)],
  ['kite', '🪁', '放风筝', 'Fly a kite', '春天，开阔的地里 · spring, in open fields', (c) => Boolean(c.diary.kite)],
  ['bugs', '🪰', '捉蜻蜓', 'Catch dragonflies', '夏天的塘边 · by a pond in summer', (c) => Boolean(c.diary.bugs || c.diary.fireflies)],
  ['glean', '🌾', '拾麦穗', 'Glean wheat', '六月收麦以后的地里 · the wheat fields after the June harvest', (c) => Boolean(c.diary.glean)],
  ['roast', '🍠', '烤红薯', 'Roast sweet potatoes', '秋天的地里，冬天的院子 · autumn fields, the winter yard', (c) => Boolean(c.diary.roast)],
  ['ice', '⛸', '打出溜滑', 'Slide on the ice', '冬天结冰的塘 · a frozen pond in winter', (c) => Boolean(c.diary.ice)],
  ['tricycle', '🛺', '电三轮', 'The tricycle', '家里院子 · in the home yard', (c) => Boolean(c.diary.tricycle)],
  ['festival', '🧧', '过年', 'New Year', '日历上点「过年」 · turn on New Year in the calendar', (c) => c.festival],
  ['coast', '🌊', '梦里的海', 'The dream coast', '地图右下角 · from the map, bottom right', (c) => c.coast],
];

export function createGuide({walk, player, life, acts, fishing, story, getFestival}) {
  const found = new Set(load(FOUND_KEY, []));
  let tour = load(TOUR_KEY, {step: 0, done: false});
  const ctx = () => {
    let fishCount = 0;
    try { fishCount = (JSON.parse(localStorage.getItem('sv2-fish-journal'))?.entries || []).length; } catch { /* none */ }
    let coast = false;
    try { coast = Boolean(localStorage.getItem('sv2-coast-visited')); } catch { /* none */ }
    return {p: player.position, diary: acts?.api?.diary || {}, fishCount, festival: Boolean(getFestival?.()?.on), coast};
  };

  // ---------------------------------------------------------------- the first walk
  const coarse = matchMedia('(pointer: coarse)').matches;
  const STEPS = [
    {zh: '走走看', en: coarse ? 'Push the stick at the bottom left to walk.' : 'Walk with W A S D (or the arrow keys).', done: (s) => s.moved > 6},
    {zh: '看看四周', en: coarse ? 'Drag on the picture to look round.' : 'Drag with the mouse to look round.', done: (s) => s.turned > 0.6},
    {zh: '跑一跑，跳一跳', en: coarse ? 'Push the stick all the way to run; tap 跳 to jump.' : 'Hold Shift to run; Space jumps.', done: (s) => s.ran || s.jumped},
    {zh: '妈妈说：去小卖部看看', en: 'Mum says: go and see the shop. Follow the yellow dot on the radar.', target: () => SPOTS.shop, done: (s, c) => near(c.p, ...SPOTS.shop, 5)},
    {zh: '回家吧', en: 'Now head home: the yellow dot again.', target: () => SPOTS.homeGate, done: (s, c) => near(c.p, ...SPOTS.homeGate, 5) || near(c.p, ...SPOTS.home, 9)},
    {zh: '打开日记', en: coarse ? 'Open the journal (📖 at the bottom): what there is to do and find.' : 'Open the journal (J, or 📖 at the bottom): what there is to do and find.', done: () => fishing?.journalOpen},
  ];
  const card = document.createElement('section');
  card.className = 'v2-coach';
  card.hidden = true;
  card.innerHTML = '<p class="v2-coach-step"></p><b></b><small></small><button type="button" class="v2-coach-skip">跳过 Skip</button>';
  document.body.append(card);
  const [stepEl, zhEl, enEl] = [card.querySelector('.v2-coach-step'), card.querySelector('b'), card.querySelector('small')];
  card.querySelector('.v2-coach-skip').addEventListener('click', () => finishTour());
  const S = {moved: 0, turned: 0, ran: false, jumped: false, last: null, yaw: null, doneT: 0};
  function finishTour() {
    tour = {step: STEPS.length, done: true};
    save(TOUR_KEY, tour);
    card.hidden = true;
  }
  function showStep() {
    const st = STEPS[tour.step];
    stepEl.textContent = `第一次来 · First visit ${tour.step + 1}/${STEPS.length}`;
    zhEl.textContent = st.zh;
    enEl.textContent = st.en;
    card.classList.remove('v2-coach-done');
  }

  // ---------------------------------------------------------------- the journal page
  fishing?.setJournalTop?.(() => {
    const items = THINGS.map(([id, icon, zh, en, hint]) => {
      const ok = found.has(id);
      return `<li class="${ok ? '' : 'v2-journal-unknown'}"><span class="v2-diary-icon">${ok ? icon : '❔'}</span><b>${zh}</b><small>${ok ? en + ' ✓' : hint}</small></li>`;
    }).join('');
    return `<h3 class="v2-diary-title">要做的事 · Things to do and find (${found.size}/${THINGS.length})</h3>
      <ul class="v2-journal-grid v2-diary v2-todo">${items}</ul>`;
  });

  // ---------------------------------------------------------------- the radar: places not yet found, the next stop
  const PLACE_AT = {home: SPOTS.homeGate, shop: SPOTS.shop, garden: [(GARDEN.rect[0] + GARDEN.rect[2]) / 2, GARDEN.rect[1] - 1], pond: [-206, 86],
    island: [-226, -172], school: [-37, -173], bus: [STOP.x, STOP.z]};
  story?.setRadarExtra?.((blip, P, rc) => {
    for (const [id, at] of Object.entries(PLACE_AT)) if (!found.has(id)) blip(at[0], at[1], '❔', 15, false);
    const st = !tour.done && !document.body.dataset.summerWalk && STEPS[tour.step];
    const tgt = st?.target?.();
    if (tgt) {
      const [a, b] = P(tgt[0], tgt[1]), l = Math.hypot(a, b), m = 136, k = l > m ? m / l : 1;
      rc.fillStyle = '#ffcc1a'; rc.strokeStyle = '#7a5a00'; rc.lineWidth = 2; rc.beginPath(); rc.arc(a * k, b * k, 8, 0, 7); rc.fill(); rc.stroke();
    }
  });

  let checkT = 0;
  return {
    found, THINGS,
    restartTour() { tour = {step: 0, done: false}; save(TOUR_KEY, tour); },
    update(dt, jumped = false) {
      if (!walk.enabled) { card.hidden = true; return; }
      // the first walk
      if (document.body.dataset.summerWalk) { card.hidden = true; S.last = null; S.yaw = null; }
      else if (!tour.done) {
        card.hidden = false;
        const p = player.position;
        if (S.last) S.moved += Math.hypot(p.x - S.last.x, p.z - S.last.z);
        S.last = {x: p.x, z: p.z};
        if (S.yaw !== null) S.turned += Math.abs(Math.atan2(Math.sin(walk.yaw - S.yaw), Math.cos(walk.yaw - S.yaw)));
        S.yaw = walk.yaw;
        if ((life.kid?.speed ?? 0) > 2.8) S.ran = true;
        if (jumped) S.jumped = true;
        const st = STEPS[tour.step];
        if (S.doneT > 0) {
          if ((S.doneT -= dt) <= 0) {
            tour.step++;
            save(TOUR_KEY, tour);
            if (tour.step >= STEPS.length) finishTour(); else showStep();
          }
        } else if (st.done(S, ctx())) {
          card.classList.add('v2-coach-done');
          zhEl.textContent = '✓ ' + st.zh;
          S.doneT = 1.2;
        } else if (zhEl.textContent !== st.zh) showStep();
      }
      // what has been found
      if ((checkT -= dt) <= 0) {
        checkT = 0.6;
        const c = ctx();
        let added = false;
        for (const [id, icon, zh, en, hint, test] of THINGS) {
          if (found.has(id)) continue;
          try { if (test(c)) { found.add(id); added = true; acts?.api?.toast?.(`${icon} 发现：${zh}\nFound: ${en}`, 3); } } catch { /* not ready yet */ }
        }
        if (added) save(FOUND_KEY, [...found]);
      }
    },
  };
}
