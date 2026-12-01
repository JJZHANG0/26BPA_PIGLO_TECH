import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { CleaningCycle } from "./cleaning-cycle.js";
import { cycleSeconds } from "./cycle-panel.js";
import { parts, assemblyParts } from "./catalog.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const smooth = (x) => x * x * (3 - 2 * x);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const angles = {
  "45°": [-0.57, 0.46, 1],
  Front: [0, 0.07, 1],
  Top: [0, 1, 0.001],
  Side: [-1, 0.07, 0.001],
  Internal: [-0.32, 0.33, 1],
};
// Offsets are authored in the exported Y-up coordinate system.
const stack = {
  Top_Cover: [0, 3.8, 0, 0],
  Rotary_Control: [0, 4.5, 0, 0],
  Cleaning_Chamber: [-0.12, 2.6, 0, 0.07],
  Filtration_Module: [0.3, 1.3, 0.65, 0.17],
  Main_Body: [2.45, -0.2, -0.65, 0.05],
  Observation_Window: [-1.55, 0, 0.36, 0.09],
  Silicone_Seals: [-0.15, 0.6, 0.1, 0.19],
  Water_Reservoir: [-0.13, 1.3, 0, 0.15],
  Wash_Zone: [-0.13, 0.22, 0, 0.2],
  Lower_Agitator: [-0.13, -0.72, 0, 0.27],
  Sedimentation_Tank: [-2.0, -1.15, 0, 0.2],
  Bottom_Base: [0, -2.9, 0, 0.19],
  Internal_Support: [0.67, -0.25, -0.36, 0.16],
};
const anchors = {
  Cleaning_Chamber: [-1.32, 2.43, 0.46],
  Rotary_Control: [1.15, 2.58, 0.15],
  Observation_Window: [-1.67, 1.37, 0.88],
  Top_Cover: [0.05, 2.39, 0.83],
  Main_Body: [0.85, 1.14, 0.99],
  Silicone_Seals: [-1.28, 2.28, 0.819],
  Internal_Support: [0.66, 0.72, 0.58],
  Bottom_Base: [0.5, 0.12, 0.91],
  Filtration_Module: [0.68, 1.3, 0.38],
  Sedimentation_Tank: [-2.18, 0.35, 0.2],
  Water_Reservoir: [-1.58, 1.95, 0.7],
  Lower_Agitator: [-1.56, 0.88, 0.35],
  Wash_Zone: [-1.63, 1.2, 0.6],
};
const prefixes = {
  abs: "ABS_",
  pc: "PC_",
  pp: "PP_",
  metal: "AL_",
  silicone: "SIL_",
};
const tint = {
  ABS_Shell: "#393b3a",
  AL_Dial: "#62635e",
  AL_Trim: "#62645e",
  INK_Wordmark: "#a6a79d",
};
const shots = [
  [0, -0.48, 2.36, 5.75, 6.3],
  [0.14, -0.74, 1.67, 4.25, 5.55],
  [0.35, -1.02, 1.23, 3.45, 4.7],
  [0.54, -1.17, 1.18, 3.18, 4.35],
  [0.7, -1.22, 1.16, 3.1, 4.3],
  [0.84, -2.62, 0.96, 3.28, 4.95],
  [0.94, -2.91, 0.91, 3.04, 4.9],
  [1, -1.4, 1.2, 3.9, 7.8],
];
function cycleFraming(t) {
  const i = shots.findIndex((row) => row[0] >= t);
  const b = shots[i < 0 ? shots.length - 1 : i],
    a = shots[Math.max(0, i - 1)];
  const f = smooth(clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1));
  return a.map((n, column) => THREE.MathUtils.lerp(n, b[column], f));
}
const ns = "http://www.w3.org/2000/svg";
function makeShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 1);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, "rgba(33,30,23,.42)");
  grad.addColorStop(0.48, "rgba(33,30,23,.29)");
  grad.addColorStop(0.75, "rgba(45,42,30,.12)");
  grad.addColorStop(1, "rgba(50,50,40,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 3.7),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  return shadow;
}

export class ProductViewer {
  constructor(host, cb) {
    this.host = host;
    this.cb = cb;
    this.groups = new Map();
    this.mats = new Map();
    this.anchors = new Map();
    this.labels = new Map();
    this.p = 0;
    this.goal = 0;
    this.colorway = "white";
    this.cycleActive = false;
    this.cyclePlaying = false;
    this.cycleTime = 0;
    this.followCycle = true;
    this.angle = "45°";
    this.angleTween = null;
    this.focus = null;
    this.mat = null;
    this.cut = false;
    this.pins = false;
    this.turntable = false;
    this.userOrbit = false;
    this.interacting = false;
    this.lastInput = performance.now();
    this.dialGoal = 0;
    this.dirty = true;
    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    const r = this.renderer;
    r.setClearColor(0xf2f1eb, 0);
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.96;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.transmissionResolutionScale = 0.8;
    this.canvas = r.domElement;
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute(
      "aria-label",
      "PIGLO 3D viewer. Use arrow keys to orbit and plus or minus to zoom.",
    );
    host.prepend(this.canvas);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.06, 120);
    const env = new RoomEnvironment();
    const gen = new THREE.PMREMGenerator(r);
    const tex = gen.fromScene(env, 0.035);
    this.scene.environment = tex.texture;
    this.scene.environmentIntensity = 0.77;
    gen.dispose();
    env.dispose();
    const key = new THREE.DirectionalLight(0xfff2dd, 1.7);
    key.position.set(-4, 7, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, {
      left: -6,
      right: 6,
      top: 6,
      bottom: -6,
      near: 0.1,
      far: 28,
    });
    key.shadow.normalBias = 0.018;
    key.shadow.bias = -0.0003;
    key.shadow.radius = 4;
    const fill = new THREE.DirectionalLight(0xeaf4ff, 0.8);
    fill.position.set(4, 3, -4);
    this.scene.add(
      key,
      fill,
      new THREE.HemisphereLight(0xfffcf4, 0x757065, 0.23),
    );
    this.shadow = makeShadow();
    this.scene.add(this.shadow);
    this.floor = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100),
      new THREE.ShadowMaterial({ opacity: 0.07 }),
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -0.018;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);
    this.controls = new OrbitControls(this.camera, this.canvas);
    const c = this.controls;
    c.enablePan = false;
    c.enableDamping = true;
    c.dampingFactor = 0.14;
    c.rotateSpeed = 0.7;
    c.zoomSpeed = 0.78;
    c.minDistance = 2;
    c.maxDistance = 42;
    c.minPolarAngle = 0.005;
    c.maxPolarAngle = Math.PI * 0.49;
    c.autoRotateSpeed = 0.42;
    this.camera.position.set(-4, 4.3, 7);
    c.target.set(0, 1.25, 0);
    c.update();
    c.addEventListener("change", () => {
      this.dirty = true;
    });
    c.addEventListener("start", () => {
      this.interacting = true;
      this.followCycle = false;
      this.lastInput = performance.now();
      this.angleTween = null;
    });
    c.addEventListener("end", () => {
      this.interacting = false;
      this.lastInput = performance.now();
    });
    this.ray = new THREE.Raycaster();
    this.pointer = null;
    this.canvas.addEventListener("pointerdown", (e) => {
      this.pointer = { x: e.clientX, y: e.clientY, orbit: false };
    });
    this.canvas.addEventListener("pointermove", (e) => {
      if (
        this.pointer &&
        !this.pointer.orbit &&
        Math.hypot(e.clientX - this.pointer.x, e.clientY - this.pointer.y) > 4
      ) {
        this.pointer.orbit = true;
        this.userOrbit = true;
        cb.orbit();
      }
    });
    this.canvas.addEventListener("pointercancel", () => (this.pointer = null));
    this.canvas.addEventListener("pointerup", (e) => {
      if (this.pointer && !this.pointer.orbit && e.isPrimary && e.button === 0)
        this.pick(e);
      this.pointer = null;
    });
    this.canvas.addEventListener(
      "wheel",
      () => {
        this.lastInput = performance.now();
        this.angleTween = null;
      },
      { passive: true },
    );
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      cb.error();
    });
    this.canvas.addEventListener("keydown", (e) => {
      if (["+", "=", "-"].includes(e.key)) {
        e.preventDefault();
        this.zoom(e.key === "-" ? 1.2 : 0.84);
        return;
      }
      if (!e.key.startsWith("Arrow")) return;
      e.preventDefault();
      const s = new THREE.Spherical().setFromVector3(
        this.camera.position.clone().sub(c.target),
      );
      if (e.key === "ArrowLeft") s.theta -= 0.14;
      if (e.key === "ArrowRight") s.theta += 0.14;
      if (e.key === "ArrowUp") s.phi -= 0.12;
      if (e.key === "ArrowDown") s.phi += 0.12;
      s.phi = clamp(s.phi, c.minPolarAngle, c.maxPolarAngle);
      this.userOrbit = true;
      this.angleTween = null;
      this.lastInput = performance.now();
      this.camera.position.copy(c.target).add(V().setFromSpherical(s));
      c.update();
      cb.orbit();
    });
    this.labelLayer = host.querySelector("#labels");
    this.lines = document.createElementNS(ns, "svg");
    this.lines.classList.add("leader-lines");
    this.lines.setAttribute("aria-hidden", "true");
    this.labelLayer.append(this.lines);
    for (const [index, part] of [...parts, ...assemblyParts].entries()) {
      const pin = document.createElement("button");
      pin.className = "pin";
      pin.textContent = "+";
      pin.dataset.hotspot = part.id;
      pin.setAttribute("aria-label", "Inspect " + part.name);
      const label = document.createElement("button");
      label.className = "leader";
      label.dataset.hotspot = part.id;
      label.innerHTML = `<strong>${part.name}</strong><small>${part.material}</small><small class="function">${part.role}</small>`;
      const line = document.createElementNS(ns, "polyline"),
        dot = document.createElementNS(ns, "circle");
      dot.setAttribute("r", "2.5");
      this.lines.append(line, dot);
      this.labelLayer.append(pin, label);
      pin.hidden = label.hidden = true;
      this.labels.set(part.id, { pin, label, line, dot, index });
      this.setLine({ line, dot }, false);
    }
    this.onScreen = true;
    new IntersectionObserver((es) => {
      this.onScreen = es[0].isIntersecting;
    }).observe(host);
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
  }
  resize() {
    this.dirty = true;
    const { width: w, height: h } = this.host.getBoundingClientRect();
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.root) this.reframe(true);
  }
  async load() {
    const gltf = await new GLTFLoader().loadAsync("./models/piglo.glb");
    this.root = gltf.scene.getObjectByName("PIGLO_ROOT");
    if (!this.root) throw Error("Missing PIGLO_ROOT");
    this.scene.add(gltf.scene);
    this.root.updateWorldMatrix(true, true);
    for (const [name, offset] of Object.entries(stack)) {
      const node = this.root.getObjectByName(name);
      if (!node) throw Error("Missing component " + name);
      this.groups.set(name, {
        node,
        rest: node.position.clone(),
        offset: V(...offset),
        start: offset[3],
      });
      if (anchors[name])
        this.anchors.set(name, this.surfaceAnchor(node, anchors[name]));
      node.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.userData.part = name;
        const m = obj.material;
        obj.castShadow = !m.transmission;
        obj.receiveShadow = !m.transmission;
        if (m.name.startsWith("WATER_")) obj.renderOrder = 2;
        if (m.name === "PP_Reservoir") obj.renderOrder = 3;
        if (this.mats.has(m)) return;
        // Nested transmissive surfaces cannot sample each other in WebGL's screen-space pass.
        // Keep the thick PC surface refractive and render the liquid and inner vessels in alpha order.
        if (m.name === "PC_Window") {
          m.thickness = 0.055;
          m.roughness = 0.045;
          m.transparent = true;
          m.opacity = 0.32;
          m.depthWrite = false;
          m.envMapIntensity = 0.87;
        }
        if (
          [
            "PP_Reservoir",
            "PP_Collector",
            "PP_Wash_wall",
            "WATER_Clear",
            "WATER_Wash",
          ].includes(m.name)
        ) {
          m.transmission = 0;
          m.transparent = true;
          m.opacity = m.name.startsWith("WATER_")
            ? m.name === "WATER_Clear"
              ? 0.37
              : 0.32
            : m.name === "PP_Collector"
              ? 0.34
              : 0.19;
          m.depthWrite = false;
          m.roughness = m.name.startsWith("WATER_") ? 0.13 : 0.23;
          if (m.name === "WATER_Clear") m.color.set("#b2cdcb");
        }
        this.mats.set(m, {
          original: m.color.clone(),
          target: m.color.clone(),
          emission: m.emissive.clone(),
          strength: m.emissiveIntensity,
        });
      });
    }
    this.cycleAsset = new CleaningCycle(this.root);
    this.preset("45°", true);
    this.applyHighlight();
    this.lastTime = performance.now();
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }
  startCycle(color, progress, play) {
    if (!this.cycleAsset) return;
    this.stopCycle();
    this.explode(0, true);
    this.cycleActive = true;
    this.followCycle = true;
    this.cycleAsset.enter();
    this.cycleAsset.setPigment(color);
    this.seekCycle(progress, play);
    this.preset("45°", true);
  }
  stopCycle() {
    if (!this.cycleActive) return;
    this.cyclePlaying = false;
    this.cycleAsset.exit();
    this.cycleActive = false;
    this.cycleTime = 0;
    this.dirty = true;
  }
  seekCycle(progress, play = false) {
    if (!this.cycleActive) return;
    this.cycleTime = clamp(progress, 0, 1);
    this.cyclePlaying = play && this.cycleTime < 1;
    this.cycleAsset.sample(this.cycleTime);
    if (this.followCycle) this.reframe(true);
    this.dirty = true;
    this.cb.cycle(this.cycleTime, this.cyclePlaying);
  }
  pigment(color) {
    if (!this.cycleActive) return;
    this.cycleAsset.setPigment(color);
    this.cycleAsset.sample(this.cycleTime);
    this.dirty = true;
  }
  // Bind the leader to the nearest authored surface vertex once at load time.
  surfaceAnchor(node, target) {
    const desired = V(...target),
      point = V(),
      surface = V();
    let distance = Infinity;
    node.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const positions = mesh.geometry.getAttribute("position");
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
        const squared = point.distanceToSquared(desired);
        if (squared < distance) {
          surface.copy(point);
          distance = squared;
        }
      }
    });
    return node.worldToLocal(surface);
  }
  anchor(id) {
    const group = this.groups.get(id);
    return group.node.localToWorld(this.anchors.get(id).clone());
  }
  pick(e) {
    if (!this.root || this.cycleActive) return;
    const b = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(
      {
        x: (2 * (e.clientX - b.left)) / b.width - 1,
        y: 1 - (2 * (e.clientY - b.top)) / b.height,
      },
      this.camera,
    );
    const groups = [...this.groups.values()]
      .filter((g) => g.node.visible)
      .map((g) => g.node);
    const hit = this.ray
      .intersectObjects(groups, true)
      .find((h) => h.object.isMesh);
    if (!hit) {
      this.cb.blank();
      return;
    }
    const id = hit.object.userData.part;
    if (parts.some((part) => part.id === id) || this.p > 0.08)
      this.cb.select(id);
    else this.cb.blank();
  }
  explode(value, now = false) {
    this.goal = clamp(value, 0, 1);
    this.lastInput = performance.now();
    if (now && this.root) {
      this.p = this.goal;
      this.updateStack();
      this.reframe(true);
    }
  }
  updateStack() {
    this.dirty = true;
    for (const { node, rest, offset, start } of this.groups.values()) {
      node.position
        .copy(rest)
        .addScaledVector(
          offset,
          smooth(clamp((this.p - start) / (1 - start), 0, 1)),
        );
    }
    this.floor.position.y =
      -0.018 - 2.9 * smooth(clamp((this.p - 0.19) / 0.81, 0, 1));
    this.floor.material.opacity = 0.07 * (1 - this.p);
    this.shadow.position.y = this.floor.position.y + 0.008;
    this.shadow.material.opacity = 1 - 0.65 * this.p;
    this.root.updateWorldMatrix(true, true);
    this.cb.progress(this.p);
  }
  internal(on) {
    this.dirty = true;
    this.cut = on;
    for (const key of ["Main_Body", "Top_Cover", "Observation_Window"]) {
      const o = this.groups.get(key);
      if (o) o.node.visible = !on;
    }
  }
  material(key) {
    this.mat = key;
    this.applyHighlight();
  }
  select(id) {
    this.focus = id;
    this.applyHighlight();
    if (id) {
      this.lastInput = performance.now();
      this.userOrbit = false;
      this.setAngle(
        id === "Rotary_Control" || id === "Cleaning_Chamber"
          ? [-0.4, 0.83, 1]
          : [-0.47, 0.3, 1],
      );
    }
  }
  applyHighlight() {
    this.dirty = true;
    if (!this.root) return;
    this.root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      const original = this.mats.get(m);
      if (!original) return;
      // Component highlighting is per mesh so shared materials never light up unrelated parts.
      if (!o.userData.authoredMaterial) o.userData.authoredMaterial = m;
      const base = o.userData.authoredMaterial;
      const enabled = this.focus
        ? o.userData.part === this.focus
        : this.mat && base.name.startsWith(prefixes[this.mat]);
      if (enabled) {
        if (!o.userData.highlightMaterial) {
          const hi = base.clone();
          this.mats.set(hi, {
            ...this.mats.get(base),
            target: this.mats.get(base).target.clone(),
          });
          o.userData.highlightMaterial = hi;
        }
        o.material = o.userData.highlightMaterial;
        o.material.emissive.set("#72b9c4");
        o.material.emissiveIntensity = 0.3;
      } else o.material = base;
    });
  }
  finish(key) {
    this.colorway = key;
    for (const [m, v] of this.mats) {
      if (tint[m.name]) {
        if (key === "black") v.target.set(tint[m.name]);
        else v.target.copy(v.original);
      }
    }
  }
  hotspots(on) {
    this.dirty = true;
    this.pins = on;
  }
  rotate(on) {
    this.turntable = on;
    if (on) this.lastInput = -1e5;
  }
  dial(value) {
    this.dirty = true;
    this.dialGoal = (value * Math.PI * 2) / 3;
    const led = this.root?.getObjectByName("LED_Ring");
    if (led) led.material.emissiveIntensity = 1.2 + value * 0.65;
  }
  zoom(factor) {
    this.followCycle = false;
    this.lastInput = performance.now();
    this.angleTween = null;
    const c = this.controls;
    const dir = this.camera.position.clone().sub(c.target);
    dir.setLength(clamp(dir.length() * factor, c.minDistance, c.maxDistance));
    this.camera.position.copy(c.target).add(dir);
    c.update();
  }
  preset(key, now = false) {
    this.followCycle = true;
    this.angle = key;
    this.userOrbit = false;
    this.lastInput = performance.now();
    this.setAngle(angles[key] || angles["45°"], now);
  }
  setAngle(arr, now = false) {
    this.angleTween = V(...arr).normalize();
    if (now && this.root) {
      this.reframe(true);
      this.controls.update();
      this.angleTween = null;
    }
  }
  distance() {
    const shot = this.cycleActive ? cycleFraming(this.cycleTime) : null;
    const height = shot
      ? Math.max(shot[3], shot[4] / this.camera.aspect)
      : this.focus
        ? Math.max(2.5, 3.55 / this.camera.aspect)
        : Math.max(
            4.25 + 8.45 * this.p,
            (6.24 + 2.4 * this.p) / this.camera.aspect,
          );
    return (
      (0.5 * height) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5))
    );
  }
  reframe(now, alpha = 1) {
    const c = this.controls;
    const current = this.camera.position.clone().sub(c.target);
    const direction = current.clone().normalize();
    const shot = this.cycleActive ? cycleFraming(this.cycleTime) : null;
    const target = shot
      ? V(shot[1], shot[2], 0)
      : this.focus
        ? this.anchor(this.focus)
        : V(0, 1.28 + 0.73 * this.p, 0);
    const t = now ? 1 : alpha;
    c.target.lerp(target, t);
    if (this.angleTween)
      direction.lerp(this.angleTween, now ? 1 : alpha).normalize();
    const length = THREE.MathUtils.lerp(current.length(), this.distance(), t);
    this.camera.position.copy(c.target).addScaledVector(direction, length);
    if (
      this.angleTween &&
      direction.distanceTo(this.angleTween) < 0.0008 &&
      Math.abs(length - this.distance()) < 0.012 &&
      target.distanceTo(c.target) < 0.006
    )
      this.angleTween = null;
  }
  setLine(entry, on) {
    entry.line.style.display = entry.dot.style.display = on ? "" : "none";
  }
  positionLabels() {
    const annotated = this.p > 0.08 || this.cut;
    const cyclePart =
      this.cycleTime < 0.14
        ? "Cleaning_Chamber"
        : this.cycleTime < 0.43
          ? "Wash_Zone"
          : "Sedimentation_Tank";
    const showDefault =
      !this.cycleActive &&
      !this.focus &&
      !this.mat &&
      !this.userOrbit &&
      !this.turntable &&
      !this.pins &&
      !annotated;
    const cols = [[], []];
    const w = this.w,
      h = this.h;
    for (const [id, item] of this.labels) {
      const pos = this.anchor(id).project(this.camera);
      const x = (pos.x + 1) * w * 0.5,
        y = (-pos.y + 1) * h * 0.5;
      const visible =
        this.groups.get(id).node.visible &&
        pos.z > 0 &&
        pos.z < 1 &&
        x > 0 &&
        x < w &&
        y > 0 &&
        y < h;
      const numbered =
        visible &&
        (this.cycleActive
          ? this.w > 590 && (id === cyclePart || id === "Water_Reservoir")
          : annotated && (!this.focus || this.focus === id));
      const def = showDefault && id === "Rotary_Control" && w > 490;
      const hasLabel = numbered || def;
      const pin =
        !this.cycleActive &&
        item.index < parts.length &&
        visible &&
        this.pins &&
        !hasLabel &&
        (!this.focus || this.focus === id);
      item.pin.hidden = !pin;
      item.label.hidden = !hasLabel;
      this.setLine(item, hasLabel);
      if (pin)
        item.pin.style.transform = `translate(${Math.round(x - 12)}px,${Math.round(y - 12)}px)`;
      if (!hasLabel) continue;
      item.label.classList.toggle("default-label", def);
      item.label.querySelector(".function").hidden = def || this.cycleActive;
      item.label.disabled = Boolean(this.cycleActive);
      const side = this.cycleActive
        ? Number(id === "Water_Reservoir")
        : def
          ? 1
          : Number(
              [
                "Rotary_Control",
                "Filtration_Module",
                "Main_Body",
                "Internal_Support",
                "Lower_Agitator",
                "Bottom_Base",
              ].includes(id),
            );
      cols[side].push({ x, y, item, def });
    }
    cols.forEach((col, side) => {
      col.sort((a, b) => a.y - b.y);
      let prev = 14;
      for (const p of col) {
        const box = p.item.label;
        const bh = box.offsetHeight,
          bw = box.offsetWidth;
        p.height = bh;
        p.ly = Math.max(
          prev,
          clamp(p.y - (p.def ? h * 0.16 : bh / 2), 15, h - bh - 29),
        );
        prev = p.ly + bh + 9;
        const gap = Math.min(w * 0.05, 40);
        const rightPad = window.innerWidth > 760 ? 58 : 8;
        p.lx = p.def
          ? Math.min(w - bw - rightPad, p.x + gap)
          : side
            ? w - bw - rightPad
            : Math.max(8, w * 0.055);
      }
      let bottom = h - 29;
      for (const p of [...col].reverse()) {
        p.ly = Math.min(p.ly, bottom - p.height);
        bottom = p.ly - 8;
      }
      for (const { item, x, y, lx, ly, height } of col) {
        item.label.style.transform = `translate(${Math.round(lx)}px,${Math.round(ly)}px)`;
        const end = side ? lx : lx + item.label.offsetWidth;
        const mid = ly + height * 0.5;
        item.line.setAttribute(
          "points",
          `${x},${y} ${end + (side ? -8 : 8)},${mid} ${end},${mid}`,
        );
        item.dot.setAttribute("cx", x);
        item.dot.setAttribute("cy", y);
      }
    });
  }
  frame(time) {
    const elapsed = Math.max(0, (time - this.lastTime) / 1000);
    const dt = Math.min(0.075, elapsed);
    this.lastTime = time;
    if (!this.onScreen || document.hidden) return;
    if (this.cycleActive && this.cyclePlaying) {
      this.seekCycle(
        this.cycleTime + Math.min(0.5, elapsed) / cycleSeconds,
        true,
      );
    }
    const a = reduced ? 1 : 1 - Math.exp(-dt * 7.0);
    let moving = Math.abs(this.goal - this.p) > 0.0001;
    if (moving) {
      this.p = THREE.MathUtils.lerp(
        this.p,
        this.goal,
        reduced ? 1 : 1 - Math.exp(-dt * 3.4),
      );
      if (Math.abs(this.goal - this.p) < 0.001) this.p = this.goal;
      this.updateStack();
    }
    if (!this.interacting && (this.angleTween || moving))
      this.reframe(false, a);
    const c = this.controls;
    c.autoRotate =
      this.turntable &&
      !this.cycleActive &&
      !this.interacting &&
      !this.focus &&
      !this.angleTween &&
      time - this.lastInput > 3500;
    c.update(dt);
    for (const [m, v] of this.mats) {
      if (m.color.equals(v.target)) continue;
      this.dirty = true;
      m.color.lerp(v.target, a);
      if (
        Math.abs(m.color.r - v.target.r) +
          Math.abs(m.color.g - v.target.g) +
          Math.abs(m.color.b - v.target.b) <
        0.0005
      )
        m.color.copy(v.target);
    }
    const rotor = this.groups.get("Rotary_Control").node;
    if (Math.abs(rotor.rotation.y - this.dialGoal) > 0.001) {
      rotor.rotation.y = THREE.MathUtils.lerp(
        rotor.rotation.y,
        this.dialGoal,
        a,
      );
      this.dirty = true;
    }
    if (this.dirty) {
      this.renderer.render(this.scene, this.camera);
      this.positionLabels();
      this.dirty = false;
    }
  }
}
