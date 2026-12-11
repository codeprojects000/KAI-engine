// Tryb filmowy 1.12: bloom (poświata), ziarno z winietą i głębia ostrości. Włączane suwakami (settings.look.fx).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const GRAIN = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, amount: { value: 0.1 }, vig: { value: 0.3 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float time; uniform float amount; uniform float vig; varying vec2 vUv; float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time) * 43758.5453); } void main(){ vec4 c = texture2D(tDiffuse, vUv); float g = (rnd(vUv * 900.0) - 0.5) * amount; c.rgb += g; float d = distance(vUv, vec2(0.5)); c.rgb *= 1.0 - smoothstep(0.35, 0.95, d) * vig; gl_FragColor = c; }'
};

export function wantsPostFx(fx) { return !!fx && ((fx.bloom || 0) > 0 || (fx.grain || 0) > 0 || (fx.dof || 0) > 0); }

export function createPostFx(renderer, scene, camera, fx, w, h) {
  const composer = new EffectComposer(renderer);
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  let bokeh = null, grain = null;
  if ((fx.dof || 0) > 0) { bokeh = new BokehPass(scene, camera, { focus: 20, aperture: 0.00006 + fx.dof * 0.00022, maxblur: 0.004 + fx.dof * 0.012 }); composer.addPass(bokeh); }
  if ((fx.bloom || 0) > 0) composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.25 + fx.bloom * 1.1, 0.6, 0.82));
  composer.addPass(new OutputPass());
  if ((fx.grain || 0) > 0) { grain = new ShaderPass(GRAIN); grain.uniforms.amount.value = 0.05 + fx.grain * 0.18; grain.uniforms.vig.value = 0.15 + fx.grain * 0.5; composer.addPass(grain); }
  return {
    render(dt, focus) { if (bokeh && focus) bokeh.uniforms.focus.value = focus; if (grain) grain.uniforms.time.value += dt; composer.render(dt); },
    setSize(a, b) { composer.setSize(a, b); },
    dispose() { try { composer.dispose && composer.dispose(); } catch (_) {} }
  };
}
