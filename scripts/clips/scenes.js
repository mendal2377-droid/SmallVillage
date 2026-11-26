// Scenes for the clip capture (injected into the page by capture.mjs): childhood memories staged with the village's
// own activities and a few film-only props. Each scene: setup(s, seg), tick(s, seg, t, dt) after the village steps
// and before the frame, done(s). s is window.__sv2.
(function () {
  const S = {};
  const ground = (s) => s.village.data.nav.ground;
  const lerpPath = (P, t) => {  // [[t, x, z], ...] -> {x, z, dx, dz}
    let j = 0;
    while (j < P.length - 2 && t > P[j + 1][0]) j++;
    const [ta, xa, za] = P[j], [tb, xb, zb] = P[Math.min(j + 1, P.length - 1)];
    const w = tb > ta ? Math.min(1, Math.max(0, (t - ta) / (tb - ta))) : 0;
    return {x: xa + (xb - xa) * w, z: za + (zb - za) * w, dx: xb - xa, dz: zb - za};
  };
  const placeKid = (s, x, z, yaw) => {
    const g = ground(s), h = s.walk.standAt(x, z, g) ?? g;
    s.walk.place(x, h + s.walk.eyeHeight, z, yaw);
  };
  let props = [];
  const add = (o, s) => { s.scene.add(o); props.push(o); return o; };
  const clearProps = (s) => { for (const o of props) s.scene.remove(o); props = []; };
  const mat = (s, c) => new s.THREE.MeshLambertMaterial({color: c});

  // ---- 放风筝: the boy flies a kite on open ground
  S.kite = {
    setup(s, seg) {
      s.startWalking(seg.at[0], seg.at[1], seg.at[2] ?? 0);
      s.setFirstPerson(false);
      const a = s.acts(), k = a.byId('kite');
      a.start(k);
      a.press(); a.release();
    },
    tick() {},
    done(s) { s.acts().stop(); },
  };

  // ---- 烤红薯: roasting sweet potatoes in a little fire in the field
  S.roast = {
    setup(s, seg) {
      s.startWalking(seg.at[0], seg.at[1], seg.at[2] ?? 0);
      s.setFirstPerson(false);
      const a = s.acts();
      a.start(a.byId('roast'));
    },
    tick() {},
    done(s) { s.acts().stop(); },
  };

  // ---- 坑塘边钓鱼: fishing at the pond, a bite, the strike and a fish leaping
  S.fishing = {
    setup(s, seg) {
      s.startWalking(seg.at[0], seg.at[1], seg.at[2] ?? 0);
      s.setFirstPerson(false);
      this.f = s.fishing();
      this.f.start();
      this.stage = 0;
    },
    tick(s, seg, t) {
      const f = this.f;
      if (this.stage === 0 && t > 0.18) { f.forceBite(); this.stage = 1; }
      if (this.stage === 1 && t > 0.24) { f.press(); this.stage = 2; }
      if (this.stage === 2 && t > 0.3) { f.release(); this.stage = 3; }
      if (this.stage === 3 && t > 0.5) { f.forceJump(); this.stage = 4; }
    },
    done(s) { s.fishing().stop(); },
  };

  // ---- 追野兔: a hare dashing across the field, the boy and the dog after it
  function hare(s) {
    const T = s.THREE, g = new T.Group(), fur = mat(s, 0x9a7a58), light = mat(s, 0xd8c8b0), white = mat(s, 0xf4f0e8);
    const part = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
    const sph = new T.SphereGeometry(1, 10, 8);
    part(sph, fur, 0, 0.18, 0, 0.13, 0.12, 0.22);          // body
    part(sph, light, 0, 0.13, -0.02, 0.1, 0.07, 0.17);     // belly
    part(sph, fur, 0, 0.3, -0.2, 0.08, 0.08, 0.1);         // head
    for (const x of [-0.035, 0.035]) { const e = part(sph, fur, x, 0.44, -0.17, 0.02, 0.1, 0.035); e.rotation.x = 0.3; }  // ears
    part(sph, white, 0, 0.22, 0.22, 0.05, 0.05, 0.05);     // tail
    part(sph, mat(s, 0x1a1410), 0.05, 0.32, -0.27, 0.012, 0.012, 0.012);
    part(sph, mat(s, 0x1a1410), -0.05, 0.32, -0.27, 0.012, 0.012, 0.012);
    for (const [x, z] of [[-0.07, 0.1], [0.07, 0.1]]) part(sph, fur, x, 0.07, z, 0.05, 0.06, 0.12);  // hind legs
    return g;
  }
  S.rabbit = {
    setup(s, seg) {
      const p = lerpPath(seg.path, 0);
      s.startWalking(p.x, p.z, 0);
      s.setFirstPerson(false);
      this.h = add(hare(s), s);
    },
    tick(s, seg, t) {
      const kid = lerpPath(seg.path, t), lead = lerpPath(seg.path, Math.min(1, t + seg.lead));
      placeKid(s, kid.x, kid.z, Math.atan2(-kid.dx, -kid.dz));
      const ph = t * seg.hops * Math.PI;  // bounding hops
      const zig = Math.sin(t * 9) * 0.9;
      const nx = -lead.dz / Math.hypot(lead.dx, lead.dz), nz = lead.dx / Math.hypot(lead.dx, lead.dz);
      this.h.position.set(lead.x + nx * zig, ground(s) + Math.abs(Math.sin(ph)) * 0.35, lead.z + nz * zig);
      this.h.rotation.y = Math.atan2(-lead.dx, -lead.dz);
      this.h.rotation.x = Math.cos(ph) * 0.3 * Math.sign(Math.sin(ph));
    },
    done(s) { clearProps(s); },
  };

  // ---- 大树下睡午觉: a nap in the shade of a big tree on a summer afternoon, the dog dozing too
  S.nap = {
    setup(s, seg) {
      const T = s.THREE, [x, z] = seg.at;
      s.startWalking(x + 3, z + 3, 0);
      s.setFirstPerson(false);
      const name = Object.keys(s.village.data.assets['broadleaf 2 {state}']?.lods || {}).length ? null : null;
      const geo = s.village.geometryByName('KIT broadleaf 2 leafy L0') || s.village.geometryByName('KIT broadleaf 0 leafy L0');
      if (geo) {
        const tree = new T.Mesh(geo, s.village.kitMatSway);
        tree.position.set(x, ground(s), z);
        tree.scale.setScalar(1.7);
        tree.castShadow = tree.receiveShadow = true;
        add(tree, s);
      }
      this.spot = [x + 1.6, z + 1.2];
    },
    tick(s, seg, t) {
      const L = s.life(), c = L.child, [x, z] = this.spot;
      placeKid(s, x, z, 0);
      // lying on his back in the grass, hands behind his head, one knee up, breathing slowly
      c.root.position.set(x, ground(s) + 0.13, z);
      c.root.rotation.set(Math.PI / 2, seg.yaw ?? 0.6, 0, 'YXZ');
      const P = c.parts;
      P['arm L'].rotation.x = P['arm R'].rotation.x = 2.8;
      P['arm L'].rotation.z = -0.5; P['arm R'].rotation.z = 0.5;
      P['forearm L'] && (P['forearm L'].rotation.x = 1.6);
      P['forearm R'] && (P['forearm R'].rotation.x = 1.6);
      P['leg R'].rotation.x = 0.8; P['knee R'].rotation.x = -1.4;
      P.torso.scale.y = 1 + Math.sin(t * 20) * 0.01;
      const d = L.dogRig;
      if (d) { d.root.position.set(x + 0.9, ground(s), z + 0.5); d.root.rotation.y = -1.2; s.rigs.POSE.quad(d, t * 6, 0, 0, {sit: 1, wag: 0.05}); }
    },
    done(s) { clearProps(s); s.life().child.root.rotation.set(0, 0, 0); },
  };

  // ---- 骑车比赛: two kids racing their bicycles down the poplar avenue
  S.race = {
    setup(s, seg) {
      const T = s.THREE, R = s.rigs, vt = s.villagerTemplates();
      if (s.walk.enabled) s.walk.exit();
      const geo = s.village.geometryByName('KIT bicycle L0');
      this.riders = ['teen', 'kid boy'].map((id, k) => {
        const split = R.splitWheels(geo, R.WHEELS.bicycle);
        const g = new T.Group();
        const body = new T.Mesh(split.body, s.village.kitMatDry); body.castShadow = true; g.add(body);
        const wheels = split.wheels.map((w) => { const m = new T.Mesh(w.geo, s.village.kitMatDry); m.position.copy(w.at); g.add(m); return {m, r: w.r}; });
        const rig = R.bakeRig(R.makeRig(vt[id]));
        rig.root.position.set(0, 1.0 - (rig.rest.hips?.p.y ?? 0.9), 0.2);
        g.add(rig.root);
        add(g, s);
        return {g, wheels, rig, lane: k ? -0.9 : 0.9, d: 0};
      });
    },
    tick(s, seg, t) {
      for (const [k, r] of this.riders.entries()) {
        // neck and neck, the lead changing hands
        const lead = Math.sin(t * 5 + k * Math.PI) * 1.2;
        const zz = seg.z0 + (seg.z1 - seg.z0) * t - lead;
        const x = -4 + (zz - 309) / 500 * 12 + r.lane;
        r.d = (seg.z0 - zz);
        r.g.position.set(x, ground(s) + 0.03, zz);
        r.g.rotation.y = 0;
        r.g.rotation.z = Math.sin(t * 40 + k) * 0.04;  // rocking with the effort
        for (const w of r.wheels) w.m.rotation.x = -r.d / w.r;
        const P = r.rig.parts, a = r.d * 2.2;
        s.rigs.POSE.biped(r.rig, t, 0, 0);
        P['leg L'].rotation.x = 1.0 + Math.sin(a) * 0.5; P['leg R'].rotation.x = 1.0 - Math.sin(a) * 0.5;
        P['knee L'].rotation.x = -1.1 - Math.cos(a) * 0.45; P['knee R'].rotation.x = -1.1 + Math.cos(a) * 0.45;
        P['arm L'].rotation.x = P['arm R'].rotation.x = 1.1;
        P.torso.rotation.x = 0.45;  // bent low over the handlebars
      }
    },
    done(s) { clearProps(s); },
  };

  // ---- 二楼看日落: the boy on the flat roof of the west wing, at upstairs height, watching the sun go down
  S.sunset = {
    setup(s, seg) {
      s.startWalking(-31, 111, 0);
      s.setFirstPerson(false);
    },
    tick(s, seg, t) {
      const [x, z, floor, yaw] = seg.at;
      s.walk.place(x, floor + s.walk.eyeHeight, z, yaw);
      const c = s.life().child;
      c.root.position.set(x, floor, z);
      c.root.rotation.set(0, yaw, 0);
      s.rigs.POSE.biped(c, t * 6, 0, 0);
      c.parts['arm L'].rotation.x = c.parts['arm R'].rotation.x = 0.25;
      c.parts.head.rotation.x = -0.12;  // chin up to the sky
    },
    done() {},
  };

  window.__scenes = S;
})();
