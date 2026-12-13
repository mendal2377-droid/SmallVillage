// BaoDan, the boy you play (blender/rebuild/character/build_baodan.py -> public/models/v2/baodan.glb), worn by
// the old part rig. Every system that poses the child (walking, fishing, the kite, sitting, swimming, lying on a
// lounger...) still poses that rig, which stays as an invisible puppet; each frame, before drawing, its parts'
// rotations are copied onto BaoDan's skeleton (hips, spine, head, upper arms, thighs, shins; the rest keep a
// relaxed reference pose), and his face lives on its own: he blinks now and then, smiles, grins when he runs.
// When he is simply walking about ("free"), his own animations play instead: idle, walk and run blended by speed,
// and a jump on request; going in and out of an activity crossfades between the two in a quarter of a second.
import {shadeCharacter} from './toon.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const MAP = [  // puppet part -> BaoDan bone, parents first
  ['hips', 'hips'], ['torso', 'spine'], ['head', 'head'],
  ['arm L', 'upper_arm.L'], ['arm R', 'upper_arm.R'],
  ['leg L', 'thigh.L'], ['knee L', 'shin.L'], ['leg R', 'thigh.R'], ['knee R', 'shin.R'],
];

export async function loadBaoDan(version = '') {
  return new GLTFLoader().loadAsync('/models/v2/baodan.glb' + (version ? `?v=${version}` : ''));
}

/**
 * Put BaoDan on a part rig (`rig` from makeRig/bakeRig: {root, parts, rest}).
 * material(m): optional, returns the material to use instead of the glTF one (the village's toon shading).
 */
export function wearBaoDan(rig, gltf, {material = null, height = null} = {}) {
  const model = gltf.scene;
  let mesh = null;
  const bones = {};
  const clean = (n) => n.replace(/[\s.[\]:/]/g, '');
  model.traverse((o) => {
    if (o.isSkinnedMesh) mesh = o;
    if (o.isBone) bones[clean(o.name)] = o;
    if (o.isMesh) { shadeCharacter(o.material); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
  });
  const bone = (n) => bones[clean(n)];
  if (material) mesh.material = material(mesh.material);

  // ---- size and place him on the rig: the same height, turned to face the way the rig faces (-Z)
  rig.root.updateMatrixWorld(true);
  const rigBox = new THREE.Box3();
  rig.root.traverse((o) => { if (o.isMesh) rigBox.expandByObject(o); });
  const rigH = height ?? rigBox.getSize(new THREE.Vector3()).y;
  model.updateMatrixWorld(true);
  const bodyH = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).y;
  const holder = new THREE.Group();
  holder.name = 'BaoDan';
  holder.rotation.y = Math.PI;
  holder.scale.setScalar(rigH / bodyH);
  holder.add(model);
  rig.root.add(holder);
  // the puppet's own meshes are not drawn any more (its bones still move, and hold the props)
  rig.root.traverse((o) => { if (o.isMesh && !holder.getObjectById(o.id)) o.visible = false; });

  // ---- the reference pose: his bind pose with the arms let down to the sides and the elbows a little bent
  const refLocal = new Map();
  const mq = new THREE.Quaternion(), pq = new THREE.Quaternion(), q = new THREE.Quaternion(), tmp = new THREE.Quaternion();
  const modelQ = (o) => {  // an object's orientation in the model's space
    o.updateWorldMatrix(true, false);
    model.getWorldQuaternion(mq);
    return o.getWorldQuaternion(new THREE.Quaternion()).premultiply(mq.invert());
  };
  const turnInModel = (b, axis, angle) => {
    const target = modelQ(b).premultiply(q.setFromAxisAngle(axis, angle));
    b.quaternion.copy(modelQ(b.parent).invert().multiply(target));
  };
  // model space: glTF y up, he faces +Z, his left arm points +X
  turnInModel(bone('upper_arm.L'), new THREE.Vector3(0, 0, 1), -1.36);
  turnInModel(bone('upper_arm.R'), new THREE.Vector3(0, 0, 1), 1.36);
  turnInModel(bone('forearm.L'), new THREE.Vector3(1, 0, 0), -0.2);
  turnInModel(bone('forearm.R'), new THREE.Vector3(1, 0, 0), -0.2);
  for (const b of Object.values(bones)) refLocal.set(b, b.quaternion.clone());
  const refModel = new Map(MAP.map(([, n]) => [n, modelQ(bone(n))]));
  const hipsRef = bone('hips').position.clone();

  // ---- the puppet at rest, relative to its root
  const rootQ = new THREE.Quaternion(), saved = {};
  for (const [p] of MAP) saved[p] = [rig.parts[p].position.clone(), rig.parts[p].quaternion.clone()];
  for (const [k, part] of Object.entries(rig.parts)) { part.position.copy(rig.rest[k].p); part.rotation.copy(rig.rest[k].r); }
  rig.root.updateMatrixWorld(true);
  rig.root.getWorldQuaternion(rootQ);
  const partRest = new Map(MAP.map(([p]) => [p, rig.parts[p].getWorldQuaternion(new THREE.Quaternion()).premultiply(rootQ.clone().invert())]));
  const hipsRestPos = rig.parts.hips.position.clone();
  for (const [p] of MAP) { rig.parts[p].position.copy(saved[p][0]); rig.parts[p].quaternion.copy(saved[p][1]); }
  const H = holder.quaternion.clone(), Hinv = H.clone().invert(), scale = holder.scale.x;

  // ---- his own clips (the face tracks are left out: the face is driven below)
  const mixer = new THREE.AnimationMixer(model);
  const clipOf = (n) => {
    const c = gltf.animations.find((x) => x.name === n);
    if (!c) return null;
    const k = c.clone();
    k.tracks = k.tracks.filter((t) => !t.name.endsWith('.morphTargetInfluences'));
    return k;
  };
  const act = {};
  for (const n of ['Idle', 'Walk', 'Run', 'Jump']) {
    const c = clipOf(n);
    if (!c) continue;
    act[n] = mixer.clipAction(c);
    if (n === 'Jump') { act[n].setLoop(THREE.LoopOnce, 1); act[n].clampWhenFinished = true; } else act[n].play();
    act[n].setEffectiveWeight(0);
  }
  const jumpLen = act.Jump?.getClip().duration ?? 1;
  let jumpT = -1, mode = null, blendK = 1;
  const snap = new Map();
  const allBones = Object.values(bones);
  for (const b of allBones) snap.set(b, {q: new THREE.Quaternion(), p: new THREE.Vector3()});
  const sm = (x) => x * x * (3 - 2 * x);

  // The mixer can skip writing unchanged tracks. Restore its clean output
  // before the next tick so gestures and crossfades never feed back into it.
  const cleanPose = allBones.map(b => ({b, q: b.quaternion.clone(), p: b.position.clone()}));
  const head = bone('head'), spine = bone('spine');

  // ---- the face
  const dict = mesh.morphTargetDictionary || {}, infl = mesh.morphTargetInfluences || [];
  const face = (name, v) => { const i = dict[name]; if (i !== undefined) infl[i] = v; };
  let blinkAt = 2, blinkT = -1, smile = 0.45, t0 = performance.now() / 1000;

  return {
    holder, model, mesh, bones,
    /** copy the puppet's pose onto him; call after everything has posed the rig, just before drawing */
    /** start a jump (only seen while walking about freely) */
    jump() { if (jumpT < 0 && act.Jump) { jumpT = 0; act.Jump.reset().play(); } },
    get jumping() { return jumpT >= 0; },
    sync({speed = 0, mood = null, free = false, gesture = null} = {}) {
      const now = performance.now() / 1000, dt = Math.min(0.1, now - t0);
      t0 = now;
      const want = free && act.Walk ? 'clips' : 'puppet';
      if (want !== mode) {
        if (mode) { for (const b of allBones) { snap.get(b).q.copy(b.quaternion); snap.get(b).p.copy(b.position); } blendK = 0; }
        mode = want;
        if (mode === 'puppet') { jumpT = -1; act.Jump?.stop(); }
      }
      if (mode === 'clips') {
        if (gesture) for (const {b,q,p} of cleanPose) { b.quaternion.copy(q); b.position.copy(p); }
        this.playClips(speed, dt);
        if (gesture) {
          for (const {b,q,p} of cleanPose) { q.copy(b.quaternion); p.copy(b.position); }
          if (jumpT < 0) {
            spine.rotateZ(-gesture.lean);
            head.rotateY(gesture.look);
            head.rotateX(-gesture.tilt);
          }
        }
      } else this.puppet();
      if (blendK < 1) {
        // a short crossfade from the last pose of the other mode
        blendK = Math.min(1, blendK + dt / (gesture && mode === 'clips' && speed < .2 ? .4 : .25));
        const k = sm(blendK);
        for (const b of allBones) { const S = snap.get(b); b.quaternion.slerpQuaternions(S.q, b.quaternion.clone(), k); b.position.lerpVectors(S.p, b.position.clone(), k); }
      }
      this.face(speed, mood, dt);
    },
    playClips(speed, dt) {
      // idle, walk and run, weighted by speed and played at a pace that matches it; a jump over the top
      const w = {Idle: Math.max(0, 1 - speed / 0.9), Walk: 0, Run: THREE.MathUtils.clamp((speed - 2.2) / 1.4, 0, 1)};
      w.Walk = Math.max(0, 1 - w.Idle - w.Run);
      let jw = 0;
      if (jumpT >= 0) {
        jumpT += dt;
        jw = THREE.MathUtils.clamp(Math.min(jumpT / 0.08, (jumpLen - jumpT) / 0.15), 0, 1);
        if (jumpT >= jumpLen) { jumpT = -1; jw = 0; act.Jump.stop(); }
      }
      for (const n of ['Idle', 'Walk', 'Run']) act[n]?.setEffectiveWeight(w[n] * (1 - jw));
      act.Jump?.setEffectiveWeight(jw);
      if (act.Walk) act.Walk.timeScale = THREE.MathUtils.clamp(speed / 1.5, 0.32, 1.6);
      if (act.Run) act.Run.timeScale = THREE.MathUtils.clamp(speed / 3.8, 0.7, 1.5);
      mixer.update(dt);
    },
    puppet() {
      for (const [b, ql] of refLocal) b.quaternion.copy(ql);
      rig.root.updateMatrixWorld(true);
      rig.root.getWorldQuaternion(rootQ).invert();
      for (const [p, n] of MAP) {
        const b = bone(n);
        // the part's turn away from its rest, in the rig's space, then in his model space
        const rel = rig.parts[p].getWorldQuaternion(tmp).premultiply(rootQ);
        const delta = rel.multiply(partRest.get(p).clone().invert());
        const deltaM = Hinv.clone().multiply(delta).multiply(H);
        const target = deltaM.multiply(refModel.get(n));
        b.quaternion.copy(modelQ(b.parent).invert().multiply(target));
      }
      // the hips go up and down with the puppet's (a bob in the walk, sitting down, crouching)
      const d = rig.parts.hips.position.clone().sub(hipsRestPos).applyQuaternion(Hinv).divideScalar(scale);
      const hb = bone('hips');
      hb.position.copy(hipsRef).add(d.applyQuaternion(modelQ(hb.parent).invert()));
    },
    face(speed, mood, dt) {
      // his face: blinks every few seconds, a smile, a grin when running, other moods when asked
      if ((blinkAt -= dt) <= 0) { blinkT = 0; blinkAt = 2.5 + Math.random() * 3.5; }
      let blink = 0;
      if (blinkT >= 0) { blinkT += dt; blink = Math.max(0, 1 - Math.abs(blinkT - 0.07) / 0.07); if (blinkT > 0.16) blinkT = -1; }
      smile = THREE.MathUtils.damp(smile, speed > 2.6 ? 0.9 : speed > 0.3 ? 0.55 : 0.45, 4, dt);
      for (const k of Object.keys(dict)) face(k, 0);
      face('Smile_Open', smile);
      face('Blink', blink);
      if (mood === 'surprise') { face('O', 1); face('Brows_Up', 1); face('Smile_Open', 0); }
      if (mood === 'sleep') { face('Blink', 1); face('Smile_Open', 0.15); }
      if (mood === 'happy') { face('Smile_Open', 1); face('Brows_Up', 0.4); }
      if (jumpT > 0.25 && jumpT < 0.8) { face('O', 0.8); face('Brows_Up', 0.8); face('Smile_Open', 0.2); }
    },
  };
}
