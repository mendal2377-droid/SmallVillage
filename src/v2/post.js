// The last touch on each frame (high quality only): a soft glow round the brightest things (lamps and lit windows
// at night, the sun's glints on the water, fireworks), a gentle warm grade that deepens when the sun is low, a
// faint vignette, and from high up a tilt-shift blur at the top and bottom of the picture, so the village from the
// air reads like a little model. On the low tier the frame is drawn straight, as before.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const Grade = {
  uniforms: {tDiffuse: {value: null}, uWarm: {value: 0}, uVignette: {value: 0.16}, uSat: {value: 1.06}},
  vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uWarm; uniform float uVignette; uniform float uSat; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      // golden hour: warmer highlights, a touch of rose in the shadows
      c.rgb *= mix(vec3(1.0), vec3(1.07, 1.0, 0.88), uWarm * smoothstep(0.05, 0.6, l));
      c.rgb += vec3(0.012, 0.0, 0.01) * uWarm * (1.0 - smoothstep(0.0, 0.25, l));
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - uVignette * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
      gl_FragColor = c;
    }`,
};
// one direction of a separable blur whose strength grows away from a horizontal band in focus
const Tilt = (dir) => ({
  uniforms: {tDiffuse: {value: null}, uDir: {value: new THREE.Vector2(...dir)}, uAmount: {value: 0}, uFocus: {value: 0.48}, uBand: {value: 0.16}},
  vertexShader: Grade.vertexShader,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec2 uDir; uniform float uAmount; uniform float uFocus; uniform float uBand; varying vec2 vUv;
    void main() {
      float k = smoothstep(uBand, uBand + 0.3, abs(vUv.y - uFocus)) * uAmount;
      if (k < 0.01) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
      vec4 s = vec4(0.0); float tw = 0.0;
      for (int i = -4; i <= 4; i++) {
        float w = exp(-float(i * i) / 8.0);
        s += texture2D(tDiffuse, vUv + uDir * float(i) * k * 2.2) * w; tw += w;
      }
      gl_FragColor = s / tw;
    }`,
});

export function createPost(renderer, scene) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4}));
  const renderPass = new RenderPass(scene, null);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.35, 0.45, 0.92);
  const grade = new ShaderPass(Grade);
  const tiltH = new ShaderPass(Tilt([1, 0])), tiltV = new ShaderPass(Tilt([0, 1]));
  composer.addPass(renderPass);
  composer.addPass(bloom);
  composer.addPass(grade);
  composer.addPass(tiltH);
  composer.addPass(tiltV);
  composer.addPass(new OutputPass());
  let enabled = true;
  return {
    get enabled() { return enabled; },
    setEnabled(v) { enabled = v; },
    setSize(w, h) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
      bloom.resolution.set(w / 2, h / 2);
    },
    /** state from the world: sun elevation (degrees), how much of the night glow is on, camera height above ground */
    update({sunEl = 40, night = 0, height = 2} = {}) {
      grade.uniforms.uWarm.value = (1 - night) * (1 - THREE.MathUtils.smoothstep(sunEl, 6, 32)) * 0.9;
      // by day only the sparkles on the water and the sun's glare glow (white walls must not); at night the lamps
      bloom.strength = 0.22 + night * 0.45;
      bloom.threshold = THREE.MathUtils.lerp(1.3, 0.85, night);
      const tilt = THREE.MathUtils.smoothstep(height, 25, 120);
      tiltH.uniforms.uAmount.value = tiltV.uniforms.uAmount.value = tilt * 0.0034;
      tiltH.enabled = tiltV.enabled = tilt > 0.01;
    },
    render(camera) {
      if (!enabled) { renderer.render(scene, camera); return; }
      renderPass.camera = camera;
      composer.render();
    },
  };
}
