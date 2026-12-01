import * as THREE from "three";

const TAU = Math.PI * 2;
const BORE_X = -1.28;
const DRAWER_PIVOT = new THREE.Vector3(BORE_X - 0.75, 0.475, 0);
const WASTE_X = -4.05;
const UP = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;

function fraction(t, from, to) {
  return clamp((t - from) / (to - from), 0, 1);
}

function ease(t, from, to) {
  const f = fraction(t, from, to);
  return f * f * (3 - 2 * f);
}

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function mesh(parent, name, geometry, material) {
  const object = new THREE.Mesh(geometry, material);
  object.name = name;
  parent.add(object);
  return object;
}

function turn(parent, name, profile, material, depth = 1) {
  const geometry = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    72,
  );
  const object = mesh(parent, name, geometry, material);
  object.scale.z = depth;
  object.castShadow = !material.transparent;
  return object;
}

function woodMap() {
  const width = 128,
    height = 256;
  const data = new Uint8Array(width * height * 4);
  const random = seededRandom(11);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = (TAU * x) / width;
      const bend =
        0.6 * Math.sin(0.017 * y + a) + 0.22 * Math.cos(0.041 * y - a);
      const stripe =
        Math.sin(a * 14 + bend) + 0.64 * Math.sin(a * 31 + 2.7 * bend);
      const light = stripe * 6 + 4 * Math.cos(a * 4 + bend) + 4 * random();
      const i = 4 * (y * width + x);
      data.set([111 + light, 64 + 0.8 * light, 36 + 0.48 * light, 255], i);
    }
  }
  const map = new THREE.DataTexture(data, width, height);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

function tuft(brush, pigment, load) {
  // Each tapered filament has its own asymmetric tip, curvature and natural strand colour.
  const random = seededRandom(159);
  const positions = [],
    colors = [],
    mask = [],
    indices = [];
  const straw = new THREE.Color("#d0a16b"),
    rootBrown = new THREE.Color("#714a2f");
  const shade = new THREE.Color();
  const sides = 5,
    segments = 11;
  for (let i = 0; i < 320; i++) {
    const a = i * 2.399963229728653;
    const r = Math.sqrt((i + 0.4) / 320);
    const tipY = 0.006 + r * r * 0.085 + 0.022 * random();
    const length = 0.48 - tipY;
    const stray = 0.008 * random();
    const thickness = 0.0065 + 0.0025 * random();
    const strandTone = random(),
      paintLine = 0.24 + random() * 0.12;
    const index = positions.length / 3;
    for (let j = 0; j <= segments; j++) {
      const f = j / segments,
        y = tipY + length * f;
      const width =
        0.016 +
        0.1 * Math.sin((0.96 * Math.PI * f) / 2) +
        0.04 * Math.sin(Math.PI * f);
      const curl = a + (1 - f) * (0.12 * Math.sin(a * 3) + 0.07);
      const dx = -0.048 * (1 - f) ** 2 + Math.cos(curl) * r * width;
      const dz =
        Math.sin(curl) * r * width * 0.74 + stray * Math.sin(Math.PI * f);
      const rad = thickness * (0.09 + 0.91 * Math.min(1, f * 6 + 0.08));
      shade
        .copy(straw)
        .lerp(rootBrown, 0.23 + 0.48 * strandTone + 0.16 * (1 - f));
      for (let k = 0; k < sides; k++) {
        const theta = (TAU * k) / sides;
        positions.push(
          dx + rad * Math.cos(theta),
          y,
          dz + rad * Math.sin(theta),
        );
        colors.push(shade.r, shade.g, shade.b);
        mask.push(1 - ease(y, paintLine - 0.09, paintLine + 0.05));
        if (j === segments) continue;
        const m = index + j * sides + k;
        const n = index + j * sides + ((k + 1) % sides);
        indices.push(m, m + sides, n, n, m + sides, n + sides);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("paintMask", new THREE.Float32BufferAttribute(mask, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.48,
    clearcoat: 0.32,
    clearcoatRoughness: 0.2,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.cycleTint = { value: pigment };
    shader.uniforms.cyclePaint = load;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float paintMask; varying float vPaintMask;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvPaintMask = paintMask;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 cycleTint; uniform float cyclePaint; varying float vPaintMask;",
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, cycleTint * (0.76 + 0.7 * diffuseColor.r), vPaintMask * cyclePaint);",
      );
  };
  mesh(brush, "Sable_filaments", geometry, material).castShadow = true;
}

function buildBrush(pigment, load) {
  const group = new THREE.Group();
  group.name = "Studio_round_brush";
  const wood = new THREE.MeshPhysicalMaterial({
    map: woodMap(),
    roughness: 0.37,
    clearcoat: 0.54,
    clearcoatRoughness: 0.26,
  });
  const nickel = new THREE.MeshStandardMaterial({
    color: 0xd4cfbf,
    metalness: 0.96,
    roughness: 0.23,
  });
  const crimp = new THREE.MeshStandardMaterial({
    color: 0x908a78,
    metalness: 0.91,
    roughness: 0.32,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc5a778,
    metalness: 0.9,
    roughness: 0.24,
  });
  turn(
    group,
    "Lacquered_walnut_handle",
    [
      [0, 0.79],
      [0.081, 0.79],
      [0.079, 0.91],
      [0.077, 1.08],
      [0.082, 1.3],
      [0.078, 1.55],
      [0.066, 1.89],
      [0.045, 2.2],
      [0.027, 2.355],
      [0.016, 2.39],
      [0, 2.398],
    ],
    wood,
  );
  turn(
    group,
    "Nickel_brush_ferrule",
    [
      [0.105, 0.432],
      [0.115, 0.432],
      [0.121, 0.442],
      [0.12, 0.467],
      [0.111, 0.552],
      [0.095, 0.655],
      [0.088, 0.755],
      [0.088, 0.835],
      [0.082, 0.85],
      [0.078, 0.849],
    ],
    nickel,
    0.8,
  );
  [0.739, 0.757, 0.811].forEach((y) =>
    turn(
      group,
      "Rolled_crimp",
      [
        [0.086, y],
        [0.09, y + 0.003],
        [0.09, y + 0.008],
        [0.086, y + 0.012],
      ],
      crimp,
      0.82,
    ),
  );
  [0.904, 0.931].forEach((y) =>
    turn(
      group,
      "Handle_pinstripe",
      [
        [0.079, y],
        [0.08, y + 0.003],
        [0.08, y + 0.009],
        [0.079, y + 0.012],
      ],
      brass,
    ),
  );
  tuft(group, pigment, load);
  return group;
}

function buildCup() {
  const group = new THREE.Group();
  group.name = "Removable_waste_cup";
  const smoked = new THREE.MeshPhysicalMaterial({
    color: 0xaebeb8,
    metalness: 0.08,
    roughness: 0.17,
    clearcoat: 0.65,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0x99988d,
    roughness: 0.24,
    metalness: 0.88,
  });
  const foot = new THREE.MeshStandardMaterial({
    color: 0x67685e,
    roughness: 0.66,
  });
  turn(
    group,
    "Glass_cup_wall",
    [
      [0, 0.056],
      [0.292, 0.056],
      [0.33, 0.069],
      [0.346, 0.091],
      [0.405, 0.501],
      [0.405, 0.552],
      [0.396, 0.563],
      [0.376, 0.56],
      [0.369, 0.545],
      [0.315, 0.133],
      [0.302, 0.116],
      [0, 0.116],
    ],
    smoked,
  ).renderOrder = 5;
  turn(
    group,
    "Cup_rolled_rim",
    [
      [0.39, 0.544],
      [0.407, 0.545],
      [0.412, 0.554],
      [0.41, 0.563],
      [0.401, 0.569],
      [0.386, 0.568],
      [0.38, 0.56],
      [0.384, 0.55],
      [0.39, 0.544],
    ],
    trim,
  );
  turn(
    group,
    "Cup_foot",
    [
      [0, 0.021],
      [0.292, 0.021],
      [0.31, 0.032],
      [0.31, 0.058],
      [0.301, 0.073],
      [0.282, 0.076],
      [0, 0.076],
    ],
    foot,
  );
  return group;
}

function cloudField(pigment) {
  // Billboards form a bounded volumetric concentration field. Their centres advect in 3D.
  const count = 52;
  const geo = new THREE.InstancedBufferGeometry().copy(
    new THREE.PlaneGeometry(1, 1),
  );
  const centers = new THREE.InstancedBufferAttribute(
    new Float32Array(count * 3),
    3,
  );
  const details = new THREE.InstancedBufferAttribute(
    new Float32Array(count * 4),
    4,
  );
  centers.setUsage(THREE.DynamicDrawUsage);
  details.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("cloudCenter", centers);
  geo.setAttribute("cloudInfo", details);
  geo.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    uniforms: { ink: { value: pigment } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 cloudCenter;
      attribute vec4 cloudInfo;
      varying vec2 vPatchCoords;
      varying vec3 vLocalPoint;
      varying float density;
      varying float seed;
      void main(){
        vPatchCoords = uv * 2.0 - 1.0; density = cloudInfo.z; seed = cloudInfo.w;
        vec4 center = modelViewMatrix * vec4(cloudCenter,1.0);
        vec3 offset = vec3(position.xy * cloudInfo.xy, 0.0);
        center.xyz += offset;
        vLocalPoint = cloudCenter + vec3(dot(modelViewMatrix[0].xyz, offset),
          dot(modelViewMatrix[1].xyz, offset), dot(modelViewMatrix[2].xyz, offset));
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform vec3 ink;
      varying vec2 vPatchCoords;
      varying vec3 vLocalPoint;
      varying float density;
      varying float seed;
      float hash(vec2 p) {return fract(sin(dot(p,vec2(23.7,73.2))) * 15731.731);}
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 p=vPatchCoords * 2.5 + seed;
        float n=.54*noise(p)+.30*noise(p*2.18+8.1)+.16*noise(p*4.4);
        float r=length(vPatchCoords)+(0.55-n)*.55;
        float a=(1.0-smoothstep(.25,1.,r))*(.35+n*.65)*density;
        float radius = length(vLocalPoint.xz - vec2(-1.28, 0.0));
        a *= 1.0 - smoothstep(.70, .755, radius);
        a *= 1.0 - smoothstep(1.24, 1.273, vLocalPoint.y);
        a *= smoothstep(.57 + .19 * radius, .61 + .19 * radius, vLocalPoint.y);
        if(a<.002) discard;
        gl_FragColor=vec4(ink*(.82+.26*n),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const cloud = new THREE.Mesh(geo, material);
  cloud.name = "Advected_pigment";
  // Composite the local dye over the bulk liquid and behind the observation vessel.
  cloud.renderOrder = 2.5;
  cloud.frustumCulled = false;
  return { cloud, count, centers, details };
}

function grainSeeds(count) {
  const random = seededRandom(82743);
  return Array.from({ length: count }, () => {
    const angle = random() * TAU,
      r = Math.sqrt(random());
    const landing = random() * TAU,
      cupR = Math.sqrt(random()) * 0.27;
    return {
      angle,
      spread: r,
      shade: random(),
      rate: random(),
      radius: 0.013 + random() ** 2 * 0.024,
      release: 0.149 + 0.219 * random(),
      settle: 0.431 + 0.08 * random(),
      deposited: 0.578 + 0.115 * random(),
      pileX: 0.52 * r * Math.cos(angle),
      pileZ: 0.48 * r * Math.sin(angle),
      height: 0.313 + 0.065 * (1 - r) + 0.032 * random() * (1 - r),
      slide: 0.85 + 0.028 * random(),
      spill: 0.888 + 0.025 * random(),
      impact: 0.922 + 0.019 * random(),
      cupX: cupR * Math.cos(landing),
      cupZ: cupR * Math.sin(landing),
      cupY: 0.13 + 0.045 * random() * (1 - cupR / 0.28),
    };
  });
}

function motionState(node) {
  return {
    node,
    position: node.position.clone(),
    quaternion: node.quaternion.clone(),
    scale: node.scale.clone(),
  };
}

export class CleaningCycle {
  constructor(root) {
    this.root = root;
    this.active = false;
    this.progress = 0;
    this.pigment = new THREE.Color("#345b99");
    this.load = { value: 1 };
    this.group = new THREE.Group();
    this.group.name = "Cleaning_cycle_display";
    this.brush = buildBrush(this.pigment, this.load);
    this.cup = buildCup();
    this.clouds = cloudField(this.pigment);
    this.seeds = grainSeeds(370);
    this.solid = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.76,
        flatShading: true,
      }),
      this.seeds.length,
    );
    this.solid.name = "Pigment_flakes";
    this.solid.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.solid.frustumCulled = false;
    this.group.add(this.brush, this.cup, this.clouds.cloud, this.solid);
    this.dummy = new THREE.Object3D();
    this.drawerTransform = new THREE.Matrix4();
    this.drawerAngle = new THREE.Quaternion();
    this.scratch = new THREE.Vector3();
    this.point = new THREE.Vector3();
    this.setPigment("#345b99");
  }

  setPigment(hex) {
    this.pigment.set(hex);
    const color = new THREE.Color();
    this.grainColors = this.seeds.map((p, i) => {
      color.copy(this.pigment).multiplyScalar(0.52 + p.shade * 0.92);
      this.solid.setColorAt(i, color);
      return color.clone();
    });
    this.solid.instanceColor.needsUpdate = true;
    if (this.active) this.sample(this.progress);
  }

  enter() {
    if (this.active) return;
    const drawer = this.root.getObjectByName("Sedimentation_Tank");
    const agitator = this.root.getObjectByName("Lower_Agitator");
    const zone = this.root.getObjectByName("Wash_Zone");
    if (!drawer || !agitator || !zone)
      throw new Error(
        "The cleaning cycle needs the wash-zone edition of the PIGLO model.",
      );
    this.active = true;
    this.drawer = motionState(drawer);
    this.rotor = motionState(agitator);
    this.root.updateWorldMatrix(true, true);
    this.rootToDrawerParent = drawer.parent.matrixWorld
      .clone()
      .invert()
      .multiply(this.root.matrixWorld);
    this.drawerRest = this.root.matrixWorld
      .clone()
      .invert()
      .multiply(drawer.matrixWorld);
    this.drawLocal = new THREE.Matrix4();
    this.wash = [];
    this.hidden = [];
    const clones = new Map();
    this.root.traverse((o) => {
      if (/^(Settled_PIGMENT|Reservoir_trace_)/.test(o.name)) {
        this.hidden.push([o, o.visible]);
        o.visible = false;
      }
    });
    zone.traverse((o) => {
      if (!o.isMesh || o.material.name !== "WATER_Wash") return;
      const original = o.material;
      if (!clones.has(original)) clones.set(original, original.clone());
      this.wash.push({ object: o, original, material: clones.get(original) });
      o.material = clones.get(original);
    });
    this.root.add(this.group);
    this.sample(0);
  }

  sample(progress) {
    if (!this.active) return;
    const p = (this.progress = clamp(progress, 0, 1));
    const insert = ease(p, 0, 0.14),
      cleaning = ease(p, 0.137, 0.192) * (1 - ease(p, 0.398, 0.46));
    this.brush.position.set(
      BORE_X +
        0.17 * (1 - insert) +
        0.046 * cleaning * Math.cos(TAU * p * 13) +
        0.47 * ease(p, 0.536, 0.61),
      mix(2.58, 0.987, insert) +
        0.012 * cleaning * Math.sin(p * TAU * 17) +
        1.61 * ease(p, 0.435, 0.532) +
        3.35 * ease(p, 0.557, 0.625),
      0.02 + 0.038 * cleaning * Math.sin(TAU * p * 13),
    );
    this.brush.rotation.set(
      0.045 + 0.022 * cleaning * Math.cos(p * TAU * 9),
      p * cleaning * 4,
      -0.145 + 0.098 * insert - 0.11 * ease(p, 0.5, 0.59),
    );
    this.brush.visible = p < 0.625;
    this.load.value = 1 - 0.993 * ease(p, 0.152, 0.414);
    // Smooth spin-up and spin-down with an analytic angle, so a seek never loses revolutions.
    const spin = (f) => {
      const q = fraction(p, f, f + 0.039);
      return p > f + 0.039
        ? p - f - 0.0195
        : 0.039 * (q * q * q - 0.5 * q * q * q * q);
    };
    this.rotor.node.quaternion
      .copy(this.rotor.quaternion)
      .multiply(
        this.drawerAngle.setFromAxisAngle(
          UP,
          TAU * 22 * (spin(0.142) - spin(0.409)),
        ),
      );
    this.wash.forEach(({ material, original }) => {
      const tint = ease(p, 0.161, 0.386) * (1 - ease(p, 0.436, 0.681));
      material.color.copy(original.color).lerp(this.pigment, 0.77 * tint);
      material.opacity = mix(
        original.opacity,
        Math.max(original.opacity, 0.59),
        tint,
      );
    });

    const pull = ease(p, 0.7, 0.779) * (1 - ease(p, 0.962, 1));
    const lift = ease(p, 0.766, 0.835) * (1 - ease(p, 0.944, 0.967));
    const tilt = 1.61 * ease(p, 0.835, 0.908) * (1 - ease(p, 0.937, 0.953));
    this.drawerAngle.setFromAxisAngle(Z_AXIS, tilt);
    this.scratch
      .copy(DRAWER_PIVOT)
      .applyQuaternion(this.drawerAngle)
      .multiplyScalar(-1)
      .add(DRAWER_PIVOT);
    this.scratch.x -= 1.85 * pull;
    this.scratch.y += 0.65 * lift;
    this.drawerTransform
      .makeRotationFromQuaternion(this.drawerAngle)
      .setPosition(this.scratch);
    this.drawLocal
      .copy(this.rootToDrawerParent)
      .multiply(this.drawerTransform)
      .multiply(this.drawerRest)
      .decompose(
        this.drawer.node.position,
        this.drawer.node.quaternion,
        this.drawer.node.scale,
      );

    const arrival = ease(p, 0.673, 0.809);
    this.cup.visible = p > 0.672;
    this.cup.scale.setScalar(ease(p, 0.672, 0.711));
    this.cup.position.set(
      WASTE_X - 0.22 * (1 - arrival) - 0.17 * ease(p, 0.959, 1),
      0,
      -1.43 * (1 - arrival) + 0.05,
    );
    this.drawClouds(p);
    this.drawGrains(p);
  }

  drawClouds(t) {
    const { cloud, centers, details, count } = this.clouds;
    cloud.visible = t > 0.148 && t < 0.665;
    if (!cloud.visible) return;
    for (let i = 0; i < count; i++) {
      const p = this.seeds[i];
      const emission = 0.15 + 0.194 * (i / (count - 1));
      const age = Math.max(0, t - emission);
      const out = ease(age, 0, 0.13);
      const r = 0.03 + (0.26 + 0.31 * p.spread) * out;
      const a = (TAU * (i % 3)) / 3 + 22 * age + 0.17 * Math.sin(p.angle);
      const sink = ease(t, 0.431, 0.64);
      const drawR = r * (1 - 0.72 * sink);
      centers.setXYZ(
        i,
        BORE_X + Math.cos(a) * drawR,
        1.031 +
          0.123 * Math.sin(a * 0.8 + p.angle) * out -
          sink * (0.35 + 0.08 * p.spread),
        Math.sin(a) * drawR,
      );
      const alpha =
        0.58 *
        ease(age, 0, 0.031) *
        (1 - ease(t, 0.442 + 0.075 * p.rate, 0.61 + 0.051 * p.rate));
      details.setXYZW(
        i,
        0.165 + 0.39 * out,
        0.122 + 0.205 * out,
        alpha,
        i * 0.77 + age * 0.85,
      );
    }
    centers.needsUpdate = details.needsUpdate = true;
  }

  drawGrains(t) {
    const point = this.point,
      o = this.dummy;
    const cup = this.cup.position;
    let visible = 0;
    for (let i = 0; i < this.seeds.length; i++) {
      const p = this.seeds[i];
      // Compact active instances, preserving their individual hue even when scrubbed backward.
      if (t < p.release) continue;
      const mixing = fraction(t, p.release, p.settle);
      const settle = fraction(t, p.settle, p.deposited);
      const a = p.angle + mix(0, 6.8 + 2 * p.rate, mixing) + 2.1 * settle;
      const r = 0.029 + (0.27 + 0.37 * p.spread) * ease(mixing, 0, 0.81);
      const suspendedY =
        1.03 + 0.131 * Math.sin(a + p.rate * 6) * ease(mixing, 0, 0.51);
      let rolling = 0;
      if (t < p.deposited) {
        if (settle < 0.69) {
          const drain = ease(settle, 0.02, 0.69);
          const radius = r * (1 - 0.94 * drain);
          point.set(
            BORE_X + Math.cos(a) * radius,
            mix(suspendedY, 0.51, drain),
            Math.sin(a) * radius,
          );
        } else {
          const intoTray = ease(settle, 0.69, 1);
          point.set(
            BORE_X + mix(Math.cos(a) * r * 0.06, p.pileX, intoTray),
            mix(0.51, p.height, intoTray),
            mix(Math.sin(a) * r * 0.06, p.pileZ, intoTray),
          );
        }
        rolling = 4 * mixing + 2 * settle;
      } else if (t <= p.spill) {
        const slide = ease(t, p.slide, p.spill);
        point
          .set(
            BORE_X + mix(p.pileX, -0.768, slide),
            mix(p.height, 0.472, slide),
            mix(p.pileZ, 0.09 * Math.sin(p.angle), slide),
          )
          .applyMatrix4(this.drawerTransform);
        rolling = 6 + 4 * slide;
      } else {
        const flight = fraction(t, p.spill, p.impact);
        // The lip is the tilt pivot; its release location stays fixed throughout pouring.
        // Gravity accelerates the vertical fall. The same flake remains on the cup floor.
        const lipX = BORE_X - 0.75 - 1.85,
          lipY = 0.475 + 0.65;
        point.set(
          mix(lipX, cup.x + p.cupX, flight),
          mix(lipY, p.cupY, flight * flight),
          mix(0.09 * Math.sin(p.angle), cup.z + p.cupZ, flight),
        );
        rolling = 10 + flight * 6;
      }
      // Fine pigment is suspended in the moving liquid, then collects into visible flocs.
      const scale =
        p.radius *
        mix(0.31, 1, ease(t, p.settle - 0.02, p.deposited - 0.04)) *
        ease(t, p.release, p.release + 0.011);
      o.position.copy(point);
      o.rotation.set(
        p.angle + 0.36 * rolling,
        p.rate * TAU + rolling * 0.57,
        (t > p.deposited && t <= p.spill ? this.drawer.node.rotation.z : 0) +
          0.12 * rolling,
      );
      o.scale.set(
        scale,
        scale * (0.28 + 0.27 * p.rate),
        scale * (0.59 + 0.35 * p.shade),
      );
      o.updateMatrix();
      this.solid.setMatrixAt(visible, o.matrix);
      this.solid.setColorAt(visible, this.grainColors[i]);
      visible++;
    }
    this.solid.count = visible;
    this.solid.instanceMatrix.needsUpdate =
      this.solid.instanceColor.needsUpdate = true;
  }

  exit() {
    if (!this.active) return;
    this.active = false;
    this.group.removeFromParent();
    for (const [o, visible] of this.hidden) o.visible = visible;
    for (const state of [this.drawer, this.rotor]) {
      state.node.position.copy(state.position);
      state.node.quaternion.copy(state.quaternion);
      state.node.scale.copy(state.scale);
    }
    const clones = new Set();
    for (const { object, original, material } of this.wash) {
      object.material = original;
      clones.add(material);
    }
    clones.forEach((m) => m.dispose());
    this.root.updateWorldMatrix(true, true);
  }
}
