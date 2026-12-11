// Widok 3D edytora: kamery, uchwyty transformacji, zaznaczanie, pędzel terenu, podgląd sceny.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { buildScene, tickWater } from '../runtime/builders.js';
import { Smoke } from '../runtime/fx.js';
import { skyState } from '../shared/sky.js';

const ORTHO_HALF = 60;
const isTyping = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || el.isContentEditable);

export class Viewport {
  // hooks: { onSelect(ids), onGizmoStart(), onGizmoChange(), onGizmoEnd(), onBrush(point), onStrokeStart(), onStrokeEnd(), onError(msg) }
  constructor(container, hooks) {
    this.container = container;
    this.hooks = hooks;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'viewport-canvas';
    container.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.setTheme(true);
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    const aspect = w / h;

    this.persp = new THREE.PerspectiveCamera(55, aspect, 0.1, 3000);
    this.persp.position.set(70, 55, 70);
    this.ortho = new THREE.OrthographicCamera(-ORTHO_HALF * aspect, ORTHO_HALF * aspect, ORTHO_HALF, -ORTHO_HALF, -1000, 3000);
    this.camera = this.persp;
    this.view = 'persp';

    this.controls = new OrbitControls(this.persp, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 0, 0);
    // Lewy przycisk zaznacza i przesuwa obiekty (nie kręci światem). Obrót: prawy albo Alt+lewy. Przesuwanie: środkowy.
    this.controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
    this.controls.update();

    this.transform = new TransformControls(this.persp, this.canvas);
    this.transform.addEventListener('dragging-changed', (e) => {
      this.controls.enabled = !e.value;
      if (e.value) this.hooks.onGizmoStart?.();
      else this.hooks.onGizmoEnd?.();
    });
    this.transform.addEventListener('objectChange', () => this.hooks.onGizmoChange?.());
    this.scene.add(this.transform);

    this.setGrid(true);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x3a3328, 0.8);
    this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.skyTime = 0.35;
    sun.position.set(60, 120, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 });
    sun.shadow.camera.updateProjectionMatrix();
    this.scene.add(sun, sun.target);

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.world = null;
    this.terrainMesh = null;
    this.waters = [];
    this.selection = [];
    this.selBoxes = [];
    this.tool = 'select';
    this.brushRing = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.8, depthTest: false })
    );
    this.brushRing.visible = false;
    this.brushRing.renderOrder = 10;
    this.scene.add(this.brushRing);
    this.brushRadius = 12;
    this.stroking = false;
    this.down = null;
    this.flyKeys = new Set();
    this.flySpeed = 1;
    this.shiftDown = false;
    this.clickAt = null;
    this.boxing = false;
    this.tween = null;
    this.box = document.createElement('div');
    this.box.className = 'sel-box';
    this.box.hidden = true;
    container.appendChild(this.box);
    this.ghost = new THREE.Mesh(
      new THREE.BoxGeometry(2, 2, 2),
      new THREE.MeshBasicMaterial({ color: 0x4ea1ff, transparent: true, opacity: 0.3, depthWrite: false })
    );
    this.ghost.visible = false;
    this.scene.add(this.ghost);
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.snapEnabled = true;
    this.gridSize = 1;

    this.bindEvents();
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.clock = new THREE.Clock();
    this.frameStats = { fps: 0, calls: 0, triangles: 0, frameMs: 0 };
    this.fpsAcc = 0; this.fpsFrames = 0;
    this.animate = this.animate.bind(this);
    this.raf = requestAnimationFrame(this.animate);
  }

  bindEvents() {
    this.onDown = (e) => {
      if (e.button !== 0) return;
      this.down = { x: e.clientX, y: e.clientY, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, double: false };
      if (this.tool === 'select' && !this.transform.dragging) {
        const now = performance.now();
        const prev = this.clickAt;
        this.down.double = !!prev && now - prev.t < 350 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 8;
        this.clickAt = { t: now, x: e.clientX, y: e.clientY };
      }
      if (this.tool === 'terrain' && !this.transform.dragging) {
        const hit = this.pickTerrain(e);
        if (hit) {
          this.stroking = true;
          this.controls.enabled = false;
          this.hooks.onStrokeStart?.();
          this.hooks.onBrush?.(hit.point);
        }
      }
    };
    this.onMove = (e) => {
      if (this.down && this.tool === 'select' && !this.transform.dragging && !this.stroking) {
        const moved = Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y);
        if (!this.boxing && moved > 6 && !this.pickObject(e)) this.boxing = true;
        if (this.boxing) { this.drawBox(e); return; }
      }
      if (this.tool === 'terrain') {
        const hit = this.pickTerrain(e);
        if (hit) {
          this.brushRing.visible = true;
          this.brushRing.position.copy(hit.point).setY(hit.point.y + 0.15);
          this.brushRing.scale.setScalar(this.brushRadius);
          if (this.stroking) this.hooks.onBrush?.(hit.point);
        } else this.brushRing.visible = false;
      }
    };
    this.onUp = (e) => {
      if (this.stroking) {
        this.stroking = false;
        this.controls.enabled = true;
        this.hooks.onStrokeEnd?.();
        return;
      }
      if (this.boxing) {
        this.boxing = false;
        this.box.hidden = true;
        const { shift, ctrl } = this.down;
        this.down = null;
        const ids = this.idsInRect(this.boxRect(e));
        const base = shift || ctrl ? [...this.selection] : [];
        this.setSelection([...new Set([...base, ...ids])]);
        return;
      }
      if (!this.down || this.tool !== 'select' || this.transform.dragging) { this.down = null; return; }
      const moved = Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y);
      const { shift, ctrl, double } = this.down;
      this.down = null;
      if (moved > 5) return;
      const hit = this.pickObject(e);
      if (double) {
        const target = hit ? hit.point : this.pickTerrain(e)?.point;
        if (target) this.flyTo(target.clone());
      }
      if (!hit) {
        if (!(shift || ctrl)) this.setSelection([]);
        return;
      }
      if (shift || ctrl) {
        const set = new Set(this.selection);
        set.has(hit.id) ? set.delete(hit.id) : set.add(hit.id);
        this.setSelection([...set]);
      } else this.setSelection([hit.id]);
    };
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);

    this.onKeyDown = (e) => {
      this.shiftDown = e.shiftKey;
      if (e.key === 'Alt') this.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      if (isTyping(document.activeElement)) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'q', 'e'].includes(k)) this.flyKeys.add(k);
      if (k === 'f') this.focusSelection();
    };
    this.onKeyUp = (e) => {
      this.shiftDown = e.shiftKey;
      if (e.key === 'Alt') this.controls.mouseButtons.LEFT = null;
      this.flyKeys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  // Motyw sceny: gradient nieba i mgła, która zanika siatkę i obiekty w oddali.
  setTheme(dark) {
    const top = dark ? '#1f2a44' : '#cfe3f5';
    const bottom = dark ? '#0b1018' : '#f2f6fb';
    const c = document.createElement('canvas');
    c.width = 2; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, 2, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (this.bgTex) this.bgTex.dispose();
    this.bgTex = tex;
    this.scene.background = tex;
    this.scene.fog = new THREE.Fog(new THREE.Color(bottom), 220, 900);
    this.setGrid(dark);
  }

  setGrid(dark) {
    if (this.grid) {
      this.scene.remove(this.grid);
      this.grid.geometry.dispose();
      this.grid.material.dispose();
    }
    this.grid = new THREE.GridHelper(400, 400, dark ? 0x3a4a66 : 0x8fa3bd, dark ? 0x262f40 : 0xc3d0e0);
    this.grid.position.y = 0.01;
    this.scene.add(this.grid);
  }

  // Miękkie cienie pod obiektami sceny (radialny gradient na płaszczyźnie).
  updateContactShadows() {
    if (this.contact) {
      this.scene.remove(this.contact);
      this.contact.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    }
    this.contact = new THREE.Group();
    this.scene.add(this.contact);
    if (!this.world) return;
    if (!this.shadowTex) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      const rg = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      rg.addColorStop(0, 'rgba(0,0,0,0.75)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, 128, 128);
      this.shadowTex = new THREE.CanvasTexture(c);
    }
    const box = new THREE.Box3();
    for (const e of this.world.entries.values()) {
      if (!e.obj.visible || e.obj.userData.water) continue;
      box.setFromObject(e.obj);
      if (box.isEmpty()) continue;
      const sx = box.max.x - box.min.x, sz = box.max.z - box.min.z;
      if (sx > 60 || sz > 60) continue; // pomijamy podłogi i duże bryły
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
      );
      m.scale.set(Math.max(1, sx * 1.4), 1, Math.max(1, sz * 1.4));
      m.position.set((box.min.x + box.max.x) / 2, box.min.y + 0.02, (box.min.z + box.max.z) / 2);
      m.renderOrder = -1;
      this.contact.add(m);
    }
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    this.ortho.left = -ORTHO_HALF * (w / h);
    this.ortho.right = ORTHO_HALF * (w / h);
    this.ortho.top = ORTHO_HALF;
    this.ortho.bottom = -ORTHO_HALF;
    this.ortho.updateProjectionMatrix();
  }

  // Ustawia projekt jako świat edytora (przebudowa sceny, zachowanie zaznaczenia).
  rebuild(project) {
    if (this.world) {
      this.scene.remove(this.world.root);
      if (this.terrainMesh) {
        this.terrainMesh.geometry.dispose();
        this.terrainMesh.material.dispose();
      }
      this.world.root.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
    }
    this.world = buildScene(project, { editor: true, quality: project.settings?.quality, onError: (m) => this.hooks.onError?.(m) });
    this.smoke = new Smoke(this.world.root);
    this.scene.add(this.world.root);
    this.terrainMesh = this.world.terrainMesh;
    this.waters = [];
    this.world.root.traverse(o => { if (o.userData.water) this.waters.push(o); });
    const alive = this.selection.filter(id => this.world.entries.has(id));
    this.setSelection(alive, false);
    this.updateContactShadows();
  }

  setSelection(ids, notify = true) {
    this.selection = ids;
    this.selBoxes.forEach(b => { this.scene.remove(b); b.dispose(); });
    this.selBoxes = [];
    const entries = this.world?.entries;
    ids.forEach((id, i) => {
      const e = entries?.get(id);
      if (!e) return;
      const box = new THREE.BoxHelper(e.obj, i === ids.length - 1 ? 0x4ea1ff : 0x9bd1ff);
      this.scene.add(box);
      this.selBoxes.push(box);
    });
    if (ids.length === 1 && entries?.get(ids[0])) this.transform.attach(entries.get(ids[0]).obj);
    else this.transform.detach();
    if (notify) this.hooks.onSelect?.(ids);
  }

  refreshSelectionBoxes() {
    this.selBoxes.forEach(b => b.update());
  }

  setTool(tool) {
    this.tool = tool;
    this.brushRing.visible = false;
    if (tool !== 'select') this.transform.detach();
    else this.setSelection(this.selection, false);
  }

  setMode(mode) { this.transform.setMode(mode); }

  setSnap(enabled, gridSize) {
    this.snapEnabled = enabled;
    this.gridSize = gridSize;
    this.transform.setTranslationSnap(enabled ? gridSize : null);
    this.transform.setRotationSnap(enabled ? THREE.MathUtils.degToRad(15) : null);
    this.transform.setScaleSnap(enabled ? 0.1 : null);
  }

  setView(view) {
    this.view = view;
    const target = this.controls.target.clone();
    if (view === 'persp') {
      this.camera = this.persp;
      this.controls.enableRotate = true;
      this.persp.position.copy(target).add(new THREE.Vector3(70, 55, 70));
      this.persp.up.set(0, 1, 0);
      this.persp.lookAt(target);
    } else {
      this.camera = this.ortho;
      this.controls.enableRotate = false;
      const dirs = { top: new THREE.Vector3(0, 1, 0.0001), front: new THREE.Vector3(0, 0, 1), side: new THREE.Vector3(1, 0, 0) };
      const dir = dirs[view] || dirs.top;
      this.ortho.position.copy(target).addScaledVector(dir, 300);
      this.ortho.up.set(0, 1, 0);
      this.ortho.lookAt(target);
    }
    this.controls.object = this.camera;
    this.transform.camera = this.camera;
    this.controls.update();
  }

  focusSelection() {
    const id = this.selection[this.selection.length - 1];
    const e = id && this.world?.entries.get(id);
    if (!e) return;
    const p = e.obj.getWorldPosition(new THREE.Vector3());
    this.flyTo(p, new THREE.Vector3(18, 14, 18));
  }

  // Płynny przelot kamery do punktu. offset: wektor od celu do kamery (domyślnie kąt, który już jest).
  flyTo(target, offset = null) {
    if (this.camera !== this.persp) { this.controls.target.copy(target); this.controls.update(); return; }
    const off = offset ?? this.persp.position.clone().sub(this.controls.target);
    this.tween = {
      t: 0,
      from: this.controls.target.clone(),
      to: target.clone(),
      fromPos: this.persp.position.clone(),
      toPos: target.clone().add(off)
    };
  }

  stepTween(dt) {
    const tw = this.tween;
    if (!tw) return;
    tw.t = Math.min(1, tw.t + dt / 0.45);
    const k = tw.t * tw.t * (3 - 2 * tw.t);
    this.controls.target.lerpVectors(tw.from, tw.to, k);
    this.persp.position.lerpVectors(tw.fromPos, tw.toPos, k);
    if (tw.t >= 1) this.tween = null;
  }

  // Zapisane widoki (klawisze 4–6): pozycja kamery i punkt, na który patrzy.
  getView() {
    return { pos: this.persp.position.toArray(), target: this.controls.target.toArray() };
  }

  recallView(v) {
    if (!v) return false;
    const t = new THREE.Vector3(...v.target);
    this.flyTo(t, new THREE.Vector3(...v.pos).sub(t));
    return true;
  }

  // Zaznaczanie ramką: prostokąt rysowany nad widokiem.
  drawBox(e) {
    const parent = this.box.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const x0 = this.down.x, y0 = this.down.y;
    Object.assign(this.box.style, {
      left: Math.min(x0, e.clientX) - parent.left + 'px',
      top: Math.min(y0, e.clientY) - parent.top + 'px',
      width: Math.abs(e.clientX - x0) + 'px',
      height: Math.abs(e.clientY - y0) + 'px'
    });
    this.box.hidden = false;
  }

  boxRect(e) {
    return {
      l: Math.min(this.down.x, e.clientX), r: Math.max(this.down.x, e.clientX),
      t: Math.min(this.down.y, e.clientY), b: Math.max(this.down.y, e.clientY)
    };
  }

  // Id obiektów, których środek wypada w prostokącie (współrzędne ekranu).
  idsInRect(r) {
    const out = [];
    if (!this.world) return out;
    const rc = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector3();
    for (const [id, e] of this.world.entries) {
      e.obj.getWorldPosition(v);
      v.project(this.camera);
      if (v.z > 1) continue;
      const x = rc.left + ((v.x + 1) / 2) * rc.width;
      const y = rc.top + ((1 - v.y) / 2) * rc.height;
      if (x >= r.l && x <= r.r && y >= r.t && y <= r.b) out.push(id);
    }
    return out;
  }

  // Podgląd przy przeciąganiu z biblioteki: półprzezroczysty sześcian tam, gdzie upuszczenie postawi obiekt.
  showGhost(e) {
    const p = this.groundPoint(e);
    if (!p) return this.hideGhost();
    this.ghost.visible = true;
    this.ghost.position.set(p.x, p.y + 1, p.z);
  }

  hideGhost() { this.ghost.visible = false; }

  // Punkt na ziemi pod kursorem: najpierw teren, potem płaszczyzna y=0. null, gdy kursor poza sceną.
  groundPoint(e) {
    const hit = this.pickTerrain(e)?.point;
    if (hit) return hit.clone();
    this.setNdc(e);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const out = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.groundPlane, out) ? out : null;
  }

  // Pora dnia (0–1) wpływa na słońce i światło otoczenia w edytorze.
  setSky(time) { this.skyTime = time; }

  applySky(time) {
    const st = skyState(time);
    this.sun.position.copy(this.controls.target).addScaledVector(new THREE.Vector3(...st.dir), 120);
    this.sun.target.position.copy(this.controls.target);
    this.sun.intensity = 0.4 + st.day * 1.8;
    this.sun.color.setRGB(1, 1 - st.warm * 0.35, 1 - st.warm * 0.6);
    this.hemi.intensity = 0.3 + st.day * 0.6;
  }

  // Zwraca { id, point } dla pierwszego obiektu projektu pod kursorem.
  pickObject(e) {
    if (!this.world) return null;
    this.setNdc(e);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.world.root, true);
    for (const h of hits) {
      let o = h.object;
      while (o && o.userData.id === undefined) o = o.parent;
      if (o && o.userData.id) return { id: o.userData.id, point: h.point };
    }
    return null;
  }

  pickTerrain(e) {
    if (!this.terrainMesh) return null;
    this.setNdc(e);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.terrainMesh, false);
    return hits.length ? { point: hits[0].point } : null;
  }

  setNdc(e) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  animate() {
    this.raf = requestAnimationFrame(this.animate);
    const t0 = performance.now();
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.camera === this.persp && this.flyKeys.size) this.fly(dt);
    this.stepTween(dt);
    this.applySky(this.skyTime);
    this.smoke?.update(dt);
    tickWater(dt);
    this.controls.update();
    this.refreshSelectionBoxes();
    const now = performance.now();
    for (const w of this.waters) {
      const p = w.geometry.attributes.position;
      const base = w.userData.base;
      for (let k = 0; k < p.count; k++) {
        p.setY(k, base[k * 3 + 1] + 0.05 * Math.sin(base[k * 3] * 0.7 + now * 0.0016));
      }
      p.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
    this.frameStats.calls = this.renderer.info.render.calls;
    this.frameStats.triangles = this.renderer.info.render.triangles;
    this.frameStats.frameMs = performance.now() - t0;
    this.fpsAcc += dt; this.fpsFrames++;
    if (this.fpsAcc >= 0.5) {
      this.frameStats.fps = Math.round(this.fpsFrames / this.fpsAcc);
      this.fpsAcc = 0; this.fpsFrames = 0;
    }
  }

  fly(dt) {
    const speed = 40 * dt * this.flySpeed * (this.shiftDown ? 3 : 1);
    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) return;
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const move = new THREE.Vector3();
    if (this.flyKeys.has('w')) move.add(fwd);
    if (this.flyKeys.has('s')) move.sub(fwd);
    if (this.flyKeys.has('d')) move.add(right);
    if (this.flyKeys.has('a')) move.sub(right);
    if (this.flyKeys.has('e')) move.y += 1;
    if (this.flyKeys.has('q')) move.y -= 1;
    if (move.lengthSq() === 0) return;
    move.normalize().multiplyScalar(speed);
    this.camera.position.add(move);
    this.controls.target.add(move);
  }

  snapshotStats(objects) {
    return { ...this.frameStats, objects };
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.controls.dispose();
    this.transform.dispose();
    this.renderer.dispose();
    this.canvas.remove();
    this.box.remove();
  }
}
