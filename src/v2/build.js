// The village builds itself, once, the first time you come into it: from the old home outwards, every house,
// wall, tree, pole and road rises out of the ground as a wave passes, near ones first and quickly, then the wave
// rolls out across the village and the fields. The work is in the toon shader (uBuild); at the end the uniform is
// switched off, so the finished village is exactly the one that was loaded. Shadows wait until it is built.
import * as THREE from 'three';
import {toonUniforms} from './toon.js';

export function createBuild({sun}) {
  const U = toonUniforms.uBuild.value;
  let t = -1, T = 7, played = false, shadow = 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    get playing() { return t >= 0; },
    get played() { return played; },
    /** start the wave at (x, z); `seconds` for it to reach the edge of the village */
    play(x, z, seconds = 7) {
      if (played || reduce) { played = true; return; }
      played = true;
      T = seconds;
      t = 0;
      U.set(x, z, 0, 46);
      shadow = sun.shadow.intensity ?? 1;
      sun.shadow.intensity = 0;
    },
    update(dt) {
      if (t < 0) return;
      t += dt;
      const k = Math.min(1, t / T);
      U.z = 25 + 1700 * Math.pow(k, 1.9);
      // the shadows come in as the near houses stand
      sun.shadow.intensity = shadow * THREE.MathUtils.smoothstep(t, 1.2, 3.2);
      if (k >= 1) { t = -1; U.z = 1e6; sun.shadow.intensity = shadow; }
    },
    skip() { if (t >= 0) { t = T; this.update(0); } },
  };
}
