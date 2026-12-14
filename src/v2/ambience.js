// The village soundscape, synthesised with WebAudio: wind in the poplars, rain, cicadas on summer afternoons,
// birdsong by day (sparrows and magpies), crows in winter, crickets and frogs on summer nights (frogs louder
// by the ponds), a rooster at dawn and a dog somewhere far off. It starts after the first touch or key (as
// browsers require) and can be muted from the calendar card.
import {sounds} from './sounds.js';

const KEY = 'sv2-sound';
const rnd = Math.random;

export function createAmbience({getState, button}) {
  let enabled = true;
  try { enabled = localStorage.getItem(KEY) !== 'off'; } catch { /* storage blocked */ }
  let ctx = null, master = null, wind = null, rain = null, cicada = null;
  const timers = {bird: 2, cricket: 1, frog: 2, crow: 5, rooster: 3, dog: 20};

  let leaves, shore, phrase = 0, nextPhrase = 0;
  let kitchen, nextChop = 0, chops = 0, nextDish = 2;
  let canopy, voice, lastSpeaker = null, nextWord = 0;
  function spatial() {
    const gain = ctx.createGain(), pan = ctx.createStereoPanner?.();
    gain.gain.value = 0;
    if (pan) gain.connect(pan).connect(master);
    else gain.connect(master);
    return {input: gain, pan};
  }
  function loop(type, freq, q, output = master) {
    const s = ctx.createBufferSource();
    s.buffer = sounds.noise();
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = 0;
    s.connect(f).connect(g).connect(output);
    s.start();
    return {f, g};
  }
  function build() {
    ctx = sounds.unlock();
    if (!ctx || master) return;
    master = ctx.createGain();
    master.gain.value = enabled ? 1 : 0;
    master.connect(ctx.destination);
    wind = loop('bandpass', 380, 0.6);
    canopy = spatial();
    voice = spatial();
    leaves = loop('bandpass', 1650, .55, canopy.input);
    shore = loop('bandpass', 520, .88);
    rain = loop('highpass', 1400, 0.4);
    const pan = ctx.createStereoPanner?.();
    pan?.connect(master);
    kitchen = {...loop('bandpass', 2400, .65, pan ?? master), pan};
    // cicadas: a bright buzz pulsing many times a second, swelling and fading in long waves
    const o = ctx.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = 4400;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 3;
    const am = ctx.createGain();
    am.gain.value = 0;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 48;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.5;
    lfo.connect(lfoGain).connect(am.gain);
    const g = ctx.createGain();
    g.gain.value = 0;
    o.connect(bp).connect(am).connect(g).connect(canopy.input);
    o.start(); lfo.start();
    cicada = {g, am};
  }

  // ---- little events
  function blip(f0, f1, dur, vol, type = 'sine', at = 0, pan = 0) {
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (p) { p.pan.value = pan; o.connect(g).connect(p).connect(master); } else o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  const sparrow = () => { const pan = rnd() * 1.6 - 0.8, n = 2 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) blip(3800 + rnd() * 1200, 2600 + rnd() * 800, 0.06, 0.03, 'sine', i * (0.09 + rnd() * 0.05), pan); };
  const songbird = () => { const pan = rnd() * 1.6 - 0.8, base = 2200 + rnd() * 1500; for (let i = 0; i < 5; i++) blip(base * (1 + (i % 2) * 0.25), base * (1.3 - (i % 3) * 0.15), 0.11, 0.025, 'sine', i * 0.13, pan); };
  const magpie = () => { const pan = rnd() * 1.6 - 0.8; for (let i = 0; i < 5; i++) blip(1400, 1100, 0.07, 0.03, 'square', i * 0.1, pan); };
  const crow = () => { const pan = rnd() * 1.6 - 0.8; for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) blip(620, 420, 0.28, 0.035, 'sawtooth', i * 0.45, pan); };
  const cricket = () => { const pan = rnd() * 1.6 - 0.8, f = 4200 + rnd() * 600; for (let i = 0; i < 3; i++) blip(f, f, 0.035, 0.018, 'sine', i * 0.06, pan); };
  const frog = (vol) => { const pan = rnd() * 1.6 - 0.8, f = 160 + rnd() * 90; blip(f, f * 0.8, 0.12, vol, 'square', 0, pan); blip(f * 1.1, f * 0.85, 0.14, vol, 'square', 0.17, pan); };
  const rooster = () => { const pan = rnd() * 1.2 - 0.6; blip(520, 700, 0.18, 0.03, 'sawtooth', 0, pan); blip(700, 760, 0.25, 0.035, 'sawtooth', 0.2, pan); blip(760, 480, 0.55, 0.03, 'sawtooth', 0.47, pan); };
  const dog = () => { const pan = rnd() * 1.6 - 0.8; for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) blip(420, 260, 0.12, 0.02, 'sawtooth', i * 0.32, pan); };

  function set(gain, v) { gain.gain.setTargetAtTime(v, ctx.currentTime, 0.4); }

  // One breath of indistinct speech. Two moving vowel bands, with a different
  // pitch and cadence for each neighbour. Keep the gaps between phrases.
  function murmur(second) {
    const source = ctx.createOscillator(), envelope = ctx.createGain();
    source.type = 'sawtooth';
    const breath = ctx.createBufferSource(), air = ctx.createGain();
    breath.buffer = sounds.noise();
    breath.loop = true;
    breath.connect(air);
    air.gain.value = .88;
    const low = ctx.createBiquadFilter(), high = ctx.createBiquadFilter();
    for (const f of [low, high]) {
      f.type = 'bandpass'; f.Q.value = 2.8;
      air.connect(f);
      source.connect(f).connect(envelope);
    }
    const distance = ctx.createBiquadFilter();
    distance.type = 'lowpass';
    distance.frequency.value = 930;
    envelope.connect(distance).connect(voice.input);
    const start = ctx.currentTime, count = 3 + Math.floor(rnd()*4);
    let at = start;
    const base = (second ? 132 : 101) * (.93 + rnd()*.14);
    source.frequency.value = base;
    low.frequency.value = 510;
    high.frequency.value = 1250;
    for (let i=0; i<count; i++) {
      const length = (i === count-1 ? .21 : .08) + rnd()*.135;
      const pitch = base * (1.04 + .14*Math.sin(i*2.35) + rnd()*.14 - .17*i/count);
      source.frequency.setTargetAtTime(pitch, at, .024);
      source.frequency.setTargetAtTime(pitch * (i===count-1 ? .79 : .95), at+length*.48, .045);
      low.frequency.setTargetAtTime(340+rnd()*340, at, .03);
      high.frequency.setTargetAtTime(950+rnd()*670, at, .04);
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(.024+rnd()*.038, at+.036);
      envelope.gain.linearRampToValueAtTime(0, at+length);
      at += length + (i===1 ? rnd()*.14 : rnd()*.015);
    }
    breath.start(start,rnd()*.7); breath.stop(at);
    source.start(start); source.stop(at);
  }

  function relative(x,z,p=getState().listener) {
    if(!p)return null;
    const dx=x-p.position.x,dz=z-p.position.z,d=Math.hypot(dx,dz);
    const pan=(dx*Math.cos(p.rotation.y)-dz*Math.sin(p.rotation.y))/Math.max(1,d);
    return {d,pan:pan*.88};
  }
  function updateButton() {
    if (!button) return;
    button.textContent = enabled ? '🔊 声音 Sound on' : '🔇 声音 Sound off';
    button.setAttribute('aria-pressed', String(enabled));
  }
  button?.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch { /* ignore */ }
    build();
    if (master) master.gain.setTargetAtTime(enabled ? 1 : 0, ctx.currentTime, 0.2);
    updateButton();
  });
  updateButton();
  const resume = () => { if (enabled && ctx?.state !== 'running') build(); };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, resume, {passive:true});
  document.addEventListener('visibilitychange', () => {
    if (master) master.gain.setTargetAtTime(enabled && !document.hidden ? 1 : 0, ctx.currentTime, .15);
  });

  return {
    // Two answering phrases, spaced well apart. A soft attack and a decaying
    // second partial give each note the round edge of a felted piano.
    letter() {
      if (!master || !enabled || ctx.currentTime < nextPhrase) return;
      nextPhrase = ctx.currentTime + 80;
      const notes = phrase++ % 2 ? [69, 67, 64, 62, 60] : [60, 64, 67, 69, 64];
      for (const [i, midi] of notes.entries()) {
        const at = ctx.currentTime + [0, .62, 1.54, 2.93, 3.82][i];
        for (const ratio of [1, 2.003, .5]) {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.frequency.value = 440 * 2 ** ((midi-69)/12) * ratio;
          g.gain.setValueAtTime(.0001, at);
          g.gain.exponentialRampToValueAtTime(ratio === 1 ? .033 : .007, at+.035);
          g.gain.exponentialRampToValueAtTime(.0001, at+(ratio > 1 ? 1.6 : 4.4));
          o.connect(g).connect(master);
          o.start(at); o.stop(at+4.5);
        }
      }
    },
    step(speed, weather) {
      if (!master || !enabled) return;
      const t = ctx.currentTime, src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      const wet = weather === 'rain' || weather === 'storm', snow = weather === 'snow';
      src.buffer = sounds.noise();
      filter.type = 'bandpass';
      filter.frequency.value = (wet ? 1700 : snow ? 930 : 520) * (0.85 + rnd() * 0.3);
      filter.Q.value = 0.7;
      const duration = snow ? 0.21 : 0.13;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(speed > 3 ? 0.085 : 0.055, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      src.connect(filter).connect(gain).connect(master);
      src.start(t, rnd() * 0.7, duration);
      blip(128 + rnd() * 18, 62, 0.105, snow ? 0.012 : 0.027);
    },
    bell(x,z) {
      if(!master || !enabled)return;
      const ear=relative(x,z);
      if(!ear || ear.d>18)return;
      const volume=.075/(1+ear.d*.16);
      for(const delay of [0,.155]){
        blip(1450,1448,1.38,volume,'sine',delay,ear.pan);
        blip(1461,1457,.85,volume*.44,'sine',delay,ear.pan);
        blip(3320,3318,.48,volume*.26,'sine',delay,ear.pan);
      }
    },
    sweep(x,z) {
      if(!master || !enabled)return;
      const ear=relative(x,z);
      if(!ear || ear.d>12)return;
      const t=ctx.currentTime, src=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
      src.buffer=sounds.noise();
      filter.type='bandpass'; filter.Q.value=.66;
      filter.frequency.setValueAtTime(780,t);
      filter.frequency.exponentialRampToValueAtTime(2800,t+.42);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.105*(1-ear.d/12),t+.18);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.62);
      const pan=ctx.createStereoPanner?.();
      if(pan){pan.pan.value=ear.pan;pan.connect(master);}
      src.connect(filter).connect(gain).connect(pan??master);
      src.start(t,Math.random()*.28,.64);
    },
    eveningSound(kind) {
      if(!master || !enabled)return;
      const ear=kind==='rooftop'?{d:10,pan:-.54}:relative(-56,97.8);
      if(!ear || ear.d>12)return;
      if(kind==='buzz'){
        blip(476,535,.52,.006,'sine',0,-.7);
        blip(535,454,.52,.004,'sine',.44,.5);
        return;
      }
      // A muffled, invented little programme tune behind the window.
      const volume=.018/(1+ear.d*.3);
      for(const [i,hz] of [330,392,440,294,330].entries()){
        blip(hz,hz*.996,.31,volume,'triangle',[0,.31,.52,1.07,1.42][i],ear.pan);
      }
    },
    fieldCall(){
      if(!master || !enabled)return;
      for(const [t,hz,pan] of [[0,2700,-.55],[.13,3300,-.43],[.38,3100,-.32],[1.3,2360,.28],[1.45,2800,.36]])
        blip(hz,hz*.71,.11,.015,'sine',t,pan);
    },
    basinDrop(x,z){
      if(!master || !enabled)return;
      const ear=relative(x,z);
      if(!ear || ear.d>9)return;
      const f=815+65*rnd(),v=.084/(1+ear.d*.6);
      blip(f*.56,f,.075,v,'sine',0,ear.pan);
      blip(f,f*.985,.42,v*.38,'sine',.018,ear.pan);
      blip(f*2.35,f*2.33,.18,v*.09,'sine',.015,ear.pan);
    },
    drip(x,z) {
      if(!master || !enabled)return;
      const ear=relative(x,z);
      if(!ear || ear.d>13)return;
      const f=560+rnd()*350;
      blip(f,f*1.72,.078,.055/(1+ear.d*.5),'sine',0,ear.pan);
    },
    purr() {
      if(!master || !enabled)return;
      const src=ctx.createBufferSource(), band=ctx.createBiquadFilter(), g=ctx.createGain();
      src.buffer=sounds.noise();src.loop=true;
      band.type='lowpass';band.frequency.value=240;
      src.connect(band).connect(g).connect(master);
      const t=ctx.currentTime;
      for(let i=0;i<64;i++){
        const pulse=t+i*.042;
        const volume=.19*Math.sin(Math.PI*i/64)*(.7+.3*Math.cos(i*.21));
        g.gain.setValueAtTime(.001,pulse);
        g.gain.linearRampToValueAtTime(volume,pulse+.009);
        g.gain.linearRampToValueAtTime(.001,pulse+.04);
      }
      src.start(t);src.stop(t+2.7);
      return ()=>{
        const now=ctx.currentTime;
        g.gain.cancelScheduledValues(now);g.gain.setTargetAtTime(0,now,.018);
      };
    },
    breeze() {
      if (!master || !enabled) return;
      const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), g=ctx.createGain();
      const t=ctx.currentTime;
      src.buffer=sounds.noise();
      filter.type='bandpass';
      filter.frequency.setValueAtTime(950,t);
      filter.frequency.exponentialRampToValueAtTime(350,t+.7);
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(.085,t+.13);
      g.gain.exponentialRampToValueAtTime(.0001,t+.75);
      src.connect(filter).connect(g).connect(master);
      src.start(t);src.stop(t+.76);
    },
    knock() {
      if (!master || !enabled) return;
      for (const at of [.21, .54]) {
        blip(163, 89, .21, .105, 'triangle', at);
        blip(820, 730, .28, .031, 'sine', at);
        blip(1440, 1410, .14, .014, 'sine', at+.084);
      }
    },
    bowls() {
      if (!master || !enabled) return;
      for (const at of [0, .16, .83]) {
        const f = at === .83 ? 910 : 1040;
        blip(f, f, .37, .028, 'sine', at);
        blip(f*2.72, f*2.72, .15, .012, 'sine', at);
        blip(210, 120, .075, .022, 'triangle', at);
      }
    },
    thunder() {
      if (!master || !enabled) return;
      const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      const t = ctx.currentTime;
      src.buffer = sounds.noise(); src.loop = true;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, t);
      filter.frequency.exponentialRampToValueAtTime(65, t + 3);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(.54, t+.09);
      gain.gain.linearRampToValueAtTime(.19, t+.45);
      gain.gain.linearRampToValueAtTime(.37, t+.8);
      gain.gain.exponentialRampToValueAtTime(.0001, t+4);
      src.connect(filter).connect(gain).connect(master);
      src.start(t); src.stop(t+4);
    },
    schoolBell() {
      if (!master || !enabled) return;
      for (const at of [0, 0.52]) {
        for (const [hz, vol] of [[640, 0.029], [646, 0.014], [1510, 0.009], [2480, 0.004]]) {
          blip(hz, hz, 2.8, vol, 'sine', at, -0.18);
        }
      }
    },
    get enabled() { return enabled; },
    update(dt) {
      if (!master || !enabled) return;
      const st = getState();
      const {month, el, weather, wind: w, rain: r, nearWater, outdoors} = st;
      // A pan on the stove and short clusters of knife taps behind the gate.
      // The sound stays in the courtyard as the listener turns.
      const listener = st.listener;
      const dx = listener ? -35.82 - listener.position.x : 99;
      const dz = listener ? 110.5 - listener.position.z : 99;
      const distance = Math.hypot(dx, dz);
      const supper = st.supper;
      // The kitchen curtain opens onto the courtyard. Outside, localise
      // the sound at the doorway and soften it behind the side walls.
      const door = relative(-33.84,108.275,listener);
      const inside = listener && listener.position.x < -33.84 && distance < 3.4;
      const opening = inside ? 1 : Math.max(0, 1 - (door?.d ?? 99)/8);
      const level = supper * Math.max(0, 1 - distance/22) ** 2 * (.45 + .55*opening);
      kitchen.f.frequency.setTargetAtTime(1050 + 1350*opening, ctx.currentTime, .3);
      if (level > 0) {
        const yaw = listener.rotation.y;
        const pan = .82 * (dx*Math.cos(yaw) - dz*Math.sin(yaw)) / Math.max(1, distance);
        const direction = inside ? pan : door.pan;
        kitchen.pan?.pan.setTargetAtTime(direction, ctx.currentTime, .12);
        if ((nextDish -= dt) <= 0) {
          for (const at of [0,.14+rnd()*.12]) {
            blip(930,915,.32,.022*level,'sine',at,direction);
            blip(2430,2400,.12,.009*level,'sine',at,direction);
          }
          nextDish = 12 + rnd()*15;
        }
        if ((nextChop -= dt) <= 0) {
          const at = rnd() * .012;
          blip(430 + rnd()*70, 145, .078, level*.09, 'triangle', at, direction);
          blip(1220, 820, .045, level*.023, 'sine', at, direction);
          if (--chops <= 0) { nextChop = 4 + rnd()*7; chops = 3 + Math.floor(rnd()*4); }
          else nextChop = .20 + rnd()*.09;
        }
      }
      set(kitchen.g, level * (.037 + .009*Math.sin(ctx.currentTime*2.1)));
      const day = el > 2, night = el < -6;
      const summer = month >= 6 && month <= 8, warm = month >= 4 && month <= 9, winter = month === 12 || month <= 2;
      const wet = weather === 'rain' || weather === 'storm';
      set(wind.g, (0.015 + w * 0.09) * (outdoors ? 1 : 0.4));
      wind.f.frequency.setTargetAtTime(300 + w * 400, ctx.currentTime, 0.5);
      set(rain.g, r * (st.underEaves ? .061 : .12));
      // A slow swell for the bank, faster irregular gusts in the leaves.
      const time = ctx.currentTime;
      // Sum the crowns so walking between two trees never flips the stereo image.
      let weight = 0, side = 0;
      if (listener && month >= 4 && month <= 11) for (const tree of st.crowns) {
        const {d,pan} = relative(tree.x,tree.z,listener);
        const strength = Math.max(0,1-d/23) ** 2;
        weight += strength;
        side += pan*strength;
      }
      const shade = Math.min(1,weight);
      canopy.pan?.pan.setTargetAtTime(side / Math.max(1,weight), time, .24);
      set(canopy.input, listener ? (st.underEaves ? .4 : 1) : 0);
      const speaker = !wet && listener && st.speaker;
      const chat = speaker && relative(speaker.pos.x,speaker.pos.z,listener);
      const volume = chat ? Math.max(0,1-chat.d/19) ** 1.5 : 0;
      voice.input.gain.setTargetAtTime(volume, time, .095);
      voice.pan?.pan.setTargetAtTime(chat ? chat.pan : 0, time, .1);
      if (speaker !== lastSpeaker) {
        lastSpeaker = speaker;
        nextWord = Math.max(nextWord, time + .25 + rnd()*.5);
      }
      if (volume > .02 && time >= nextWord) {
        murmur(speaker.chat === 1);
        // Leave quiet stretches between exchanges.
        nextWord = time + (speaker.chat === 1 ? 8 + rnd()*8 : 3.8 + rnd()*.7);
      }
      const bank = listener ? Math.max(0, 1 - nearWater/38) : 0;
      const swell = (.5 + .5*Math.sin(time*1.65 + .65*Math.sin(time*.78))) ** 2;
      set(shore.g, winter ? 0 : bank*(.028 + .075*swell));
      shore.f.frequency.setTargetAtTime(460 + 690*swell, time, .18);
      const flutter = .7 + .19*Math.sin(time*2.3) + .11*Math.cos(time*4.91);
      set(leaves.g, listener ? (.014 + .045*w + shade*(.025 + .055*w))*flutter*(winter ? .17 : 1)*(1-.6*r) : 0);
      // cicadas: summer, hot hours, not in the rain
      const cic = summer && el > 20 && !wet ? (.008 + .015*shade) * (.6 + .4*Math.sin(time*.15)) * (st.hour < 12 ? .55 : 1) : 0;
      set(cicada.g, cic);
      cicada.am.gain.setTargetAtTime(cic ? 0.5 : 0, ctx.currentTime, 0.3);
      // events
      for (const k of Object.keys(timers)) timers[k] -= dt;
      if (timers.bird <= 0) {
        timers.bird = 1.5 + rnd() * (wet ? 12 : 4);
        if (day && !wet && !winter) (rnd() < 0.5 ? sparrow : rnd() < 0.6 ? songbird : magpie)();
        else if (day && winter && rnd() < 0.4) (rnd() < 0.5 ? sparrow : magpie)();
      }
      if (timers.crow <= 0) { timers.crow = 6 + rnd() * 10; if (winter && day) crow(); }
      if (timers.cricket <= 0) { timers.cricket = 0.25 + rnd() * 0.7; if (!day && month >= (st.fanning ? 6 : 7) && month <= 10 && !wet) cricket(); }
      if (timers.frog <= 0) {
        timers.frog = 0.4 + rnd() * 1.6;
        if ((night || el < 2) && warm && nearWater < 120) frog(0.03 * Math.max(0.15, 1 - nearWater / 120));
        else if (!wet && warm && nearWater<55 && st.afterRain>.15) {
          frog(.023*st.afterRain*(1-nearWater/60));
          timers.frog=1.2+rnd()*2.3;
        }
        else if (wet && warm && nearWater < 60 && rnd() < 0.4) frog(0.02);
      }
      if (timers.rooster <= 0) { timers.rooster = 25 + rnd() * 40; if (el > -8 && el < 10 && st.hour < 10) rooster(); }
      if (timers.dog <= 0) { timers.dog = 30 + rnd() * 60; if (rnd() < 0.6) dog(); }
    },
  };
}
