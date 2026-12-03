// SOAR Workbench showcase viewer.
//
// Displays a workbench GLB (z-up, millimetres, one glTF node per part, feature edges
// baked as LINES) with orbit controls, a part label, an exploded view and a
// before/after model switch. The landing page and the documentation site both import
// this file; it owns its own DOM and styles so neither has to know its internals.
//
//   import { createViewer } from './viewer/swb-viewer.js';
//   const viewer = createViewer(element, { models: [{ id, label, src }], lang: 'en' });

import * as THREE from '../vendor/three/build/three.module.min.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from '../vendor/three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from '../vendor/three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from '../vendor/three/addons/environments/RoomEnvironment.js';

const TEXT = {
  en: {
    loading: 'Loading model',
    failed: 'The 3D model could not be loaded.',
    explode: 'Explode',
    rotate: 'Auto-rotate',
    reset: 'Reset view',
    expand: 'Expand',
    collapse: 'Close',
    hint: 'Drag to rotate · click, then scroll to zoom · hover a part',
    hintTouch: 'Swipe sideways to rotate · pinch to zoom · tap a part',
    parts: 'parts',
  },
  zh: {
    loading: '正在加载模型',
    failed: '三维模型加载失败。',
    explode: '爆炸',
    rotate: '自动旋转',
    reset: '复位视角',
    expand: '放大',
    collapse: '关闭',
    hint: '拖动旋转 · 点击后滚轮缩放 · 悬停查看零件',
    hintTouch: '左右滑动旋转 · 双指缩放 · 点按查看零件',
    parts: '个零件',
  },
};

const STYLE = `
.swbv{position:relative;width:100%;height:100%;min-height:240px;overflow:hidden;color:#0f2f48;
  font:500 13px/1.4 Inter,-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",sans-serif;
  -webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.swbv canvas{display:block;width:100%;height:100%;outline:none;cursor:grab}
.swbv canvas:active{cursor:grabbing}
.swbv-max{position:fixed!important;inset:0;z-index:1000;width:100vw!important;height:100dvh!important;border-radius:0!important}
.swbv-bar{position:absolute;right:12px;bottom:12px;display:flex;align-items:center;gap:6px;padding:5px;
  border-radius:12px;background:rgba(255,255,255,.86);box-shadow:0 1px 2px rgba(15,47,72,.12),0 6px 20px rgba(15,47,72,.10);
  backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
.swbv-btn{display:grid;place-items:center;width:34px;height:34px;border:0;border-radius:8px;background:transparent;
  color:#0f2f48;cursor:pointer;transition:background-color .15s}
.swbv-btn:hover{background:rgba(15,47,72,.08)}
.swbv-btn[aria-pressed="true"]{background:#0f2f48;color:#fff}
.swbv-btn:focus-visible,.swbv-seg button:focus-visible,.swbv-range:focus-visible{outline:2px solid #1f8ea3;outline-offset:2px}
.swbv-btn svg{width:18px;height:18px}
.swbv-explode{display:flex;align-items:center;gap:8px;padding:0 8px 0 10px;height:34px;font-size:12px;letter-spacing:.02em}
.swbv-range{width:92px;accent-color:#1f8ea3;cursor:pointer}
.swbv-part{position:absolute;left:12px;bottom:12px;max-width:calc(100% - 24px);padding:8px 12px;border-radius:10px;
  background:rgba(15,47,72,.92);color:#f4f8fb;pointer-events:none;opacity:0;transform:translateY(4px);
  transition:opacity .16s,transform .16s;box-shadow:0 6px 20px rgba(8,24,38,.28)}
.swbv-part.is-on{opacity:1;transform:none}
.swbv-part b{display:block;font:600 13px/1.3 "JetBrains Mono","SF Mono",Menlo,monospace;overflow-wrap:anywhere}
.swbv-part span{display:block;margin-top:2px;font-size:11.5px;color:#a9c4d4;overflow-wrap:anywhere}
.swbv-seg{position:absolute;left:12px;top:12px;display:flex;padding:4px;border-radius:11px;background:rgba(255,255,255,.86);
  box-shadow:0 1px 2px rgba(15,47,72,.12),0 6px 20px rgba(15,47,72,.10);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
.swbv-seg{max-width:calc(100% - 24px)}
.swbv-seg button{padding:7px 13px;border:0;border-radius:8px;background:transparent;color:#35556b;font:600 12.5px/1.2 inherit;
  font-family:inherit;cursor:pointer;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.swbv-seg button[aria-pressed="true"]{background:#0f2f48;color:#fff}
.swbv-load{position:absolute;inset:0;display:grid;place-content:center;gap:10px;text-align:center;pointer-events:none;
  font-size:12.5px;letter-spacing:.04em;color:#35556b;transition:opacity .3s}
.swbv-load i{display:block;width:168px;height:3px;border-radius:3px;background:rgba(15,47,72,.14);overflow:hidden}
.swbv-load i::after{content:"";display:block;height:100%;width:var(--p,8%);background:#1f8ea3;transition:width .2s}
.swbv-load.is-done{opacity:0}
.swbv-hint{position:absolute;left:0;right:0;top:12px;text-align:center;font-size:12px;color:#4d6b7f;pointer-events:none;
  opacity:0;transition:opacity .4s}
.swbv-hint.is-on{opacity:1}
.swbv-seg~.swbv-hint{top:auto;bottom:62px}
.swbv[data-tone="dark"] .swbv-load,.swbv[data-tone="dark"] .swbv-hint{color:#a9c4d4}
.swbv[data-tone="dark"] .swbv-load i{background:rgba(255,255,255,.16)}
@media (max-width:560px){
  .swbv-explode span{display:none}
  .swbv-range{width:72px}
  .swbv-part{bottom:62px}
  .swbv-seg~.swbv-hint{display:none}
}
@media (prefers-reduced-motion:reduce){.swbv-part,.swbv-load,.swbv-hint{transition:none}}
`;

const ICON = {
  rotate: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 10a6.5 6.5 0 1 1-2.1-4.8"/><path d="M16.6 3.4v3.4h-3.4"/></svg>',
  reset: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8 10 4.5 16.5 8 10 11.5 3.5 8Z"/><path d="M3.5 8v4.5L10 16l6.5-3.5V8M10 11.5V16"/></svg>',
  expand: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 3.5h-4v4M12.5 3.5h4v4M7.5 16.5h-4v-4M12.5 16.5h4v-4"/></svg>',
  collapse: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m5 5 10 10M15 5 5 15"/></svg>',
};

function injectStyle() {
  if (document.getElementById('swbv-style')) return;
  const style = document.createElement('style');
  style.id = 'swbv-style';
  style.textContent = STYLE;
  document.head.appendChild(style);
}

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

// One soft blob under the model reads as contact with a floor without a shadow pass.
function contactShadow(radius) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(8,24,38,.26)');
  gradient.addColorStop(0.5, 'rgba(8,24,38,.08)');
  gradient.addColorStop(1, 'rgba(8,24,38,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 1.9, radius * 1.9),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = -1;
  return mesh;
}

// Workbench materials are tuned for a path tracer. Near-black metals (anodised
// housings, servo cases) have nothing to reflect under an image-based light and
// collapse into silhouettes, so they get a floor on albedo and a rougher finish.
const DARK_FLOOR = new THREE.Color(0.085, 0.095, 0.11);
function liftDarkMaterial(material) {
  if (!material || !material.isMeshStandardMaterial || material.userData.lifted) return;
  material.userData.lifted = true;
  const { r, g, b } = material.color;
  if (0.2126 * r + 0.7152 * g + 0.0722 * b >= 0.05) return;
  material.color.lerp(DARK_FLOOR, 0.85);
  material.metalness = Math.min(material.metalness, 0.35);
  material.roughness = Math.max(material.roughness, 0.5);
}

function underAny(path, prefixes) {
  return prefixes.some(prefix => path === prefix || path.startsWith(prefix + '/'));
}

export function createViewer(host, options = {}) {
  const {
    models = [],
    label = '',
    lang = 'en',
    azimuth = 45,
    elevation = 16,
    autoRotate = true,
    tone = 'light',
    zoom = 1,
    focus = [],
    dim = [],
    toolbar = true,
  } = options;
  const text = TEXT[lang] || TEXT.en;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  injectStyle();
  host.classList.add('swbv');
  host.dataset.tone = tone;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('tabindex', '0');
  renderer.domElement.setAttribute('role', 'img');
  if (label) renderer.domElement.setAttribute('aria-label', label);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(3, 5, 4);
  const fill = new THREE.DirectionalLight(0xcfe3ee, 0.7);
  fill.position.set(-4, 2, -3);
  scene.add(key, fill);

  // Workbench models are z-up; the stage turns them into three.js' y-up world.
  const stage = new THREE.Group();
  stage.rotation.x = -Math.PI / 2;
  scene.add(stage);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableZoom = false; // wheel must keep scrolling the page until the viewer is clicked
  controls.autoRotate = autoRotate && !reducedMotion;
  controls.autoRotateSpeed = 0.9;
  // Vertical swipes scroll the page; the expanded viewer takes every gesture.
  renderer.domElement.style.touchAction = 'pan-y';

  const loadBox = el('div', 'swbv-load', `<span>${text.loading}</span><i></i>`);
  const partBox = el('div', 'swbv-part');
  const hintBox = el('div', 'swbv-hint', coarse ? text.hintTouch : text.hint);
  host.append(loadBox, partBox);

  let segBox = null;
  if (models.length > 1) {
    segBox = el('div', 'swbv-seg');
    segBox.setAttribute('role', 'group');
    if (label) segBox.setAttribute('aria-label', label);
    for (const model of models) {
      // Labels come from showcase entries, which anyone can submit: text, never markup.
      const button = el('button');
      button.textContent = model.label;
      button.type = 'button';
      button.dataset.id = model.id;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => show(model.id));
      segBox.appendChild(button);
    }
    host.appendChild(segBox);
  }
  host.appendChild(hintBox);

  let rotateButton = null;
  let expandButton = null;
  let range = null;
  if (toolbar) {
    const bar = el('div', 'swbv-bar');
    const explode = el('label', 'swbv-explode', `<span>${text.explode}</span>`);
    range = el('input', 'swbv-range');
    Object.assign(range, { type: 'range', min: '0', max: '100', value: '0' });
    range.setAttribute('aria-label', text.explode);
    range.addEventListener('input', () => setExplode(Number(range.value) / 100));
    explode.appendChild(range);
    const button = (icon, label, onClick) => {
      const node = el('button', 'swbv-btn', ICON[icon]);
      node.type = 'button';
      node.title = label;
      node.setAttribute('aria-label', label);
      node.addEventListener('click', onClick);
      return node;
    };
    rotateButton = button('rotate', text.rotate, () => setAutoRotate(!controls.autoRotate));
    rotateButton.setAttribute('aria-pressed', String(controls.autoRotate));
    expandButton = button('expand', text.expand, () => setExpanded(!host.classList.contains('swbv-max')));
    bar.append(explode, rotateButton, button('reset', text.reset, resetView), expandButton);
    host.appendChild(bar);
  }

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const loaded = new Map(); // model id -> { root, parts, radius, center, shadow }
  let current = null;
  let wanted = null;
  let explodeAmount = 0;
  let dirty = true;
  let visible = true;
  let disposed = false;
  let frame = 0;

  function prepare(gltf) {
    const root = gltf.scene;
    root.visible = false;
    stage.add(root);
    root.updateMatrixWorld(true);

    const parts = [];
    root.traverse(node => {
      if (node.userData && node.userData.node_type === 'part') parts.push(node);
      if (node.isMesh) liftDarkMaterial(node.material);
    });
    for (const part of parts) {
      const path = part.userData.part_id || '';
      part.userData.dimmed = underAny(path, dim);
      if (!part.userData.dimmed) continue;
      part.traverse(child => {
        if (!child.material) return;
        child.material = child.material.clone();
        child.material.transparent = true;
        child.material.opacity = child.isMesh ? 0.16 : 0.1;
        child.material.depthWrite = false;
      });
    }

    const focused = focus.length ? parts.filter(part => underAny(part.userData.part_id || '', focus)) : [];
    const box = new THREE.Box3();
    for (const part of focused.length ? focused : [root]) box.expandByObject(part);
    const center = box.getCenter(new THREE.Vector3());
    const radius = box.getSize(new THREE.Vector3()).length() / 2;

    // Exploded view: a part moves away from the model centre with its top-level
    // assembly, then away from that assembly's own centre.
    const whole = new THREE.Box3().setFromObject(root);
    const origin = focused.length ? center : whole.getCenter(new THREE.Vector3());
    const assemblyCentre = new Map();
    const topAssembly = part => {
      let node = part;
      while (node.parent && node.parent.parent && node.parent.parent !== root && node.parent !== root) node = node.parent;
      return node.parent === root ? node : node.parent;
    };
    for (const part of parts) {
      const top = topAssembly(part);
      if (!assemblyCentre.has(top)) assemblyCentre.set(top, new THREE.Box3().setFromObject(top).getCenter(new THREE.Vector3()));
      const mine = new THREE.Box3().setFromObject(part).getCenter(new THREE.Vector3());
      const group = assemblyCentre.get(top);
      const offset = group.clone().sub(origin).multiplyScalar(0.75).add(mine.clone().sub(group).multiplyScalar(0.7));
      const toLocal = new THREE.Matrix3().setFromMatrix4(part.parent.matrixWorld.clone().invert());
      part.userData.home = part.position.clone();
      part.userData.away = offset.applyMatrix3(toLocal);
    }

    const shadow = contactShadow(radius);
    shadow.visible = false;
    shadow.position.set(center.x, whole.min.y - radius * 0.004, center.z);
    scene.add(shadow);
    return { root, parts, box, center, radius, shadow };
  }

  function frameModel(model) {
    const az = THREE.MathUtils.degToRad(azimuth);
    const elv = THREE.MathUtils.degToRad(elevation);
    // Model-space view direction (z-up) expressed in the y-up world.
    const direction = new THREE.Vector3(Math.cos(elv) * Math.cos(az), Math.sin(elv), -Math.cos(elv) * Math.sin(az));
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), direction).normalize();
    const up = new THREE.Vector3().crossVectors(direction, right);
    // Closest distance at which every corner of the framed box is inside the frustum.
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tanH = tanV * (camera.aspect || 1);
    const corner = new THREE.Vector3();
    let fit = 0;
    for (let i = 0; i < 8; i += 1) {
      corner.set(i & 1 ? model.box.max.x : model.box.min.x, i & 2 ? model.box.max.y : model.box.min.y, i & 4 ? model.box.max.z : model.box.min.z)
        .sub(model.center);
      const depth = corner.dot(direction);
      fit = Math.max(fit, Math.abs(corner.dot(right)) / tanH + depth, Math.abs(corner.dot(up)) / tanV + depth);
    }
    fit = (fit * 1.12) / (zoom || 1);
    camera.position.copy(model.center).addScaledVector(direction, fit);
    camera.near = fit / 200;
    camera.far = fit * 40;
    camera.updateProjectionMatrix();
    controls.target.copy(model.center);
    controls.minDistance = model.radius * 0.35;
    controls.maxDistance = fit * 3;
    controls.update();
    dirty = true;
  }

  function applyExplode(model) {
    const k = explodeAmount;
    for (const part of model.parts) part.position.copy(part.userData.home).addScaledVector(part.userData.away, k);
    model.shadow.material.opacity = 1 - k * 0.7;
    dirty = true;
  }

  function setExplode(amount) {
    explodeAmount = Math.max(0, Math.min(1, amount));
    if (current) applyExplode(current);
  }

  function setAutoRotate(on) {
    controls.autoRotate = on;
    if (rotateButton) rotateButton.setAttribute('aria-pressed', String(on));
  }

  function resetView() {
    if (range) range.value = '0';
    setExplode(0);
    if (current) frameModel(current);
  }

  function setExpanded(on) {
    host.classList.toggle('swbv-max', on);
    document.documentElement.style.overflow = on ? 'hidden' : '';
    renderer.domElement.style.touchAction = on ? 'none' : 'pan-y';
    controls.enableZoom = on;
    if (expandButton) {
      expandButton.innerHTML = on ? ICON.collapse : ICON.expand;
      expandButton.title = on ? text.collapse : text.expand;
      expandButton.setAttribute('aria-label', expandButton.title);
    }
    resize();
  }

  async function show(id) {
    const spec = models.find(model => model.id === id) || models[0];
    if (!spec || disposed) return;
    wanted = spec.id;
    if (segBox) for (const button of segBox.children) button.setAttribute('aria-pressed', String(button.dataset.id === spec.id));
    if (!loaded.has(spec.id)) {
      loadBox.classList.remove('is-done');
      loadBox.style.setProperty('--p', '8%');
      const pending = new Promise((resolve, reject) => {
        loader.load(spec.src, resolve, event => {
          if (event.total) loadBox.style.setProperty('--p', `${Math.max(8, Math.round((event.loaded / event.total) * 100))}%`);
        }, reject);
      }).then(prepare);
      loaded.set(spec.id, pending);
    }
    let model;
    try {
      model = await loaded.get(spec.id);
    } catch (error) {
      loaded.delete(spec.id);
      loadBox.firstElementChild.textContent = text.failed;
      host.dispatchEvent(new CustomEvent('swbv:error', { detail: error }));
      return;
    }
    // A later request may have overtaken this one while its model was downloading.
    if (disposed || wanted !== spec.id) return;
    const first = current === null;
    for (const other of loaded.values()) {
      Promise.resolve(other).then(m => {
        m.root.visible = m === model;
        m.shadow.visible = m === model;
      }, () => {});
    }
    clearHover();
    current = model;
    applyExplode(model);
    if (first) {
      frameModel(model);
      hintBox.classList.add('is-on');
      setTimeout(() => hintBox.classList.remove('is-on'), 5200);
    }
    loadBox.classList.add('is-done');
    dirty = true;
    host.dispatchEvent(new CustomEvent('swbv:ready', { detail: { id: spec.id, parts: model.parts.length } }));
  }

  // Part label ----------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let hovered = null;
  const glow = new Map();

  function highlighted(material) {
    if (!glow.has(material)) {
      const copy = material.clone();
      copy.emissive = new THREE.Color(0x1f8ea3);
      copy.emissiveIntensity = 0.55;
      glow.set(material, copy);
    }
    return glow.get(material);
  }

  function clearHover() {
    if (!hovered) return;
    hovered.traverse(child => {
      if (child.isMesh && child.userData.plain) child.material = child.userData.plain;
    });
    hovered = null;
    partBox.classList.remove('is-on');
    dirty = true;
  }

  function pick(event) {
    if (!current) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    let part = null;
    for (const hit of raycaster.intersectObject(current.root, true)) {
      if (!hit.object.isMesh) continue;
      let node = hit.object;
      while (node && !(node.userData && node.userData.node_type === 'part')) node = node.parent;
      if (!node || node.userData.dimmed) continue;
      part = node;
      break;
    }
    if (part === hovered) return;
    clearHover();
    if (!part) return;
    hovered = part;
    part.traverse(child => {
      if (!child.isMesh) return;
      child.userData.plain = child.userData.plain || child.material;
      child.material = highlighted(child.userData.plain);
    });
    const data = part.userData;
    const detail = [data.assembly_path, data.material].filter(Boolean).join(' · ');
    partBox.innerHTML = '';
    partBox.append(el('b'), el('span'));
    partBox.firstChild.textContent = part.name;
    partBox.lastChild.textContent = detail;
    partBox.classList.add('is-on');
    dirty = true;
  }

  let pickQueued = null;
  let pressed = null;
  const canvas = renderer.domElement;
  const onMove = event => {
    if (event.pointerType === 'touch' || event.buttons) return;
    pickQueued = event;
  };
  const onDown = event => {
    pressed = { x: event.clientX, y: event.clientY };
    controls.enableZoom = true;
    hintBox.classList.remove('is-on');
    if (controls.autoRotate) setAutoRotate(false);
  };
  const onUp = event => {
    if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 6) pick(event);
    pressed = null;
  };
  const onLeave = () => {
    if (!host.classList.contains('swbv-max')) controls.enableZoom = false;
    pickQueued = null;
    if (!coarse) clearHover();
  };
  const onKey = event => {
    if (event.key === 'Escape' && host.classList.contains('swbv-max')) setExpanded(false);
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  window.addEventListener('keydown', onKey);
  controls.addEventListener('change', () => { dirty = true; });

  // Sizing and render loop -------------------------------------------------------
  function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const wasAspect = camera.aspect;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (current && Math.abs(wasAspect - camera.aspect) > 0.2 && explodeAmount === 0 && controls.autoRotate) frameModel(current);
    dirty = true;
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  const visibilityObserver = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible && !frame) frame = requestAnimationFrame(tick);
  }, { rootMargin: '120px' });
  visibilityObserver.observe(host);

  function tick() {
    frame = 0;
    if (disposed || !visible) return;
    if (pickQueued) {
      pick(pickQueued);
      pickQueued = null;
    }
    const moved = controls.update();
    if (moved || dirty) {
      renderer.render(scene, camera);
      dirty = false;
    }
    frame = requestAnimationFrame(tick);
  }
  resize();
  frame = requestAnimationFrame(tick);
  if (models.length) show(models[0].id);

  function dispose() {
    disposed = true;
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    window.removeEventListener('keydown', onKey);
    if (host.classList.contains('swbv-max')) setExpanded(false);
    controls.dispose();
    scene.traverse(node => {
      if (node.geometry) node.geometry.dispose();
      if (node.material) {
        if (node.material.map) node.material.map.dispose();
        node.material.dispose();
      }
    });
    for (const material of glow.values()) material.dispose();
    scene.environment.dispose();
    pmrem.dispose();
    renderer.dispose();
    // dispose() keeps the GL context alive; browsers cap live contexts per page.
    renderer.forceContextLoss();
    host.replaceChildren();
    host.classList.remove('swbv');
  }

  return { show, setExplode, setAutoRotate, resetView, setExpanded, dispose };
}

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
