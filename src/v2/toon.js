// Painted toon shading for SmallVillage 2.0, ported from the Blender "SV Painted Toon" node group.
// Lighting is computed by MeshLambertMaterial (sun + ambient + shadows); the result is turned into a soft
// two-tone ramp between a cool shadow tint and a warm lit tint, with gentle grime toward the ground.
// Blender equivalence: DirectionalLight.intensity = sun strength, AmbientLight.intensity = PI * world strength,
// no tone mapping, ramp thresholds on the (white-albedo) irradiance as in Blender (0.22 .. 0.38).
import * as THREE from 'three';

export const toonUniforms = {
  uLit: {value: new THREE.Color(1.12, 1.03, 0.9)},
  uShadow: {value: new THREE.Color(1, 1, 1)},
  uShadowTint: {value: new THREE.Color(0.5, 0.55, 0.78)},
  uT0: {value: 0.22},
  uT1: {value: 0.38},
  uTime: {value: 0},
  uShadeMap: {value:null},
  uCrowns: {value:Array.from({length:3},()=>new THREE.Vector4())},
  uShadeStrength: {value:0},
  uSkyHorizon: {value: new THREE.Color(0.9, 0.88, 0.8)},
  uWaterRect: {value: new THREE.Vector4(-1, -1, -1, -1)},
  uFieldA: {value: new THREE.Color(0.2, 0.42, 0.1)},
  uFieldB: {value: new THREE.Color(0.27, 0.48, 0.12)},
  // climate (Phase 8): wet ground and puddles, lying snow, rain rings on the ponds, wind in the trees and crops
  uStepRipple: {value:new THREE.Vector3(0,0,-10)},
  uWet: {value: 0},
  uSnow: {value: 0},
  uRain: {value: 0},
  uWind: {value: 0.2},
  // night: lit windows (a share of them, fewer as the night goes on) and glowing lamps
  uNightGlow: {value: 0},
  uHomeLight: {value: new THREE.Vector2()},
  uVineMap: {value:null},
  uVineSun: {value:0},
  uVineLeaves: {value:0},
  uLitFrac: {value: 0},
  uGlassRect: {value: new THREE.Vector4(-1, -1, -1, -1)},
  uLampRect: {value: new THREE.Vector4(-1, -1, -1, -1)},
  // grass: where the child is walking (y < -50: nobody), so the blades part round their feet
  uPlayer: {value: new THREE.Vector3(0, -999, 0)},
  // water: the sun's direction (sparkles where it is mirrored) and how bright it is (0 overcast or night .. 1)
  uSunDir: {value: new THREE.Vector3(0.3, 0.8, -0.5).normalize()},
  uSunGlint: {value: 1},
  // a pond's shore: distance to the waterline (red, 1 = 8 m) over the rectangle uShoreRect (x0, z0, x1, z1)
  uShore: {value: null},
  uShoreRect: {value: new THREE.Vector4(0, 0, 1, 1)},
  // the village building itself (build.js): a wave from (x, y) out to radius z, each kit piece rising from the
  // ground over w metres of the wave's front (z >= 1e5: built, nothing happens)
  uBuild: {value: new THREE.Vector4(0, 0, 1e6, 40)},
};

// Project a shared painted mask through the canopy onto world-space surfaces.
// Heights above a crown receive no shade from it. The same coordinates are used on skin.
const DAPPLE = `
  uniform sampler2D uShadeMap;
  uniform vec4 uCrowns[3];
  uniform float uShadeStrength;
  vec3 leafLight(vec3 p) {
    if(uShadeStrength<.001 || p.y>9.) return vec3(1.);
    vec2 slope=uSunDir.xz/max(.72,uSunDir.y);
    vec2 q=p.xz-p.y*slope;
    vec2 uv=vec2(0.);
    float weight=0.;
    for(int i=0;i<3;i++){
      vec4 crown=uCrowns[i];
      vec2 delta=(q-crown.xy+crown.z*slope)*crown.w;
      float influence=(1.-smoothstep(.31,.495,dot(delta,delta)*2.))*(1.-smoothstep(crown.z-1.,crown.z,p.y));
      if(influence>weight){uv=delta;weight=influence;}
    }
    if(weight<.001)return vec3(1.);
    float t=uTime*(.8+.6*uWind);
    // A second layer of leaves breaks up elongated gaps on walls at grazing angles.
    vec2 sway=vec2(sin(t+q.y*1.8),cos(t*.78+q.x*1.4))*(.003+.008*uWind);
    sway+=vec2(.012*sin(p.y*5.+q.y),.016*sin(p.y*6.+q.x*.8))*smoothstep(.12,1.,p.y);
    float shadow=texture2D(uShadeMap,.5+uv+sway).a;
    float hole=1.-smoothstep(.08,.36,shadow);
    hole*=.64+.36*smoothstep(.4,.9,uSunDir.y);
    vec3 tint=vec3(1.)-vec3(.78,.64,.43)*shadow+vec3(.32,.22,.08)*hole;
    return mix(vec3(1.),tint,uShadeStrength*weight);
  }
`;

export function shadeCharacter(mat) {
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,toonUniforms);
    shader.vertexShader='varying vec3 vShadePos;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\n vShadePos=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 vShadePos; uniform float uTime,uWind; uniform vec3 uSunDir;\n'+DAPPLE+
      shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight*=leafLight(vShadePos);\n#include <opaque_fragment>');
  };
  mat.needsUpdate=true;
}

const NOISE = /* glsl */`
varying vec3 vToonPos;
float svHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float svNoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(svHash(i), svHash(i + vec2(1, 0)), u.x), mix(svHash(i + vec2(0, 1)), svHash(i + vec2(1, 1)), u.x), u.y);
}
float svFbm(vec2 p){ float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++){ s += a * svNoise(p); p *= 2.03; a *= 0.5; } return s; }
`;

/**
 * kind: 'palette' (kit assets, map = palette texture), 'color' (home quarter), 'water', 'field'
 * sway: trees and crops bend in the wind (taller parts more)
 * glowAttr: the geometry has an 'aGlow' attribute (1 = window glass that lights up at night)
 * moss: damp moss stains (the courtyard concrete)
 * grass: blades of grass, instanced: they bend in the wind from the root (in world space, so gusts roll across a
 *        meadow), part round the child's feet, and are lit like the ground they grow from (normals up, both sides)
 */
export function makeToon({kind = 'palette', map = null, color = null, opacity = 1, algae = 0, local = {}, sway = false, weather = true,
  glowAttr = false, moss = false, grass = false} = {}) {
  const mat = new THREE.MeshLambertMaterial({map, color: color ?? 0xffffff, side: THREE.DoubleSide,
    transparent: opacity < 1, opacity});
  mat.defines = mat.defines || {};
  if (kind === 'water') mat.defines.SV_WATER = '';
  if (kind === 'field') mat.defines.SV_FIELD = '';
  if (kind === 'palette') mat.defines.SV_PALETTE = '';
  if (sway) mat.defines.SV_SWAY = '';
  if (!weather) mat.defines.SV_DRY = '';
  if (glowAttr) mat.defines.SV_GLOWATTR = '';
  if (moss) mat.defines.SV_MOSS = '';  // creatures and carried things: no puddles or snow on them
  if (grass) mat.defines.SV_GRASS = '';
  if (local.uShore) mat.defines.SV_SHORE = '';
  const u = {...toonUniforms, uAlgae: {value: algae}, ...local};
  mat.userData.svUniforms = u;  // uniform objects are shared by reference: update .value to change the shader
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vToonPos;\nuniform float uTime; uniform float uWind; uniform vec3 uPlayer; uniform vec4 uBuild;\n#ifdef SV_GLOWATTR\nattribute float aGlow; varying float vGlow;\n#endif')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef SV_SWAY
          // bend with height: crops ripple, tree crowns rock; each plant has its own phase
          vec3 svBase = vec3(0.0);
          #ifdef USE_INSTANCING
            svBase = instanceMatrix[3].xyz;
          #endif
          #ifdef USE_BATCHING
            svBase = batchingMatrix[3].xyz;
          #endif
          float svH = max(position.y, 0.0);
          float svPh = uTime * (1.3 + uWind * 1.6) + svBase.x * 0.21 + svBase.z * 0.17;
          float svWave = sin(svPh) + 0.45 * sin(svPh * 2.3 + 1.7);
          float svAmt = (0.035 * svH + 0.0035 * svH * svH) * (0.15 + uWind) * 0.5;
          #ifdef SV_EARS
            svAmt += .074*svH*svH;
            vec2 away=svBase.xz-uPlayer.xz;
            float radius=length(away);
            vec2 push=away/max(.025,radius)*(.65-.65*smoothstep(.04,.65,radius))*svH;
            transformed.xz+=vec2(dot(push,instanceMatrix[0].xz),dot(push,instanceMatrix[2].xz));
          #endif
          transformed.x += svWave * svAmt;
          transformed.z += cos(svPh * 0.8 + 0.6) * svAmt * 0.6;
        #endif
        #if defined(USE_INSTANCING) || defined(USE_BATCHING)
          if (uBuild.z < 1e5) {
            // rising out of the ground as the wave reaches it (instanced and batched kit pieces only: the
            // ground, the fields and the old home are there from the start)
            #ifdef USE_INSTANCING
              vec3 svBb = instanceMatrix[3].xyz;
            #else
              vec3 svBb = batchingMatrix[3].xyz;
            #endif
            float svBk = clamp((uBuild.z - distance(svBb.xz, uBuild.xy)) / uBuild.w, 0.0, 1.0);
            svBk = 1.0 - pow(1.0 - svBk, 3.0) + sin(svBk * 3.14159) * 0.06;  // ease out with a little settle
            transformed.y = transformed.y * svBk - step(svBk, 0.001) * 80.0;
          }
        #endif`)
      .replace('#include <project_vertex>', `
        #ifdef SV_GRASS
          vec4 svG = vec4(transformed, 1.0);
          vec3 svRoot = vec3(0.0);
          #ifdef USE_INSTANCING
            svG = instanceMatrix * svG;
            svRoot = instanceMatrix[3].xyz;
          #endif
          float svGh = max(position.y, 0.0);
          float svK = svGh * (0.35 + svGh);
          // the wind: each tuft on its own beat, and gusts that roll across the meadow
          float svPh = uTime * (1.7 + uWind * 2.2) + svRoot.x * 0.37 + svRoot.z * 0.29;
          float svGust = 0.5 + 0.5 * sin(dot(svRoot.xz, vec2(0.11, 0.07)) - uTime * (0.9 + uWind * 1.5));
          float svAmp = (0.25 + uWind * 1.1) * (0.35 + 0.65 * svGust) * 0.8;
          svG.x += (sin(svPh) * 0.35 + 0.65 * svGust) * svAmp * svK;
          svG.z += cos(svPh * 0.83 + 1.1) * svAmp * svK * 0.5;
          // trodden down and pushed aside round the child's feet
          vec2 svD = svG.xz - uPlayer.xz;
          float svDl = length(svD);
          float svPush = smoothstep(0.85, 0.15, svDl) * step(-50.0, uPlayer.y);
          svG.xz += svD / max(svDl, 1e-3) * svPush * svGh * 0.8;
          svG.y -= svPush * svGh * 0.5;
          vec4 mvPosition = modelViewMatrix * svG;
          gl_Position = projectionMatrix * mvPosition;
        #else
          #include <project_vertex>
        #endif`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 svW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          svW = instanceMatrix * svW;
        #endif
        #ifdef USE_BATCHING
          svW = batchingMatrix * svW;
        #endif
        vToonPos = (modelMatrix * svW).xyz;
        #ifdef SV_GLOWATTR
          vGlow = aGlow;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        #ifdef SV_GRASS
          normal = normalize(vNormal);  // both sides of a blade lit like the ground (no flip for the back face)
        #endif`)
      .replace('#include <common>', `#include <common>
        uniform vec3 uLit; uniform vec3 uShadow; uniform vec3 uShadowTint; uniform float uT0; uniform float uT1;
        uniform float uTime; uniform vec3 uSkyHorizon; uniform vec4 uWaterRect; uniform float uAlgae;
        uniform vec3 uFieldA; uniform vec3 uFieldB;
        #if defined(SV_SWAY) && defined(SV_PALETTE)
          uniform sampler2D uLeafWash;
        #endif
        uniform vec3 uStepRipple;
        uniform float uWet; uniform float uSnow; uniform float uRain;
        #ifdef SV_EARS
          uniform vec3 uPlayer;
        #endif
        uniform vec2 uHomeLight;
        #ifdef SV_GLOWATTR
          uniform sampler2D uVineMap;
          uniform float uVineSun, uVineLeaves;
        #endif
        uniform float uNightGlow; uniform float uLitFrac; uniform vec4 uGlassRect; uniform vec4 uLampRect;
        uniform vec3 uSunDir; uniform float uSunGlint;
        #ifdef SV_SHORE
          uniform sampler2D uShore; uniform vec4 uShoreRect;
        #endif
        #ifdef SV_GLOWATTR
          varying float vGlow;
        #endif
        uniform float uWind;
        ${DAPPLE}
        ${NOISE}
        // is this window lit tonight? one draw per pane-sized cell, so neighbours differ
        float svWindowLit(vec3 p) {
          float h = svHash(floor(p.xz / 1.9) + floor(p.y / 2.9) * vec2(7.13, 3.71));
          return step(h, uLitFrac);
        }
        vec3 svWindowColour(vec3 p) {
          float h = svHash(floor(p.xz / 1.9) + vec2(19.7, 4.3));
          return mix(vec3(1.0, 0.68, 0.34), vec3(1.0, 0.88, 0.62), h) * 1.15;  // warm bulbs, some whiter
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        #ifdef SV_FIELD
          // crop rows (N-S) as painted stripes plus large patch variation, colours from the crop calendar
          float patchN = svFbm(vToonPos.xz * 0.02);
          vec3 fc = mix(uFieldA, uFieldB, smoothstep(0.35, 0.65, patchN));
          float rows = 0.5 + 0.5 * sin(vToonPos.x * 6.2831 / 0.9);
          diffuseColor.rgb = fc * (1.0 - 0.18 * rows);
        #endif
        #ifdef SV_MOSS
          // damp moss in the corners and along the cracks of old concrete
          float svMoss = smoothstep(0.5, 0.72, svFbm(vToonPos.xz * 0.45)) * 0.7 + smoothstep(0.62, 0.7, svNoise(vToonPos.xz * 2.4)) * 0.25;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.27, 0.13), clamp(svMoss, 0.0, 1.0) * 0.6);
          diffuseColor.rgb *= 0.92 + 0.12 * svNoise(vToonPos.xz * 0.9);
        #endif`)
      .replace('#include <opaque_fragment>', `
        vec3 svBase = max(diffuseColor.rgb, vec3(1e-4));
        vec3 svLight = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / svBase;
        float svL = dot(svLight, vec3(0.2126, 0.7152, 0.0722));
        float svF = smoothstep(uT0, uT1, svL);
        vec3 svToon = mix(svBase * uShadowTint * uShadow, svBase * uLit, svF);
        // brush-like variation and soft grime toward the ground
        float svB = svFbm(vToonPos.xz * 0.35 + vToonPos.y * 0.2) + svNoise(vToonPos.xz * 6.0 + vToonPos.y * 3.0) - 1.0;
        // Reuse the brush noise for warm broken edges in crowns and worn limewash.
        #if defined(SV_SWAY) && defined(SV_PALETTE)
          float crown = smoothstep(1.8, 8.5, vToonPos.y);
          float fleck = smoothstep(.16, .39, svB) * svF;
          svToon *= mix(vec3(.92,.97,1.03), vec3(1.12,1.045,.92), crown);
          svToon *= 1.0 + svB*.18 + fleck*.12;
          // Cool the green leaf masses between the sunlit tips. Leave bark and grain alone.
          float leaf = smoothstep(2.1,3.4,vToonPos.y)*smoothstep(.012,.075,svBase.g-svBase.r);
          float nearLeaf = leaf * (1.-smoothstep(28.,68.,distance(cameraPosition,vToonPos)));
          if(nearLeaf>.001) {
            vec2 uv = vToonPos.xz * .19 + vToonPos.y * vec2(.08,-.21);
            vec3 wash = texture2D(uLeafWash,.5+.44*(abs(fract(uv)*2.-1.)-.5)).rgb;
            vec3 tint = mix(vec3(.23,.47,.73),vec3(1.32,1.22,.88),smoothstep(.08,.74,wash.g));
            svToon *= mix(vec3(1.),tint,nearLeaf);
          }
        #elif defined(SV_PALETTE) && !defined(SV_DRY)
          float wear = (1.0 - smoothstep(.05,1.3,vToonPos.y)) * smoothstep(.16,.43,-svB);
          svToon *= (1.0 + svB*.14) * mix(vec3(1.),vec3(.91,.84,.76),wear);
        #else
          svToon *= 1.0 + svB * 0.12;
        #endif
        svToon *= mix(0.8, 1.0, clamp(vToonPos.y / 1.2, 0.0, 1.0));
        #ifdef SV_EARS
          vec2 sunAxis=normalize(uSunDir.xz);
          vec2 delta=vToonPos.xz-uPlayer.xz;
          float along=-dot(delta,sunAxis);
          float across=abs(dot(delta,vec2(-sunAxis.y,sunAxis.x)));
          float shadeLength=max(0.,1.54-vToonPos.y)*length(uSunDir.xz)/max(.06,uSunDir.y);
          float shade=(1.-smoothstep(.15,.43,across))*smoothstep(-.26,.06,along)
                     *(1.-smoothstep(shadeLength*.72,shadeLength+.05,along))*uSunGlint;
          svToon*=mix(vec3(1.),vec3(.46,.51,.69),shade);
          float sweep=.5+.5*sin(dot(vToonPos.xz,vec2(.82,.36))-uTime*1.65);
          svToon*=mix(vec3(.63,.48,.35),vec3(1.13,1.05,.91),smoothstep(.2,.94,vToonPos.y+.13*sweep));
        #endif
        // ---- climate on the ground (not the clouds high up)
        #ifndef SV_DRY
        if (vToonPos.y < 60.0) {
          vec3 svN = inverseTransformDirection(normal, viewMatrix);
          float svUp = abs(svN.y);
          if (uWet > 0.001) {
            // wet things go darker; puddles collect on flat low ground and mirror the sky
            svToon *= 1.0 - uWet * (0.22 + 0.14 * svUp);
            float basin = svFbm(vToonPos.xz * 0.22);
            // A wheel rut below the neighbour's door holds a little sky.
            vec2 rut = (vToonPos.xz-vec2(-54.,93.65))*vec2(.49,1.48);
            basin=max(basin,.79-.19*dot(rut,rut)+.074*svB);
            #ifdef SV_GLOWATTR
              vec2 yard=vToonPos.xz-vec2(-31.47,110.42);
              bool concrete=abs(vToonPos.y-.195)<.035 && svUp>.94 && abs(yard.x)<2.4 && abs(yard.y)<3.05;
              if(concrete){
                vec2 hollow=yard*vec2(.82,1.02);
                hollow.y+=.21*sin(yard.x*3.1);
                vec2 lip=(yard+vec2(.0,2.7))*vec2(.61,2.4);
                basin=max(basin,.79-.19*min(dot(hollow,hollow),dot(lip,lip))+.079*svB);
              }
            #endif
            float edge = .71-.14*uWet;
            float svPud = smoothstep(edge,edge+.036,basin) * step(.9,svUp) * step(vToonPos.y,.5) * uWet;
            vec3 svV = normalize(cameraPosition - vToonPos);
            float svFr = pow(1.0 - clamp(svV.y, 0.0, 1.0), 2.0);
            float svDrop = uRain * smoothstep(0.92, 1.0, svNoise(vToonPos.xz * 5.0 + vec2(uTime * 7.0, -uTime * 5.0)));
            #ifdef SV_GLOWATTR
              vec3 concreteBase=svToon;
            #endif
            svToon = mix(svToon, uSkyHorizon * mix(vec3(.45,.62,.79),vec3(.85,.91,.96),svFr) + svDrop * .15, svPud * (.56 + .34 * svFr));
            #ifdef SV_GLOWATTR
              if(concrete && svPud>.01){
                // Reflect a painted elevation of the house in the water plane.
                // Its perspective follows the eye without another scene render.
                vec3 ray=vec3(-svV.x,svV.y,-svV.z);
                float ripple=sin(21.*yard.x+uTime*2.7)*cos(32.*yard.y-uTime*3.4);
                // Each rain cell grows a fine ring, then fades before the next drop.
                vec2 cell=yard*1.95;
                float seed=svHash(floor(cell));
                float progress=fract(uTime*1.7+seed*17.);
                vec2 centre=vec2(.32)+.36*vec2(seed,fract(seed*7.1));
                float ring=(1.-smoothstep(.006,.039,abs(length(fract(cell)-centre)-progress*.34)))
                  *(1.-progress)*uRain;
                ray.y+=ripple*(.005+.015*uRain)+.06*ring;
                float depth=(vToonPos.z-106.14)/max(.01,-ray.z);
                vec2 wall=vToonPos.xy+ray.xy*depth;
                vec2 pane=wall-vec2(-30.89,1.97);
                float glass=(1.-smoothstep(1.02,1.13,abs(pane.x)))*(1.-smoothstep(.88,1.,abs(pane.y)));
                float bars=smoothstep(.02,.085,min(abs(pane.x),abs(pane.y-.34)));
                vec3 plaster=mix(vec3(.33,.096,.076),vec3(.74,.72,.68),smoothstep(.65,.77,wall.y));
                vec3 window=mix(vec3(.25,.36,.41),vec3(1.,.61,.25),uNightGlow*uHomeLight.x);
                vec3 reflected=mix(plaster*(1.-.86*uNightGlow),window*(.27+.73*bars),glass);
                float house=smoothstep(.08,.38,-ray.z)*(1.-smoothstep(3.12,3.38,wall.y))
                   *(1.-smoothstep(2.55,2.8,abs(pane.x)));
                reflected=mix(uSkyHorizon,reflected,house);
                vec2 vine=(vToonPos.xz+ray.xz*(3.12-vToonPos.y)/max(ray.y,.05)-vec2(-34.25,107.15))*.25;
                if(uVineLeaves>.5 && all(lessThan(abs(vine-.5),vec2(.5))))
                  reflected*=mix(vec3(1.),vec3(.21,.36,.24),texture2D(uVineMap,vine,1.2).a);
                vec3 tint=mix(vec3(.62,.76,.84),vec3(1.),uNightGlow);
                svToon=mix(svToon,reflected*tint,svPud*(.48+.38*svFr));
                svToon=mix(concreteBase,svToon,.68+.32*uNightGlow);
                svToon+=vec3(.29,.34,.36)*ring*svPud;
              }
            #endif
            float age=uTime-uStepRipple.z;
            if(svPud>.01 && age>=0. && age<.78) {
              float wave=length(vToonPos.xz-uStepRipple.xy)-age*.84;
              float ring=1.-smoothstep(.005,.029,min(abs(wave),abs(wave+.105)));
              svToon+=vec3(.41,.48,.49)*ring*svPud*(1.-age/.78);
            }
          }
          if (uSnow > 0.001) {
            // lying snow on upward faces, patchy while it is thin
            float svSn = svFbm(vToonPos.xz * 0.5 + vToonPos.y * 0.3);
            float svCover = smoothstep(0.45, 0.7, svN.y + (svSn - 0.5) * 0.45) * smoothstep(1.05 - uSnow, 1.2 - uSnow, svSn + 0.35 * uSnow);
            vec3 svSnow = vec3(0.92, 0.95, 1.0) * mix(uShadowTint * uShadow * 1.15, uLit, svF);
            svToon = mix(svToon, svSnow, clamp(svCover, 0.0, 1.0));
          }
        }
        #endif
        // ---- night: windows and lamps
        if (uNightGlow > 0.001) {
          float svGlowW = 0.0, svGlowL = 0.0;
          #if defined(SV_PALETTE) && defined(USE_MAP)
            if (vMapUv.x > uGlassRect.x && vMapUv.x < uGlassRect.z && vMapUv.y > uGlassRect.y && vMapUv.y < uGlassRect.w) svGlowW = 1.0;
            if (vMapUv.x > uLampRect.x && vMapUv.x < uLampRect.z && vMapUv.y > uLampRect.y && vMapUv.y < uLampRect.w) svGlowL = 1.0;
          #endif
          #ifdef SV_GLOWATTR
            svGlowW = step(0.5, vGlow);
          #endif
          float svLit = svGlowW * svWindowLit(vToonPos) * uNightGlow;
          svToon = mix(svToon, svWindowColour(vToonPos), svLit);
          svToon = mix(svToon, vec3(1.0, 0.94, 0.78) * 1.35, svGlowL * uNightGlow);
          diffuseColor.a = mix(diffuseColor.a, 0.95, svLit);
        }
        #ifdef SV_GLOWATTR
          if(uVineSun>.001 && vToonPos.y<3.2 && abs(vToonPos.x+32.)<7. && abs(vToonPos.z-109.)<6.) {
            vec3 p=vToonPos;
            vec2 uv=(p.xz-vec2(-34.25,107.15)+(3.12-p.y)*uSunDir.xz/max(.58,uSunDir.y))*.25;
            if(all(lessThan(abs(uv-.5),vec2(.5)))) {
              float phase=uTime*(1.3+1.6*uWind);
              uv+=vec2(sin(phase+uv.y*3.),cos(.82*phase+uv.x*4.))*(.004+.014*uWind);
              float leaf=texture2D(uVineMap,uv,.95).a;
              float ground=1.-smoothstep(.5,.75,p.y);
              float face=max(ground,smoothstep(-.1,.45,dot(inverseTransformDirection(normal,viewMatrix),uSunDir)));
              float edge=1.-smoothstep(.39,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
              svToon*=mix(vec3(1.),mix(vec3(1.2,1.11,1.),vec3(.49,.59,.78),leaf),edge*face*uVineSun);
            }
          }
          // Soft pools on the family home's plaster, stove tiles and thresholds.
          if (uHomeLight.x+uHomeLight.y>0.0 && vToonPos.y<3.6 && abs(vToonPos.x+33.)<5. && abs(vToonPos.z-107.)<5.) {
            vec3 p=vToonPos;
            // The living-room panes share one lamp. Let the frame break
            // the light across the concrete, with softer edges farther out.
            float depth=p.z-106.14;
            float across=abs(p.x+30.89);
            float lamp=uHomeLight.x*(.32+.68*uNightGlow);
            if(abs(depth)<.08 && across<1.18 && p.y<2.96 && vGlow>.5){
              vec3 amber=mix(vec3(1.,.51,.19),vec3(1.,.80,.43),smoothstep(.9,2.7,p.y));
              svToon=mix(svToon,amber,lamp);
              diffuseColor.a=mix(diffuseColor.a,.92,lamp);
            }
            if(depth>0. && p.y<.52){
              float blur=.07+depth*.065;
              float ray=across/(1.+depth*.18);
              float pane=(1.-smoothstep(1.-blur,1.+blur,ray))*(.32+.68*smoothstep(.01,.04+blur,ray));
              float spill=pane*smoothstep(.0,.45,depth)*(1.-smoothstep(1.1,4.35,depth));
              svToon+=vec3(.42,.194,.051)*spill*lamp;
            }
            float kitchen=1.-smoothstep(.55,2.65,length(p-vec3(-35.55,2.12,109.48)));
            float living=1.-smoothstep(.65,3.3,length(p-vec3(-31.66,2.,104.66)));
            float door=1.-smoothstep(.12,1.52,length((p-vec3(-33.18,.5,106.45))*vec3(1.7,.58,1.)));
            float fire=1.-smoothstep(.08,.88,length(vec3(abs(p.x+35.82)-.46,p.y-.81,p.z-110.28)));
            svToon+=(svBase+.055)*vec3(.56,.281,.093)*uHomeLight.x*(.32+.68*uNightGlow)*(living+kitchen+door*.7);
            svToon+=vec3(.31,.065,.012)*fire*fire*uHomeLight.y;
          }
        #endif
        bool svWater = false;
        #ifdef SV_WATER
          svWater = true;
        #endif
        #if defined(SV_PALETTE) && defined(USE_MAP)
          svWater = vMapUv.x > uWaterRect.x && vMapUv.x < uWaterRect.z && vMapUv.y > uWaterRect.y && vMapUv.y < uWaterRect.w;
        #endif
        if (svWater) {
          vec3 V = normalize(cameraPosition - vToonPos);
          float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
          float rip = svNoise(vToonPos.xz * 1.6 + vec2(uTime * 0.35, -uTime * 0.27)) * svNoise(vToonPos.xz * 2.3 - vec2(uTime * 0.22, uTime * 0.31));
          vec3 deep = vec3(0.07, 0.22, 0.18);
          vec3 w = mix(deep, uSkyHorizon * 0.85, 0.12 + 0.55 * fres) + (rip - 0.25) * 0.06;
          float shallow = 0.0;
          #ifdef SV_SHORE
            // the shallows: clear water over a bed of sand and pebbles, with the sun's light rippling on it
            vec2 svSu = (vToonPos.xz - uShoreRect.xy) / (uShoreRect.zw - uShoreRect.xy);
            float svSd = texture2D(uShore, svSu).r * 8.0;
            shallow = 1.0 - smoothstep(0.1, 2.2, svSd + (svNoise(vToonPos.xz * 0.7) - 0.5) * 0.9);
            vec2 svPc = vToonPos.xz * 2.6, svPi = floor(svPc), svPf = fract(svPc);
            vec2 svPo = vec2(svHash(svPi + 1.7), svHash(svPi + 5.3)) * 0.5 + 0.25;
            float svPr = 0.18 + 0.22 * svHash(svPi + 9.1);
            float svPeb = smoothstep(svPr, svPr - 0.08, length(svPf - svPo)) * step(0.5, svHash(svPi + 2.2));
            vec3 svBed = mix(vec3(0.34, 0.29, 0.17), vec3(0.22, 0.2, 0.13), svFbm(vToonPos.xz * 0.9));
            svBed = mix(svBed, mix(vec3(0.44, 0.41, 0.34), vec3(0.28, 0.24, 0.18), svHash(svPi + 4.4)), svPeb);
            float svC1 = svNoise(vToonPos.xz * 2.1 + vec2(uTime * 0.45, uTime * 0.2));
            float svC2 = svNoise(vToonPos.xz * 2.4 - vec2(uTime * 0.3, -uTime * 0.38));
            float svCaus = smoothstep(0.86, 0.97, 1.0 - abs(svC1 - svC2)) * (0.3 + 0.7 * uSunGlint);
            svBed = svBed * vec3(0.72, 0.9, 0.8) * (1.0 + svCaus * 0.42);
            w = mix(w, svBed, shallow * (1.0 - fres * 0.6) * 0.8);
          #endif
          float alg = smoothstep(0.62 - uAlgae * 0.3, 0.66 - uAlgae * 0.3, svFbm(vToonPos.xz * 0.08)) * (1.0 - shallow);
          w = mix(w, vec3(0.5, 0.64, 0.16) * mix(uShadowTint * uShadow, uLit, 0.7), alg);
          if (uRain > 0.001) {
            // raindrop rings: one per small cell, each on its own beat
            vec2 svC = floor(vToonPos.xz * 1.4), svF2 = fract(vToonPos.xz * 1.4) - 0.5;
            float svP = fract(uTime * 1.1 + svHash(svC));
            vec2 svO = (vec2(svHash(svC + 3.1), svHash(svC + 7.7)) - 0.5) * 0.5;
            float svR = length(svF2 - svO);
            float svRing = smoothstep(0.035, 0.0, abs(svR - svP * 0.45)) * (1.0 - svP);
            w += svRing * uRain * 0.22 * (1.0 - alg);
            w *= 1.0 - 0.15 * uRain;
          }
          svToon = w * mix(vec3(1.0), uLit, 0.3);
          // sun glints: little sparkles on the ripples where the water mirrors the sun
          vec3 svRv = reflect(-V, vec3(0.0, 1.0, 0.0));
          float svAlign = pow(max(dot(svRv, uSunDir), 0.0), 7.0);
          float svSp = svNoise(vToonPos.xz * 9.0 + vec2(uTime * 1.3, -uTime * 0.9)) * svNoise(vToonPos.xz * 14.0 - vec2(uTime * 0.8, uTime * 1.2));
          float svGl = smoothstep(0.6, 0.74, svSp) * (0.02 + svAlign) * uSunGlint * (1.0 - alg) * (1.0 - 0.5 * uRain);
          svToon += vec3(1.0, 0.96, 0.85) * svGl * 2.2;
        }
        #ifndef SV_WATER
          svToon *= leafLight(vToonPos);
        #endif
        outgoingLight = svToon;
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `sv-toon-${kind}${sway ? '-sway' : ''}${weather ? '' : '-dry'}${glowAttr ? '-glow' : ''}${moss ? '-moss' : ''}${grass ? '-grass' : ''}${local.uShore ? '-shore' : ''}`;
  return mat;
}
