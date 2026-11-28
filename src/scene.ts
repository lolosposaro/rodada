// Low-poly ride: a rider (Lolo) on one of 5 bikes, rolling down a road. Speed drives the road, wheels, tuck,
// speed lines and FOV; the outfit and weather drive the rider's clothes, sky and rain.
// Bikes are side silhouettes extruded to a width (prism) — cheap, readable, flat-shaded.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { BikeId, Outfit } from './advice';

type V3 = THREE.Vector3;
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const Y = v(0, 1, 0);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const rad = THREE.MathUtils.degToRad;
const mat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, ...o });

const M = {
  black: mat('#1a1a1a', { roughness: 0.5 }),
  gloss: mat('#151515', { roughness: 0.25, metalness: 0.3 }),
  tire: mat('#121212', { roughness: 0.95 }),
  rim: mat('#3c3836', { metalness: 0.6, roughness: 0.4 }),
  chrome: mat('#d5c4a1', { metalness: 1, roughness: 0.2 }),
  engine: mat('#665c54', { metalness: 0.5, roughness: 0.5 }),
  seat: mat('#282828', { roughness: 0.9 }),
  leather: mat('#5a3a22', { roughness: 0.8 }),
  alu: mat('#a89984', { metalness: 0.8, roughness: 0.35 }),
  glass: new THREE.MeshStandardMaterial({ color: '#83a598', transparent: true, opacity: 0.35, roughness: 0.1 }),
  light: new THREE.MeshBasicMaterial({ color: '#fbf1c7' }),
  tail: new THREE.MeshBasicMaterial({ color: '#fb4934' }),
  violet: mat('#6b2f8f', { roughness: 0.35, metalness: 0.3 }), // Lolo's Pulsar
  orange: mat('#d65d0e', { roughness: 0.35, metalness: 0.3 }),
  burgundy: mat('#6b1f1f', { roughness: 0.3, metalness: 0.3 }),
  rimDark: mat('#2a2a2a', { metalness: 0.6, roughness: 0.35 }),
  spoke: mat('#d8d2c4', { metalness: 0.25, roughness: 0.35 }), // light: full metal reads dark without an env map
  spring: mat('#d79921', { metalness: 0.4, roughness: 0.4 }),
  battery: mat('#3a4651', { roughness: 0.6 }),
  mint: mat('#9fd0bd', { roughness: 0.3, metalness: 0.2 }), // retro Vespa
  sand: mat('#d5c4a1', { roughness: 0.5 }),
  green: mat('#79740e', { roughness: 0.5 }),
  // rider
  skin: mat('#c8956d'),
  helmet: mat('#111111', { roughness: 0.35, metalness: 0.1 }),
  visor: mat('#2f6fd0', { roughness: 0.1, metalness: 0.9, emissive: '#0b2a5a' }),
  jMoto: mat('#1c1c1c', { roughness: 0.6 }),
  jPanel: mat('#3c3836', { roughness: 0.6 }),
  jReflect: mat('#a89984', { roughness: 0.3, metalness: 0.4 }),
  fleece: mat('#7c6f64', { roughness: 1 }),
  jBrown: mat('#7a4a28', { roughness: 0.9 }),
  jBrownDark: mat('#5a3519', { roughness: 0.9 }),
  jNavy: mat('#1f3a6b', { roughness: 0.55 }),   // rompevientos: azul y blanco (nada de rojo)
  jWhite: mat('#e8e4d8', { roughness: 0.55 }),
  teeWhite: mat('#f0ede4', { roughness: 0.9 }),
  teeBlack: mat('#202020', { roughness: 0.9 }),
  // Brasil 2006 joke kit
  bYellow: mat('#f7d117', { roughness: 0.6 }),
  bGreen: mat('#1e8a3a', { roughness: 0.6 }),
  bBlue: mat('#1f4fa8', { roughness: 0.7 }),
  flopSole: mat('#1e8a3a', { roughness: 0.8 }),
  shirt: new THREE.MeshStandardMaterial({ map: plaid(), flatShading: true, roughness: 0.9, side: THREE.DoubleSide }),
  stripe: mat('#ebdbb2', { roughness: 0.5 }),
  jeanBlack: mat('#232323', { roughness: 0.95 }),
  jeanBlue: mat('#7da3c4', { roughness: 0.95 }),
  shorts: mat('#8f7f5c', { roughness: 0.95 }),
  sneaker: mat('#ebebeb', { roughness: 0.6 }),
  sole: mat('#7c6f64'),
  boot: mat('#191919', { roughness: 0.7 }),
};

/** Mesh helpers */
function mesh(g: THREE.BufferGeometry, m: THREE.Material, p?: V3): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  if (p) o.position.copy(p);
  o.castShadow = true;
  return o;
}
const box = (w: number, h: number, d: number, m: THREE.Material, p: V3) =>
  mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.3), m, p);
/** One Chaikin pass: cuts every corner once -> rounder but still low poly. */
function chaikin(p: [number, number][]): [number, number][] {
  return p.flatMap(([ax, ay], i) => {
    const [bx, by] = p[(i + 1) % p.length];
    return [[ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]] as [number, number][];
  });
}
/** Shirt number, green on transparent. */
function numberTex(n: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1e8a3a';
  g.font = 'bold 44px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(n, 32, 34);
  return new THREE.CanvasTexture(c);
}
/** Thin brown shirt, faint check. */
function plaid(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7a4f2a'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = 'rgba(40,20,8,.3)'; g.fillRect(0, 10, 32, 8); g.fillRect(10, 0, 8, 32);
  g.fillStyle = 'rgba(235,219,178,.15)'; g.fillRect(0, 26, 32, 2); g.fillRect(26, 0, 2, 32);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  t.magFilter = THREE.NearestFilter;
  return t;
}
/** Side silhouette (x forward, y up) extruded `w` wide, centered on z. */
function prism(pts: [number, number][], w: number, m: THREE.Material, z = 0): THREE.Mesh {
  const bev = Math.min(0.03, w * 0.22);
  const shape = new THREE.Shape((pts.length > 3 ? chaikin(chaikin(pts)) : pts).map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.002, w - 2 * bev), bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 3 });
  g.translate(0, 0, z - w / 2 + bev);
  return mesh(g, m);
}
/** Capsule from a to b (rounded ends hide the joints). */
function limb(a: V3, b: V3, r: number, m: THREE.Material, r2 = r): THREE.Mesh {
  const d = b.clone().sub(a);
  const o = mesh(new THREE.CapsuleGeometry((r + r2) / 2, Math.max(0.001, d.length()), 2, 7), m, a.clone().add(b).multiplyScalar(0.5));
  o.quaternion.setFromUnitVectors(Y, d.normalize());
  return o;
}
/** Two-bone IK: joint between a and b with segment lengths l1, l2, bending toward `bend`. */
export function ik(a: V3, b: V3, l1: number, l2: number, bend: V3): V3 {
  const ab = b.clone().sub(a);
  const d = clamp(ab.length(), 0.01, (l1 + l2) * 0.999);
  const dir = ab.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const perp = bend.clone().sub(dir.clone().multiplyScalar(bend.dot(dir))).normalize();
  return a.clone().add(dir.multiplyScalar(x)).add(perp.multiplyScalar(h));
}

interface Bike {
  rR: number; rF: number; wb: number;
  seat: V3; bars: V3; pegs: V3; // rider contact points (z = half width)
  lean: number; tuck: number;  // torso lean (deg) and extra lean at high speed
  knobby?: boolean; fat?: boolean;
  wire?: boolean; rim: THREE.Material; // wire = spoked wheels, rim = rim/spoke colour
  body: (g: THREE.Group, rx: number, fx: number) => void; // rx/fx = rear/front axle x
}

function fork(g: THREE.Group, axle: V3, top: V3, r = 0.022, m: THREE.Material = M.chrome) {
  for (const s of [-1, 1]) g.add(limb(axle.clone().setZ(s * 0.08), top.clone().setZ(s * 0.08), r, m));
}
function bars(g: THREE.Group, p: V3, clampTo: V3) {
  g.add(limb(v(p.x, p.y, -p.z), v(p.x, p.y, p.z), 0.014, M.black));
  g.add(limb(clampTo, v(p.x, p.y, 0), 0.02, M.black));
}

/** Thin rod a -> b (spokes, rails). */
function rod(a: V3, b: V3, r: number, m: THREE.Material): THREE.Mesh {
  const d = b.clone().sub(a);
  const o = mesh(new THREE.CylinderGeometry(r, r, d.length(), 5), m, a.clone().add(b).multiplyScalar(0.5));
  o.quaternion.setFromUnitVectors(Y, d.normalize());
  return o;
}
const along = (a: V3, b: V3) => new THREE.Quaternion().setFromUnitVectors(Y, b.clone().sub(a).normalize());
/** Finned cylinder + head: the piston's barrel, so the engine reads as an engine. */
function cylinder(g: THREE.Group, a: V3, b: V3, r: number) {
  g.add(limb(a, b, r * 0.8, M.engine));
  const q = along(a, b);
  for (let i = 1; i <= 4; i++) {
    const f = mesh(new THREE.CylinderGeometry(r, r, 0.014, 10), M.alu, a.clone().lerp(b, i / 5));
    f.quaternion.copy(q);
    g.add(f);
  }
  const head = mesh(new RoundedBoxGeometry(r * 2.1, r * 1.1, r * 2.1, 2, r * 0.3), M.chrome, b);
  head.quaternion.copy(q);
  g.add(head);
}
/** Shock absorber from a (bottom) to b (top): rod, body and a coil spring. */
function shock(g: THREE.Group, a: V3, b: V3, z = 0) {
  a = a.clone().setZ(z); b = b.clone().setZ(z);
  g.add(rod(a, b, 0.013, M.chrome));
  g.add(limb(b.clone().lerp(a, 0.45), b, 0.024, M.black));
  const q = along(a, b).multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), Math.PI / 2));
  for (let i = 0; i < 7; i++) {
    const c = mesh(new THREE.TorusGeometry(0.032, 0.008, 4, 10), M.spring, a.clone().lerp(b, 0.1 + i * 0.1));
    c.quaternion.copy(q);
    g.add(c);
  }
}
function battery(g: THREE.Group, p: V3) {
  g.add(box(0.13, 0.12, 0.17, M.battery, p));
  for (const [z, m] of [[-0.045, M.tail], [0.045, M.black]] as const) g.add(mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.03, 6), m, p.clone().add(v(0, 0.07, z))));
}
/** Round chrome air-cleaner cover on the right side (V-twins). */
function airCleaner(g: THREE.Group, p: V3) {
  const o = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 14), M.chrome, p);
  o.rotation.x = Math.PI / 2;
  g.add(o);
}

const BIKES: Record<BikeId, Bike> = {
  // Bajaj Pulsar NS125 FI: naked street, angular tank with shrouds, stepped seat, belly exhaust, upswept tail.
  pulsar: {
    rR: 0.3, rF: 0.29, wb: 1.35, seat: v(-0.22, 0.88), bars: v(0.45, 0.99, 0.33), pegs: v(-0.17, 0.4, 0.17), lean: 26, tuck: 22, rim: M.rimDark,
    body(g, rx, fx) {
      g.add(prism([[-0.05, 0.8], [0.3, 0.97], [0.44, 0.93], [0.4, 0.7], [0.05, 0.64]], 0.42, M.gloss));
      for (const s of [-1, 1]) g.add(prism([[0.1, 0.7], [0.42, 0.91], [0.54, 0.72], [0.3, 0.53]], 0.05, M.violet, s * 0.21));
      g.add(prism([[-0.53, 0.9], [-0.28, 0.875], [-0.02, 0.84], [-0.02, 0.73], [-0.5, 0.76]], 0.32, M.seat));
      g.add(prism([[-0.78, 0.96], [-0.5, 0.88], [-0.3, 0.8], [-0.35, 0.73], [-0.72, 0.84]], 0.18, M.gloss));
      g.add(box(0.03, 0.03, 0.12, M.tail, v(-0.79, 0.94)));
      g.add(box(0.44, 0.28, 0.3, M.engine, v(0.02, 0.42)));
      cylinder(g, v(0.12, 0.54), v(0.27, 0.67), 0.075);
      g.add(limb(v(0.33, 0.62, 0.05), v(0.24, 0.27, 0.07), 0.022, M.chrome)); // header into the belly pipe
      g.add(prism([[-0.2, 0.3], [0.22, 0.32], [0.2, 0.2], [-0.24, 0.21]], 0.2, M.black));
      for (const s of [-1, 1]) g.add(limb(v(rx, 0.3, s * 0.1), v(-0.1, 0.42, s * 0.1), 0.032, M.engine));
      shock(g, v(-0.28, 0.36), v(-0.2, 0.75));
      battery(g, v(-0.42, 0.66));
      for (const s of [-1, 1]) {
        g.add(limb(v(-0.15, 0.62, s * 0.13), v(0.47, 0.9, s * 0.1), 0.016, M.violet)); // trellis upper rail
        g.add(limb(v(-0.15, 0.62, s * 0.13), v(-0.75, 0.88, s * 0.08), 0.014, M.violet)); // subframe
        g.add(limb(v(-0.2, 0.45, s * 0.14), v(-0.15, 0.62, s * 0.13), 0.018, M.violet));
      }
      g.add(limb(v(-0.2, 0.45, 0.14), v(0.45, 0.88, 0.14), 0.018, M.violet));
      g.add(limb(v(-0.2, 0.45, -0.14), v(0.45, 0.88, -0.14), 0.018, M.violet));
      fork(g, v(fx, 0.29), v(0.5, 0.98), 0.025, M.violet);
      g.add(prism([[0.56, 0.96], [0.7, 0.9], [0.68, 0.76], [0.56, 0.8]], 0.2, M.gloss));
      g.add(box(0.02, 0.06, 0.12, M.light, v(0.69, 0.84)));
      bars(g, this.bars, v(0.5, 0.98));
    },
  },
  // Chopper: long raked fork, skinny front wheel, peanut tank, solo seat, V-twin, ape hangers, forward controls.
  custom: {
    rR: 0.33, rF: 0.34, wb: 1.75, seat: v(-0.28, 0.66), bars: v(0.22, 1.28, 0.36), pegs: v(0.45, 0.38, 0.22), lean: -2, tuck: 4, fat: true, wire: true, rim: M.spoke,
    body(g, rx, fx) {
      g.add(prism([[-0.05, 0.76], [0.15, 0.89], [0.42, 0.89], [0.5, 0.8], [0.4, 0.69], [0, 0.67]], 0.3, M.orange));
      g.add(prism([[-0.53, 0.65], [-0.15, 0.7], [-0.03, 0.64], [-0.1, 0.55], [-0.45, 0.55]], 0.34, M.leather));
      g.add(prism([[rx - 0.15, 0.45], [rx - 0.05, 0.66], [rx + 0.25, 0.7], [rx + 0.35, 0.62], [rx + 0.1, 0.6], [rx - 0.05, 0.42]], 0.24, M.orange));
      cylinder(g, v(-0.05, 0.36), v(-0.14, 0.63), 0.08);
      cylinder(g, v(0.1, 0.36), v(0.21, 0.63), 0.08);
      g.add(box(0.42, 0.2, 0.24, M.engine, v(0.02, 0.3)));
      airCleaner(g, v(0.03, 0.5, 0.13));
      battery(g, v(-0.33, 0.46));
      for (const s of [-1, 1]) shock(g, v(rx + 0.06, 0.36), v(-0.47, 0.62), s * 0.16);
      g.add(limb(v(0.48, 0.86), v(0.27, 0.22), 0.026, M.black)); // downtube
      for (const s of [-1, 1]) g.add(limb(v(0.27, 0.21, s * 0.09), v(rx, 0.33, s * 0.09), 0.022, M.black));
      for (const s of [-1, 1]) g.add(limb(v(0.1, 0.34, s * 0.16), v(rx - 0.2, 0.28, s * 0.18), 0.03, M.chrome));
      g.add(limb(v(rx, 0.33), v(0.45, 0.76), 0.03, M.black));
      fork(g, v(fx, 0.34), v(0.5, 0.92), 0.022);
      g.add(mesh(new THREE.SphereGeometry(0.07, 7, 5), M.chrome, v(0.6, 0.92)));
      g.add(box(0.02, 0.05, 0.08, M.light, v(0.67, 0.92)));
      bars(g, this.bars, v(0.5, 0.95));
      for (const s of [-1, 1]) g.add(limb(v(0.5, 0.95, s * 0.12), v(0.22, 1.28, s * 0.36), 0.014, M.chrome));
    },
  },
  // Touring cruiser: batwing fairing, big tank, two-up seat, saddlebags, V-twin, floorboards.
  harley: {
    rR: 0.33, rF: 0.33, wb: 1.62, seat: v(-0.26, 0.8), bars: v(0.28, 1.06, 0.34), pegs: v(0.25, 0.37, 0.24), lean: 4, tuck: 4, fat: true, wire: true, rim: M.spoke,
    body(g, rx, fx) {
      g.add(prism([[-0.1, 0.8], [0.4, 0.93], [0.47, 0.8], [-0.05, 0.68]], 0.5, M.burgundy));
      g.add(prism([[-0.72, 0.83], [-0.48, 0.79], [-0.08, 0.77], [-0.1, 0.66], [-0.7, 0.69]], 0.42, M.seat));
      for (const s of [-1, 1]) g.add(prism([[rx - 0.15, 0.4], [rx - 0.15, 0.72], [rx + 0.4, 0.72], [rx + 0.45, 0.45]], 0.2, M.burgundy, s * 0.27));
      g.add(prism([[rx - 0.15, 0.55], [rx - 0.05, 0.75], [rx + 0.45, 0.74], [rx + 0.4, 0.55]], 0.3, M.burgundy));
      cylinder(g, v(-0.05, 0.38), v(-0.15, 0.64), 0.09);
      cylinder(g, v(0.12, 0.38), v(0.24, 0.64), 0.09);
      g.add(box(0.47, 0.22, 0.28, M.engine, v(0.03, 0.32)));
      airCleaner(g, v(0.04, 0.52, 0.15));
      battery(g, v(-0.3, 0.56));
      for (const s of [-1, 1]) shock(g, v(rx + 0.1, 0.36), v(-0.4, 0.62), s * 0.19);
      g.add(limb(v(0.46, 0.86), v(0.3, 0.22), 0.03, M.black));
      for (const s of [-1, 1]) {
        g.add(limb(v(0.1, 0.3, s * 0.17), v(rx - 0.25, 0.32, s * 0.24), 0.04, M.chrome));
        g.add(box(0.3, 0.02, 0.12, M.black, v(0.25, 0.35, s * 0.24)));
      }
      fork(g, v(fx, 0.33), v(0.48, 0.92), 0.03);
      g.add(prism([[0.42, 0.86], [0.66, 0.88], [0.72, 1.02], [0.58, 1.18], [0.4, 1.06]], 0.7, M.burgundy));
      g.add(prism([[0.58, 1.18], [0.5, 1.4], [0.46, 1.4], [0.48, 1.14]], 0.5, M.glass));
      g.add(box(0.02, 0.1, 0.16, M.light, v(0.72, 0.94)));
      bars(g, this.bars, v(0.48, 0.95));
    },
  },
  // Adventure: tall, 21" front, beak + fairing, windscreen, big tank, alu panniers, crash bars.
  adventure: {
    rR: 0.34, rF: 0.37, wb: 1.55, seat: v(-0.2, 1.0), bars: v(0.38, 1.2, 0.4), pegs: v(-0.05, 0.48, 0.18), lean: 8, tuck: 12, knobby: true, wire: true, rim: M.spoke,
    body(g, rx, fx) {
      g.add(prism([[-0.1, 0.96], [0.35, 1.07], [0.47, 0.96], [0.3, 0.7], [-0.05, 0.74]], 0.52, M.sand));
      g.add(prism([[-0.64, 1.01], [-0.03, 0.975], [-0.05, 0.86], [-0.62, 0.89]], 0.36, M.seat));
      g.add(box(0.36, 0.04, 0.32, M.alu, v(-0.58, 0.95)));
      for (const s of [-1, 1]) g.add(box(0.45, 0.38, 0.18, M.alu, v(-0.5, 0.68, s * 0.3)));
      g.add(box(0.42, 0.32, 0.3, M.engine, v(0.05, 0.5)));
      cylinder(g, v(0.14, 0.62), v(0.25, 0.73), 0.08);
      g.add(box(0.05, 0.28, 0.32, M.black, v(0.37, 0.56))); // radiator
      shock(g, v(-0.3, 0.42), v(-0.18, 0.88));
      battery(g, v(-0.44, 0.8));
      for (const s of [-1, 1]) {
        g.add(limb(v(0.5, 1.02, s * 0.1), v(-0.08, 0.74, s * 0.14), 0.02, M.black));
        g.add(limb(v(-0.08, 0.74, s * 0.14), v(-0.08, 0.46, s * 0.12), 0.02, M.black));
        g.add(limb(v(-0.08, 0.74, s * 0.14), v(-0.78, 0.92, s * 0.12), 0.016, M.black));
      }
      for (const s of [-1, 1]) g.add(limb(v(0.3, 0.75, s * 0.2), v(0.28, 0.35, s * 0.24), 0.018, M.black));
      g.add(limb(v(rx, 0.34), v(0, 0.5), 0.035, M.alu));
      fork(g, v(fx, 0.37), v(0.5, 1.08), 0.03, M.black);
      g.add(prism([[0.5, 0.98], [0.74, 0.84], [0.8, 0.82], [0.68, 1.06], [0.54, 1.22], [0.44, 1.04]], 0.36, M.sand));
      g.add(prism([[0.54, 1.22], [0.46, 1.48], [0.42, 1.47], [0.46, 1.2]], 0.36, M.glass));
      g.add(box(0.02, 0.06, 0.18, M.light, v(0.71, 1.0)));
      g.add(prism([[rx - 0.15, 0.9], [rx + 0.2, 0.95], [rx + 0.2, 0.9]], 0.12, M.black));
      bars(g, this.bars, v(0.5, 1.1));
    },
  },
  // Enduro: tall and slim, knobbies, high front fender, number plate, long flat seat, high pipe.
  enduro: {
    rR: 0.37, rF: 0.4, wb: 1.48, seat: v(-0.15, 1.05), bars: v(0.42, 1.22, 0.4), pegs: v(0, 0.5, 0.17), lean: 12, tuck: 10, knobby: true, wire: true, rim: M.spoke,
    body(g, rx, fx) {
      g.add(prism([[-0.05, 0.99], [0.35, 1.03], [0.46, 0.8], [0.1, 0.72]], 0.38, M.green));
      g.add(prism([[-0.8, 1.07], [0.12, 1.035], [0.1, 0.94], [-0.78, 0.97]], 0.27, M.seat));
      g.add(prism([[-0.92, 1.08], [-0.6, 1.02], [-0.6, 0.98], [-0.9, 1.04]], 0.16, M.green));
      g.add(box(0.3, 0.3, 0.22, M.engine, v(0.08, 0.55)));
      cylinder(g, v(0.1, 0.66), v(0.17, 0.76), 0.07);
      g.add(box(0.05, 0.24, 0.3, M.black, v(0.34, 0.72))); // radiator
      shock(g, v(-0.22, 0.5), v(-0.12, 0.93));
      battery(g, v(-0.38, 0.86));
      g.add(limb(v(0.5, 1.08), v(-0.02, 0.72), 0.024, M.alu));
      g.add(limb(v(-0.02, 0.72), v(-0.02, 0.45), 0.022, M.alu));
      g.add(limb(v(-0.02, 0.8), v(-0.75, 1.0), 0.016, M.alu));
      g.add(limb(v(rx, 0.37), v(0.0, 0.55), 0.03, M.alu));
      g.add(limb(v(0.15, 0.6, 0.12), v(-0.55, 0.92, 0.14), 0.035, M.alu));
      fork(g, v(fx, 0.4), v(0.5, 1.12), 0.032, M.black);
      g.add(prism([[0.5, 0.92], [0.95, 0.88], [0.92, 0.83], [0.55, 0.86]], 0.14, M.green));
      g.add(prism([[0.52, 1.18], [0.62, 1.12], [0.6, 0.94], [0.5, 0.98]], 0.22, M.sand));
      bars(g, this.bars, v(0.5, 1.12));
    },
  },
  // Retro Vespa (PX-like: 1.26 m wheelbase, 10" wheels): steel body with bulging side cowls, legshield,
  // flat floor, headset with round light, round front fender, single-sided front arm. Feet on the floor.
  vespa: {
    rR: 0.215, rF: 0.215, wb: 1.26, seat: v(-0.36, 0.86), bars: v(0.4, 1.04, 0.3), pegs: v(0.16, 0.3, 0.12), lean: -2, tuck: 6, rim: M.spoke,
    body(g, rx, fx) {
      g.add(prism([[-0.86, 0.56], [-0.76, 0.74], [-0.45, 0.8], [-0.1, 0.78], [-0.02, 0.6], [-0.1, 0.3], [-0.42, 0.42], [-0.74, 0.36]], 0.34, M.mint));
      for (const s of [-1, 1]) { // side cowls: engine (right) and glovebox (left)
        const c = mesh(new THREE.SphereGeometry(1, 12, 8), M.mint, v(-0.47, 0.5, s * 0.15));
        c.scale.set(0.34, 0.2, 0.12);
        g.add(c);
      }
      g.add(prism([[-0.74, 0.86], [-0.1, 0.86], [-0.08, 0.78], [-0.74, 0.78]], 0.3, M.seat));
      g.add(box(0.56, 0.06, 0.36, M.mint, v(0.12, 0.25))); // floorboard
      for (const z of [-0.08, 0, 0.08]) g.add(box(0.5, 0.012, 0.02, M.black, v(0.12, 0.285, z))); // rubber strips
      g.add(prism([[0.36, 0.22], [0.47, 0.24], [0.52, 0.86], [0.46, 0.99], [0.39, 0.94]], 0.5, M.mint)); // legshield
      g.add(prism([[0.5, 0.56], [0.56, 0.6], [0.55, 0.76], [0.51, 0.8]], 0.08, M.chrome)); // horn cast
      g.add(limb(v(fx, 0.215, 0.08), v(0.5, 0.8, 0.08), 0.03, M.black)); // single-sided arm
      g.add(prism([[0.44, 0.42], [0.62, 0.5], [0.8, 0.42], [0.77, 0.36], [0.62, 0.43], [0.47, 0.37]], 0.16, M.mint)); // front fender
      const head = mesh(new THREE.SphereGeometry(1, 12, 8), M.mint, v(0.47, 1.03));
      head.scale.set(0.12, 0.07, 0.17);
      g.add(head);
      const lamp = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 14), M.light, v(0.585, 1.04));
      lamp.rotation.z = Math.PI / 2;
      g.add(lamp);
      g.add(box(0.03, 0.04, 0.1, M.tail, v(-0.86, 0.66)));
      g.add(box(0.3, 0.14, 0.14, M.engine, v(-0.42, 0.23, -0.04)));
      g.add(limb(v(-0.3, 0.2, -0.14), v(-0.78, 0.24, -0.16), 0.04, M.chrome)); // muffler
      shock(g, v(rx + 0.1, 0.22), v(-0.36, 0.46), 0.12);
      bars(g, this.bars, v(0.47, 1.03));
    },
  },
};

function wheel(r: number, b: Pick<Bike, 'knobby' | 'fat' | 'wire' | 'rim'>): THREE.Group {
  const g = new THREE.Group();
  const tube = b.fat ? 0.075 : b.knobby ? 0.06 : 0.055;
  g.add(mesh(new THREE.TorusGeometry(r - tube, tube, b.knobby ? 5 : 7, b.knobby ? 22 : 18), M.tire));
  const rr = r - tube * 1.75; // rim is a ring, not a disc: you see through the wheel
  g.add(mesh(new THREE.TorusGeometry(rr, 0.02, 5, 24), b.rim));
  const hub = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.13, 10), M.alu);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  const disc = mesh(new THREE.CylinderGeometry(r * 0.36, r * 0.36, 0.008, 18), M.alu, v(0, 0, -0.07)); // brake disc, far side
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  if (b.wire) { // laced: spokes alternate sides of the hub and cross
    const n = 28;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2, side = i % 2 ? 1 : -1, u = t + side * 0.28;
      g.add(rod(v(Math.cos(t) * 0.04, Math.sin(t) * 0.04, side * 0.05), v(Math.cos(u) * rr, Math.sin(u) * rr), 0.005, M.spoke));
    }
  } else for (let i = 0; i < 5; i++) { // cast: 5 spokes make the spin visible
    const s = box(0.03, rr, 0.04, b.rim, v(0, 0));
    s.geometry.translate(0, rr / 2, 0);
    s.rotation.z = (i / 5) * Math.PI * 2;
    g.add(s);
  }
  return g;
}

function buildBike(id: BikeId): { g: THREE.Group; wheels: [THREE.Group, number][] } {
  const b = BIKES[id];
  const g = new THREE.Group();
  const rx = -b.wb / 2, fx = b.wb / 2;
  const wr = wheel(b.rR, b), wf = wheel(b.rF, { ...b, fat: false });
  wr.position.set(rx, b.rR, 0);
  wf.position.set(fx, b.rF, 0);
  g.add(wr, wf);
  b.body(g, rx, fx);
  return { g, wheels: [[wr, b.rR], [wf, b.rF]] };
}

/** The rider. Contact points come from the bike; the torso leans more with speed.
 *  Open-shirt panels go in userData.flaps so the render loop can flap them with the wind. */
function buildRider(id: BikeId, o: Outfit, speed: number): THREE.Group {
  const b = BIKES[id];
  const g = new THREE.Group();
  const add = (m: THREE.Object3D) => g.add(m);
  const flaps: THREE.Object3D[] = [];
  g.userData.flaps = flaps;
  const a = rad(b.lean + clamp((speed - 50) / 90, 0, 1) * b.tuck);
  const spine = v(Math.sin(a), Math.cos(a));
  const hip = b.seat.clone().add(v(0, 0.07));
  const chest = hip.clone().add(spine.clone().multiplyScalar(0.5));
  const q = new THREE.Quaternion().setFromUnitVectors(Y, spine);
  const along = (t: number) => hip.clone().add(spine.clone().multiplyScalar(t));

  const short = o.jacket === 'camisa' || o.jacket === 'remera' || o.jacket === 'brasil'; // short sleeves, bare forearms
  const top = { marron: M.jBrown, 'moto-forro': M.jMoto, moto: M.jMoto, rompevientos: M.jNavy, camisa: M.teeWhite, remera: M.teeBlack, brasil: M.bYellow }[o.jacket];
  const sleeveMat = o.jacket === 'camisa' ? M.shirt : top;
  const puff = o.jacket === 'marron' ? 1.18 : o.jacket === 'brasil' ? 1.12 : o.jacket === 'moto-forro' ? 1.06 : short ? 0.92 : 1;
  const sleeveR = 0.055 * puff;
  const pants = { 'jean-negro': M.jeanBlack, 'jean-celeste': M.jeanBlue, bermudas: M.shorts, 'short-futbol': M.bBlue }[o.pants];
  const legR = o.pants === 'jean-negro' ? 0.072 : 0.064; // jean negro = ancho

  // torso: capsule squashed front-back, along the spine
  const torso = mesh(new THREE.CapsuleGeometry(0.2, 0.22, 3, 10), top, along(0.27));
  torso.quaternion.copy(q);
  torso.scale.set(0.68 * puff, 1, puff);
  add(torso);
  const band = (t: number, h: number, m: THREE.Material, grow = 1.05) => {
    const p = mesh(new THREE.CylinderGeometry(0.2, 0.2, h, 10), m, along(t));
    p.quaternion.copy(q);
    p.scale.set(0.68 * puff * grow, 1, puff * grow);
    add(p);
  };
  if (o.jacket === 'marron') [0.12, 0.27, 0.42].forEach(t => band(t, 0.025, M.jBrownDark));
  if (o.jacket === 'moto' || o.jacket === 'moto-forro') { band(0.33, 0.03, M.jReflect, 1.03); band(0.05, 0.08, M.jPanel); }
  if (o.jacket === 'rompevientos') { band(0.3, 0.12, M.jWhite, 1.03); band(0.03, 0.06, M.jWhite); }
  if (o.jacket === 'moto-forro' || o.jacket === 'marron') {
    const collar = mesh(new THREE.TorusGeometry(0.09, 0.035, 6, 10), M.fleece, chest.clone().add(spine.clone().multiplyScalar(0.05)));
    collar.quaternion.setFromUnitVectors(v(0, 0, 1), spine);
    add(collar);
  }
  if (o.jacket === 'brasil') {
    const collar = mesh(new THREE.TorusGeometry(0.085, 0.022, 6, 12), M.bGreen, chest.clone().add(spine.clone().multiplyScalar(0.03)));
    collar.quaternion.setFromUnitVectors(v(0, 0, 1), spine);
    add(collar);
    band(-0.02, 0.04, M.bGreen);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: numberTex('10'), transparent: true }));
    num.position.copy(hip).add(spine.clone().multiplyScalar(0.33)).add(v(-Math.cos(a), Math.sin(a)).multiplyScalar(0.2 * 0.68 * puff + 0.004));
    num.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(Y, -Math.PI / 2));
    add(num);
  }
  if (o.jacket === 'camisa') {
    // open, loose shirt: 2 front panels + back, hinged at the shoulders (torso frame: x front, y spine, z side)
    const frame = new THREE.Group();
    frame.position.copy(hip);
    frame.quaternion.copy(q);
    add(frame);
    // each panel is a slice of a loose shell around the torso, so it drapes instead of sticking out like a board
    const panel = (x: number, z: number, t0: number, tl: number, side: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.55, z);
      const p = mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.56, 12, 1, true, t0, tl), M.shirt, v(-x, -0.27, -z));
      p.scale.set(0.68 * puff * 1.15, 1, puff * 1.1);
      pivot.add(p);
      pivot.userData = { side, phase: Math.random() * 6 };
      frame.add(pivot);
      flaps.push(pivot);
    };
    for (const s of [-1, 1]) {
      panel(0.13, s * 0.12, s > 0 ? 0.2 : Math.PI / 2 + 0.3, 1.07, s);
      const collar = mesh(new RoundedBoxGeometry(0.014, 0.07, 0.08, 1, 0.006), M.shirt, v(0.11, 0.53, s * 0.075)); // open collar
      collar.rotation.set(-s * 0.5, -s * 0.6, 0);
      frame.add(collar);
    }
    panel(-0.135, 0, Math.PI, Math.PI, 0);
  }
  // pelvis
  const pelvis = mesh(new THREE.SphereGeometry(1, 8, 6), pants, hip);
  pelvis.scale.set(0.15, 0.09, 0.17);
  add(pelvis);

  for (const s of [-1, 1]) {
    // arms: shoulder -> elbow -> hand on the grip
    const sh = chest.clone().add(v(0, 0, s * 0.2 * puff));
    const hand = b.bars.clone().setZ(s * b.bars.z);
    const elbow = ik(sh, hand, 0.33, 0.32, v(-0.3, -1, s * 0.9));
    if (short) {
      const mid = sh.clone().lerp(elbow, 0.55);
      add(limb(sh, mid, sleeveR * (o.jacket === 'camisa' ? 1.25 : o.jacket === 'brasil' ? 1.4 : 1.05), sleeveMat));
      if (o.jacket === 'brasil') add(limb(sh.clone().lerp(elbow, 0.5), mid, sleeveR * 1.45, M.bGreen)); // green cuff
      add(limb(mid, elbow, 0.04, M.skin));
      add(limb(elbow, hand, 0.036, M.skin));
    } else {
      add(limb(sh, elbow, sleeveR, top));
      add(limb(elbow, hand, sleeveR * 0.9, top));
    }
    if (o.jacket === 'rompevientos') {
      const off = v(0, 0, s * sleeveR * 0.95);
      add(limb(sh.clone().add(off), elbow.clone().add(off), 0.012, M.jWhite));
      add(limb(elbow.clone().add(off), hand.clone().add(off), 0.012, M.jWhite));
    }
    add(mesh(new THREE.SphereGeometry(0.045, 8, 6), o.gloves ? M.black : M.skin, hand));
    if (o.jacket === 'moto' || o.jacket === 'moto-forro' || o.jacket === 'marron') {
      add(mesh(new THREE.SphereGeometry(0.075 * puff, 8, 6), o.jacket === 'marron' ? M.jBrown : M.jPanel, sh)); // shoulder armour / puff
    }

    // legs: hip -> knee -> foot on the peg
    const hp = hip.clone().add(v(0.02, 0, s * 0.11));
    const foot = b.pegs.clone().setZ(s * b.pegs.z);
    const knee = ik(hp, foot, 0.46, 0.46, v(1, 0.35, s * 0.3));
    if (o.pants === 'short-futbol') { // short cortito: bare from mid-thigh down
      const hem = hp.clone().lerp(knee, 0.42);
      add(limb(hp, hem, 0.082, pants));
      add(limb(hem, knee, 0.055, M.skin, 0.045));
    } else add(limb(hp, knee, legR, pants, legR * 0.95));
    if (o.pants === 'bermudas' || o.pants === 'short-futbol') add(limb(knee, foot, 0.042, M.skin, 0.05));
    else add(limb(knee, foot, legR * 0.92, pants));
    const shoe = (r: number, m: THREE.Material, y = 0.01) => {
      const p = mesh(new THREE.CapsuleGeometry(r, 0.15, 2, 8), m, foot.clone().add(v(0.05, y, 0)));
      p.rotation.z = Math.PI / 2;
      add(p);
    };
    if (o.shoes === 'chancletas') { // flat sole + bare foot + V strap, so they read as flip-flops
      add(box(0.27, 0.022, 0.1, M.flopSole, foot.clone().add(v(0.05, -0.035, 0))));
      shoe(0.035, M.skin, -0.005);
      const toe = foot.clone().add(v(0.13, -0.01, 0));
      for (const z of [-0.045, 0.045]) add(limb(toe, foot.clone().add(v(0.03, 0.02, z)), 0.008, M.bYellow));
    } else if (o.shoes === 'timberland') {
      shoe(0.062, M.boot);
      add(limb(foot.clone().add(v(0, 0.04)), foot.clone().add(v(-0.01, 0.18)), 0.06, M.boot));
    } else {
      shoe(0.048, M.sneaker, 0.015);
      add(box(0.27, 0.03, 0.105, M.sole, foot.clone().add(v(0.05, -0.03, 0))));
    }
  }

  // neck + helmet (black, blue visor). Head stays upright; it moves forward with the torso.
  const head = chest.clone().add(v(0.06, 0.2));
  add(limb(chest, head, 0.05, o.jacket === 'moto-forro' || o.jacket === 'marron' ? M.fleece : M.skin));
  add(mesh(new THREE.SphereGeometry(0.15, 14, 10), M.helmet, head));
  add(mesh(new THREE.SphereGeometry(0.154, 16, 8, Math.PI - 1.1, 2.2, 0.95, 0.68), M.visor, head));
  add(box(0.07, 0.06, 0.2, M.helmet, head.clone().add(v(0.12, -0.1)))); // chin bar
  return g;
}

/* ---------------- world ---------------- */
export interface RideState { bike: BikeId; speed: number; outfit: Outfit; rainy: boolean; sky: 'clear' | 'cloudy' | 'rain' }

const SKY = { clear: '#6e8f8a', cloudy: '#7c6f64', rain: '#504945' };
const ROAD_W = 7, LANE_Z = 0, ROAD_CZ = -1.75; // bike rides the near lane
const SPAN = 120; // scenery wraps over this length

const TARGET = v(0, 0.85, 0);
const VIEW_DIR = v(3.4, 0.85, 4.3).normalize(); // 3/4 front view
const BASE_FOV = 40;
const FIT_R = 1.9; // m: sphere around bike + rider (+ wheelie) that must stay on screen

/** Camera distance so a sphere of radius r fits both the vertical and horizontal FOV. */
export function fitDistance(r: number, vfovDeg: number, aspect: number): number {
  const v2 = rad(vfovDeg) / 2;
  const h2 = Math.atan(Math.tan(v2) * aspect);
  return r / Math.sin(Math.min(v2, h2));
}

export class RideView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.05, 300);
  private controls: OrbitControls;
  private rig = new THREE.Group();       // bike + rider (bobs)
  private tilt = new THREE.Group();      // pivot on the rear tyre's contact patch, for wheelies
  private inner = new THREE.Group();
  private wheelieT = -1;                 // seconds into the current wheelie, -1 = none
  private bike: THREE.Group | null = null;
  private rider: THREE.Group | null = null;
  private wheels: [THREE.Group, number][] = [];
  private movers: THREE.Object3D[] = []; // scenery that scrolls with speed
  private dashes: THREE.InstancedMesh;
  private lines: THREE.InstancedMesh;
  private rain: THREE.LineSegments;
  private lineMat = new THREE.MeshBasicMaterial({ color: '#ebdbb2', transparent: true, opacity: 0, depthWrite: false });
  private s: RideState | null = null;
  private key = '';
  private dist = 0;
  private clock = new THREE.Clock();
  private dummy = new THREE.Object3D();
  private lineSeed: V3[] = [];

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true }); // throws without WebGL
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    host.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight('#ebdbb2', '#3c3836', 1.1));
    const sun = new THREE.DirectionalLight('#fbf1c7', 2);
    sun.position.set(3, 6, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 15 });
    this.scene.add(sun);

    // ground + road
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat('#5f6b2c', { roughness: 1 }));
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.01;
    this.scene.add(grass);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(400, ROAD_W), mat('#32302f', { roughness: 0.95 }));
    road.rotation.x = -Math.PI / 2;
    road.position.z = ROAD_CZ;
    road.receiveShadow = true;
    this.scene.add(road);
    for (const z of [ROAD_CZ - ROAD_W / 2 + 0.15, ROAD_CZ + ROAD_W / 2 - 0.15]) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(400, 0.1), new THREE.MeshBasicMaterial({ color: '#d5c4a1' }));
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(0, 0.003, z);
      this.scene.add(edge);
    }
    this.dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 0.12), new THREE.MeshBasicMaterial({ color: '#fabd2f' }), 20);
    this.scene.add(this.dashes);

    // scenery: low-poly trees and posts that wrap around
    const trunk = mat('#5a3a22'), leaves = [mat('#79740e'), mat('#98971a'), mat('#427b58')];
    const rnd = mulberry(7);
    for (let i = 0; i < 46; i++) {
      const t = new THREE.Group();
      const h = 1.5 + rnd() * 2.5;
      t.add(mesh(new THREE.CylinderGeometry(0.08, 0.12, h * 0.4, 5), trunk, v(0, h * 0.2)));
      if (i % 3 === 1) { // round tree: stacked low-poly blobs
        const r = 0.6 + rnd() * 0.5;
        t.add(mesh(new THREE.IcosahedronGeometry(r, 0), leaves[i % 3], v(0, h * 0.4 + r * 0.8)));
        t.add(mesh(new THREE.IcosahedronGeometry(r * 0.7, 0), leaves[(i + 1) % 3], v(r * 0.3, h * 0.4 + r * 1.6, 0.1)));
      } else t.add(mesh(new THREE.ConeGeometry(0.5 + rnd() * 0.6, h, 7), leaves[i % 3], v(0, h * 0.4 + h / 2)));
      const near = i % 2 === 0; // near side starts behind the camera (z 4.3) so trees never cover the rider
      t.position.set(-SPAN / 2 + rnd() * SPAN, 0, near ? 7 + rnd() * 10 : ROAD_CZ - ROAD_W / 2 - 3 - rnd() * 18);
      t.rotation.y = rnd() * 6;
      this.movers.push(t);
      this.scene.add(t);
    }
    for (let i = 0; i < 20; i++) {
      const p = box(0.08, 0.8, 0.08, mat('#ebdbb2'), v(-SPAN / 2 + i * (SPAN / 20), 0.4, 2.1));
      p.add(box(0.085, 0.08, 0.085, mat('#fb4934'), v(0, 0.3)));
      this.movers.push(p);
      this.scene.add(p);
    }
    for (let i = 0; i < 9; i++) { // far hills (static)
      const hill = new THREE.Mesh(new THREE.ConeGeometry(14 + rnd() * 12, 6 + rnd() * 8, 5), mat('#504945', { roughness: 1 }));
      hill.position.set(-90 + i * 24, 2, -70 - rnd() * 20);
      this.scene.add(hill);
    }

    // speed lines around the rider
    this.lines = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.012, 0.012), this.lineMat, 50);
    for (let i = 0; i < 50; i++) this.lineSeed.push(v(-8 + rnd() * 16, 0.2 + rnd() * 2.4, -2 + rnd() * 4));
    this.scene.add(this.lines);

    // rain: short slanted segments in a box around the camera target
    const pos = new Float32Array(900 * 6);
    for (let i = 0; i < 900; i++) {
      const x = -10 + rnd() * 20, y = rnd() * 8, z = -8 + rnd() * 12;
      pos.set([x, y, z, x + 0.05, y + 0.35, z], i * 6);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#bdae93', transparent: true, opacity: 0.55 }));
    this.rain.frustumCulled = false;
    this.scene.add(this.rain);

    this.rig.position.z = LANE_Z;
    this.scene.add(this.rig);
    this.rig.add(this.tilt);
    this.tilt.add(this.inner);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 20; // tall phones need ~12 m to fit the bike

    new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false); // false: no inline px size, so the canvas can shrink with the layout
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.frame(this.camera.position.clone().sub(this.controls.target)); // keep the user's angle, refit the distance
    }).observe(host);
    this.recenter();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  /** Pop a ~3 s wheelie (ignored if one is already running or the bike is stopped). */
  wheelie() {
    if (this.wheelieT < 0 && (this.s?.speed ?? 0) > 0) this.wheelieT = 0;
  }

  recenter() {
    this.frame(VIEW_DIR.clone());
  }

  /** Look at the rider from `dir`, as close as possible while the whole bike fits the canvas (any aspect). */
  private frame(dir: V3) {
    if (dir.lengthSq() < 1e-6) dir = VIEW_DIR.clone();
    this.controls.target.copy(TARGET);
    this.camera.position.copy(TARGET).addScaledVector(dir.normalize(), fitDistance(FIT_R, BASE_FOV, this.camera.aspect));
    this.controls.update();
  }

  set(s: RideState) {
    this.s = s;
    const sky = new THREE.Color(SKY[s.sky]);
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky, 25, 110);
    this.rain.visible = s.rainy;
    const key = `${s.bike}|${JSON.stringify(s.outfit)}|${Math.round(s.speed / 5)}`; // posture only changes in 5 km/h steps
    if (key === this.key) return;
    const bikeChanged = !this.key.startsWith(s.bike + '|');
    this.key = key;
    if (bikeChanged) {
      if (this.bike) { this.inner.remove(this.bike); dispose(this.bike); }
      const b = buildBike(s.bike);
      this.bike = b.g;
      this.wheels = b.wheels;
      this.inner.add(this.bike);
      this.tilt.position.x = -BIKES[s.bike].wb / 2;
      this.inner.position.x = BIKES[s.bike].wb / 2;
    }
    if (this.rider) { this.inner.remove(this.rider); dispose(this.rider); }
    this.rider = buildRider(s.bike, s.outfit, s.speed);
    this.inner.add(this.rider);
  }

  private tick() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const kmh = this.s?.speed ?? 0;
    const mps = kmh / 3.6;
    const step = mps * dt;
    this.dist += step;

    for (const [w, r] of this.wheels) w.rotation.z -= step / r;
    for (const m of this.movers) {
      m.position.x -= step;
      if (m.position.x < -SPAN / 2) m.position.x += SPAN;
    }
    for (let i = 0; i < 20; i++) {
      this.dummy.position.set(-30 + i * 6 - (this.dist % 6), 0.004, ROAD_CZ);
      this.dummy.rotation.set(-Math.PI / 2, 0, 0);
      this.dummy.updateMatrix();
      this.dashes.setMatrixAt(i, this.dummy.matrix);
    }
    this.dashes.instanceMatrix.needsUpdate = true;

    // speed lines: fade in from 50 km/h, longer and faster with speed
    const k = clamp((kmh - 50) / 80, 0, 1);
    this.lineMat.opacity = k * 0.55;
    this.lines.visible = k > 0;
    if (k > 0) {
      this.lineSeed.forEach((p, i) => {
        p.x -= step * 1.6;
        if (p.x < -8) p.x += 16;
        this.dummy.position.copy(p);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(0.3 + k * 1.6, 1, 1);
        this.dummy.updateMatrix();
        this.lines.setMatrixAt(i, this.dummy.matrix);
      });
      this.lines.instanceMatrix.needsUpdate = true;
    }
    if (this.rain.visible) {
      this.rain.position.y = -((t * 9) % 8);
      this.rain.rotation.z = -clamp(kmh / 200, 0, 0.6); // rain slants back with speed
    }

    // open shirt: the wind pushes the panels out and back, flapping faster with speed
    const kw = clamp(kmh / 120, 0, 1);
    for (const f of (this.rider?.userData.flaps ?? []) as THREE.Object3D[]) {
      const { side, phase } = f.userData;
      const wob = Math.sin(t * (8 + kmh * 0.18) + phase) * 0.12 * (0.2 + kw);
      if (side) f.rotation.set(-side * (0.12 + 0.75 * kw + wob), 0, -(0.08 + 0.45 * kw) + wob * 0.5);
      else f.rotation.set(0, 0, -(0.1 + 1.0 * kw + wob));
    }

    // wheelie: lift 0.5 s, balance with a wobble, drop 0.4 s
    if (this.wheelieT >= 0) {
      const w = (this.wheelieT += dt), DUR = 3;
      const env = w < 0.5 ? THREE.MathUtils.smoothstep(w, 0, 0.5) : w > DUR - 0.4 ? 1 - THREE.MathUtils.smoothstep(w, DUR - 0.4, DUR) : 1;
      this.tilt.rotation.z = env * (0.48 + Math.sin(w * 4.5) * 0.05);
      if (w >= DUR) { this.wheelieT = -1; this.tilt.rotation.z = 0; }
    }

    // road buzz: tiny bob that grows with speed
    this.rig.position.y = Math.sin(t * 22) * 0.003 * (0.3 + k);
    this.rig.rotation.x = Math.sin(t * 1.3) * 0.006;
    const fov = BASE_FOV + clamp(kmh, 0, 160) * 0.06;
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * 0.1; this.camera.updateProjectionMatrix(); }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

function dispose(o: THREE.Object3D) {
  o.traverse(c => { if (c instanceof THREE.Mesh) c.geometry.dispose(); });
}

/** Small seeded RNG so the scenery is the same on every load. */
function mulberry(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
