import * as THREE from "three";
import { addSurfaceDetail, makeRandom, VoxelBuilder, type Layer } from "./voxel";
import { makeSign, type SignStyle } from "./signs";
import type { Light } from "./effects";

type Sized = Light & { size: number };

export interface World {
  group: THREE.Group;
  bulbs: Light[];
  halos: Sized[];
  pools: Sized[];
  smoke: THREE.Vector3[];
  hitboxes: THREE.Mesh[];
  anchors: Record<string, THREE.Vector3>;
  glowMaterial: THREE.MeshBasicMaterial;
  farMaterials: THREE.MeshStandardMaterial[];
}

const WOOD = [0x8a5a33, 0x9a673c, 0x7c4f2d];
const WOOD_DARK = 0x4e2f1d;
const SNOW = 0xeef3ff;
const SNOW_SHADE = 0xd9e3f7;
const WARM = 0xffc56b;
const BULB_WARM = 0xffcf73;
const FESTIVE = [0xffcf73, 0xff6b5e, 0x6fe0c8, 0xffcf73, 0x7ab8ff, 0xffe7b0];

export function buildWorld(): World {
  const b = new VoxelBuilder();
  const rand = makeRandom(42);
  const group = new THREE.Group();
  const bulbs: Light[] = [];
  const halos: Sized[] = [];
  const pools: Sized[] = [];
  const smoke: THREE.Vector3[] = [];
  const hitboxes: THREE.Mesh[] = [];
  const anchors: Record<string, THREE.Vector3> = {};
  const wires: number[] = [];
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];

  /* ------------------------------ Utilitaires ----------------------------- */

  const sign = (
    x: number, y: number, z: number, w: number, h: number,
    title: string, sub = "", style: SignStyle = {}, rotY = 0,
  ) => {
    const mesh = makeSign(w, h, title, sub, style);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(b.matrix).multiply(new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z));
    group.add(mesh);
  };

  const hit = (id: string, x: number, y: number, z: number, w: number, h: number, d: number, anchorY?: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(b.matrix).multiply(new THREE.Matrix4().makeTranslation(x, y, z));
    mesh.matrixWorld.copy(mesh.matrix);
    mesh.userData.poi = id;
    hitboxes.push(mesh);
    group.add(mesh);
    if (anchorY !== undefined && !anchors[id]) anchors[id] = b.world(x, anchorY, z);
  };

  const bulb = (x: number, y: number, z: number, color = BULB_WARM, halo = 0.7) => {
    const pos = b.world(x, y, z);
    bulbs.push({ pos, color });
    if (halo) halos.push({ pos, color, size: halo });
  };

  const halo = (x: number, y: number, z: number, size: number, color = WARM) =>
    halos.push({ pos: b.world(x, y, z), color, size });

  const pool = (x: number, z: number, size: number, color = 0xffa646, y = 0.36) => {
    const pos = b.world(x, 0, z);
    pos.y = y + pools.length * 0.0004;
    pools.push({ pos, color, size });
  };

  /** Guirlande en chaînette entre deux points (coordonnées locales). */
  const garland = (
    a: [number, number, number], c: [number, number, number],
    sag: number, spacing = 0.55, colors: number[] = [BULB_WARM],
  ) => {
    const A = new THREE.Vector3(...a);
    const C = new THREE.Vector3(...c);
    const n = Math.max(2, Math.round(A.distanceTo(C) / spacing));
    let prev: THREE.Vector3 | null = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = A.clone().lerp(C, t);
      p.y -= Math.sin(Math.PI * t) * sag;
      const w = b.world(p.x, p.y, p.z);
      if (prev) wires.push(prev.x, prev.y, prev.z, w.x, w.y, w.z);
      prev = w;
      bulb(p.x, p.y - 0.1, p.z, colors[i % colors.length], 0.6);
    }
  };

  /* --------------------------------- Sol ---------------------------------- */

  const inAlley = (x: number, z: number) => Math.abs(x) < 3.6 && z > -2 && z < 36;
  const inPlaza = (x: number, z: number) => Math.hypot(x, z + 9) < 9.4;
  const inForecourt = (x: number, z: number) => Math.abs(x) < 20 && z > -26 && z < -15;
  const inParking = (x: number, z: number) => x > 16 && x < 32 && z > 1 && z < 27;
  const inLink = (x: number, z: number) => x > 3 && x <= 16 && z > 13 && z < 16;

  for (let x = -35.5; x < 36; x++) {
    for (let z = -35.5; z < 36; z++) {
      if (inParking(x, z)) {
        b.box(x, 0.02, z, 1, 0.16, 1, 0x3a3f4f);
        if (rand() < 0.07) b.box(x, 0.13, z, 0.7, 0.07, 0.6, SNOW_SHADE, "snow");
      } else if (inForecourt(x, z)) {
        // Dallage sable à bandes grises, comme devant la galerie.
        const stripe = Math.abs(((x + 40) % 8) - 4) < 0.6;
        b.box(x, 0.03, z, 0.98, 0.18, 0.98, stripe ? 0x7d7a78 : 0xcdb391);
      } else if (inPlaza(x, z) || inAlley(x, z) || inLink(x, z)) {
        const ring = inPlaza(x, z) && Math.abs(Math.hypot(x, z + 9) - 7.2) < 0.55;
        const color = ring ? 0x8e6a61 : (Math.floor(x) + Math.floor(z)) % 2 ? 0xb98a7b : 0xa97c70;
        b.box(x, 0.03, z, 0.96, 0.18, 0.96, color);
        if (rand() < 0.025) b.box(x, 0.13, z, 0.45, 0.05, 0.4, SNOW_SHADE, "snow");
      } else {
        b.box(x, 0.1, z, 1, 0.34 + rand() * 0.07, 1, rand() < 0.3 ? SNOW_SHADE : SNOW, "snow");
        const edge = inAlley(x + 1.2, z) || inAlley(x - 1.2, z) || inPlaza(x * 0.9, (z + 9) * 0.9 - 9);
        if (edge && rand() < 0.55) b.box(x, 0.34, z, 0.55 + rand() * 0.3, 0.24, 0.7, SNOW, "snow");
        else if (rand() < 0.035) b.box(x + rand() * 0.4, 0.34, z, 0.6, 0.18, 0.5, SNOW, "snow");
      }
    }
  }
  // Socle du diorama.
  b.box(0, -0.6, 0, 72, 1.1, 72, 0x5a4540);
  b.box(0, -1.6, 0, 70, 0.9, 70, 0x3b2f36);
  b.box(0, -2.7, 0, 66, 1.3, 66, 0x2a2330);
  for (let i = -35; i <= 35; i += 2) {
    const h = 0.3 + rand() * 0.7;
    b.box(i, -h / 2, 36.02, 1.9, h, 0.1, 0x6e554a);
    b.box(36.02, -h / 2, i, 0.1, h, 1.9, 0x6e554a);
    b.box(-36.02, -h / 2, i, 0.1, h, 1.9, 0x6e554a);
  }

  /* ------------------------------- Chalets -------------------------------- */

  interface ChaletOpts {
    label: string;
    goods: number[];
    awning: number;
    poi?: string;
  }

  const chalet = (x: number, z: number, rot: number, o: ChaletOpts) => {
    b.push(x, 0, z, rot);
    const W = 5;
    const D = 3.6;
    const F = D / 2;
    b.box(0, 0.28, 0, W + 0.2, 0.22, D + 0.2, WOOD_DARK);
    // Parois en planches horizontales.
    for (let i = 0; i < 8; i++) {
      const y = 0.55 + i * 0.36;
      const c = WOOD[i % 3];
      b.box(0, y, -F + 0.12, W, 0.34, 0.24, c);
      b.box(-W / 2 + 0.12, y, 0, 0.24, 0.34, D, c);
      b.box(W / 2 - 0.12, y, 0, 0.24, 0.34, D, c);
      if (i < 2) b.box(0, y, F - 0.12, W, 0.34, 0.24, WOOD[(i + 1) % 3]);
    }
    // Poteaux d'angle et linteau.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) b.box(sx * (W / 2 - 0.08), 1.85, sz * (F - 0.08), 0.3, 3.0, 0.3, WOOD_DARK);
    }
    b.box(0, 3.2, F - 0.1, W, 0.34, 0.3, WOOD_DARK);
    // Intérieur éclairé, étagères et bocaux.
    b.box(0, 1.95, -F + 0.27, W - 0.6, 1.8, 0.04, 0x9a5a1e, "glow");
    for (const y of [1.5, 2.15]) {
      b.box(0, y, -F + 0.42, W - 0.7, 0.08, 0.3, WOOD_DARK);
      for (let gx = -1.9; gx <= 1.9; gx += 0.42) {
        const h = 0.2 + rand() * 0.22;
        b.box(gx, y + h / 2, -F + 0.45, 0.24, h, 0.22, pick(o.goods));
      }
    }
    // Comptoir et marchandises.
    b.box(0, 1.14, F, W + 0.1, 0.14, 0.62, 0xc8975f);
    for (let gx = -2.05; gx <= 2.05; gx += 0.52) {
      b.box(gx, 1.3, F + 0.02, 0.44, 0.18, 0.46, 0x6b4226);
      for (let k = 0; k < 4; k++) {
        b.box(gx - 0.12 + (k % 2) * 0.22, 1.46, F - 0.08 + Math.floor(k / 2) * 0.2, 0.18, 0.17, 0.17, pick(o.goods));
      }
    }
    // Façade du comptoir.
    for (let gx = -1.8; gx <= 1.8; gx += 1.2) b.box(gx, 0.72, F + 0.02, 0.9, 0.55, 0.06, WOOD_DARK);
    // Auvent rayé.
    for (let i = 0; i < 10; i++) {
      const gx = -W / 2 + 0.25 + i * 0.5;
      const c = i % 2 ? 0xf6efe2 : o.awning;
      b.box(gx, 3.0, F + 0.35, 0.5, 0.12, 0.45, c);
      b.box(gx, 2.9, F + 0.72, 0.5, 0.12, 0.35, c);
      b.box(gx, 2.74, F + 0.9, 0.36, 0.2, 0.08, c);
    }
    // Toit à deux pentes, pignon en façade.
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      const hw = W / 2 + 0.65 - i * 0.45;
      const y = 3.5 + i * 0.3;
      for (const sx of [-1, 1]) {
        b.box(sx * (hw - 0.28), y, 0, 0.56, 0.24, D + 0.9, i % 2 ? 0x6a3527 : 0x7a3f2c);
        b.box(sx * (hw - 0.3), y + 0.2, -0.02, 0.5, 0.18, D + 0.96, SNOW, "snow");
      }
      const inner = hw - 0.52;
      if (inner > 0) {
        b.box(0, y, F - 0.14, inner * 2, 0.3, 0.2, WOOD[i % 3]);
        b.box(0, y, -F + 0.14, inner * 2, 0.3, 0.2, WOOD[i % 3]);
      }
    }
    b.box(0, 3.5 + steps * 0.3, 0, 0.7, 0.3, D + 1.0, SNOW, "snow");
    // Stalactites.
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 9; k++) {
        const h = 0.14 + rand() * 0.34;
        b.box(sx * (W / 2 + 0.55), 3.38 - h / 2, -F + k * 0.45, 0.07, h, 0.07, 0xbcd8ff, "snow");
      }
    }
    // Cheminée.
    b.box(1.45, 4.85, -0.7, 0.55, 1.4, 0.55, 0x8d4b3a);
    b.box(1.45, 5.62, -0.7, 0.7, 0.18, 0.7, SNOW, "snow");
    smoke.push(b.world(1.45, 5.85, -0.7));
    // Enseigne.
    sign(0, 3.62, F + 0.06, 2.8, 0.68, o.label, "", { bg: "#3a2215", fg: "#ffe2a8", border: "#d9a35c" });
    // Guirlande de rive.
    garland([-W / 2 - 0.6, 3.3, F + 0.5], [0, 5.55, F + 0.55], 0.05, 0.45);
    garland([0, 5.55, F + 0.55], [W / 2 + 0.6, 3.3, F + 0.5], 0.05, 0.45);
    // Lanternes.
    for (const sx of [-1, 1]) {
      const lx = sx * (W / 2 + 0.08);
      b.box(lx, 2.45, F + 0.24, 0.3, 0.07, 0.3, 0x1d1d24);
      b.box(lx, 2.22, F + 0.24, 0.2, 0.38, 0.2, 0xffc865, "glow");
      b.box(lx, 2.0, F + 0.24, 0.3, 0.07, 0.3, 0x1d1d24);
      halo(lx, 2.22, F + 0.3, 2.1);
    }
    // Façade arrière : fenêtre éclairée, volets et réserve de bois.
    b.box(-0.7, 2.1, -F - 0.02, 1.2, 0.95, 0.05, 0xffbe5c, "glow");
    b.box(-0.7, 2.1, -F - 0.06, 0.09, 0.95, 0.05, WOOD_DARK);
    b.box(-0.7, 2.1, -F - 0.06, 1.2, 0.09, 0.05, WOOD_DARK);
    for (const s of [-0.82, 0.82]) b.box(-0.7 + s, 2.1, -F - 0.05, 0.4, 1.05, 0.08, 0x2f6d73);
    b.box(-0.7, 1.52, -F - 0.12, 1.4, 0.14, 0.24, SNOW, "snow");
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 5 - row; k++) b.box(0.75 + k * 0.33 + row * 0.16, 0.55 + row * 0.29, -F - 0.28, 0.29, 0.27, 0.5, pick(WOOD));
    }
    // Couronne.
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      b.box(W / 2 + 0.04, 2.1 + Math.sin(a) * 0.42, Math.cos(a) * 0.42, 0.14, 0.22, 0.22, k % 4 === 0 ? 0xc0392b : 0x2e6b3f);
    }
    // Tonneau.
    b.box(-W / 2 - 0.5, 0.7, F - 0.2, 0.7, 0.9, 0.7, 0x7a4a2a);
    b.box(-W / 2 - 0.5, 0.88, F - 0.2, 0.76, 0.1, 0.76, 0x2d2a2a);
    b.box(-W / 2 - 0.5, 1.22, F - 0.2, 0.6, 0.14, 0.6, SNOW, "snow");
    halo(0, 2.0, F - 0.4, 4.2, 0xff9d3c);
    pool(0, F + 1.6, 6.5);
    if (o.poi) hit(o.poi, 0, 2.6, 0, W + 0.6, 4.8, D + 0.6, 6.3);
    b.pop();
  };

  const L = Math.PI / 2;
  chalet(-7.4, 18, L, { label: "FROMAGES", goods: [0xf4c95d, 0xe9b44c, 0xfae3a0, 0xf7f0d4], awning: 0xc0392b, poi: "fromages" });
  chalet(7.4, 18, -L, { label: "FRUITS & LÉGUMES", goods: [0xe74c3c, 0xf39c12, 0x5dab4a, 0x8e44ad, 0xf1c40f], awning: 0x2e7d4f, poi: "primeur" });
  chalet(-7.4, 11, L, { label: "CHARCUTERIE", goods: [0x8e2f2a, 0xa9443a, 0xd88c7a, 0x6d2420], awning: 0x14466b });
  chalet(7.4, 11, -L, { label: "MIEL", goods: [0xe8a317, 0xf5bd3a, 0xc97b0d, 0xffd56b], awning: 0xd98c2b });
  chalet(-7.4, 4, L, { label: "OLIVES", goods: [0x556b2f, 0x7a8b32, 0x2f2a33, 0x9aa84a], awning: 0x4d6b2f });
  chalet(7.4, 4, -L, { label: "BIJOUX", goods: [0x66d9e8, 0xff8fab, 0xffe066, 0xb197fc, 0xdee2e6], awning: 0x6b4c9a });

  /* ----------------------- Tentes blanches festonnées --------------------- */

  const tent = (x: number, z: number, rot: number, label: string, kind: "textile" | "food" | "pan", poi?: string) => {
    b.push(x, 0, z, rot);
    for (const sx of [-1.7, 1.7]) {
      for (const sz of [-1.2, 1.2]) b.box(sx, 1.45, sz, 0.11, 2.8, 0.11, 0xa9b0bd);
    }
    for (let i = 0; i < 5; i++) {
      b.box(0, 2.95 + i * 0.22, 0, 3.9 - i * 0.78, 0.22, 2.9 - i * 0.58, i % 2 ? 0xeee8dc : 0xfaf5ea);
    }
    b.box(0, 4.12, 0, 0.16, 0.3, 0.16, 0xd8d0c0);
    b.box(0.3, 3.62, -0.1, 1.5, 0.14, 1.0, SNOW, "snow");
    // Festons.
    for (let gx = -1.8; gx <= 1.81; gx += 0.4) {
      for (const sz of [-1.45, 1.45]) {
        b.box(gx, 2.8, sz, 0.4, 0.14, 0.07, 0xfaf5ea);
        b.box(gx, 2.68, sz, 0.22, 0.12, 0.07, 0xfaf5ea);
      }
    }
    for (let gz = -1.2; gz <= 1.21; gz += 0.4) {
      for (const sx of [-1.95, 1.95]) {
        b.box(sx, 2.8, gz, 0.07, 0.14, 0.4, 0xfaf5ea);
        b.box(sx, 2.68, gz, 0.07, 0.12, 0.22, 0xfaf5ea);
      }
    }
    // Table nappée.
    b.box(0, 0.68, 0.75, 3.2, 0.9, 0.9, kind === "textile" ? 0xf3efe6 : 0x1f7f86);
    b.box(0, 1.16, 0.75, 3.3, 0.08, 1.0, 0xfffaf0);
    if (kind === "textile") {
      const fabrics = [0xe63946, 0xf4a261, 0x2a9d8f, 0xe9c46a, 0x8ecae6, 0xb5179e];
      for (let gx = -1.3; gx <= 1.3; gx += 0.52) {
        const n = 2 + Math.floor(rand() * 3);
        for (let k = 0; k < n; k++) b.box(gx, 1.26 + k * 0.11, 0.75, 0.44, 0.1, 0.62, pick(fabrics));
      }
      b.box(0, 2.35, -0.9, 3.2, 0.07, 0.07, 0x777f8c);
      for (let gx = -1.4; gx <= 1.4; gx += 0.4) {
        const c = pick(fabrics);
        b.box(gx, 1.8, -0.9, 0.3, 0.95, 0.16, c);
        b.box(gx, 2.12, -0.9, 0.38, 0.24, 0.17, c);
      }
    } else if (kind === "pan") {
      b.box(0, 1.28, 0.75, 1.7, 0.14, 0.9, 0x23232b);
      b.box(0, 1.34, 0.75, 1.5, 0.1, 0.74, 0xf2b01e);
      for (let k = 0; k < 16; k++) {
        b.box(-0.65 + rand() * 1.3, 1.43, 0.45 + rand() * 0.6, 0.12, 0.09, 0.12, pick([0xd6452f, 0x3f8f3f, 0xf7e9d0, 0xe06a2b]));
      }
      smoke.push(b.world(0, 1.7, 0.75));
    } else {
      for (let gx = -1.3; gx <= 1.3; gx += 0.44) {
        b.box(gx, 1.3, 0.75, 0.34, 0.2, 0.6, 0x7a4a2a);
        for (const gz of [0.6, 0.9]) b.box(gx, 1.46, gz, 0.2, 0.16, 0.2, pick([0xf7e9d0, 0xe8c07d, 0xc7d36f, 0xfdfdfd]));
      }
    }
    sign(0, 0.7, 1.22, 2.3, 0.45, label, "", { bg: "#14466b" });
    garland([-1.9, 2.55, 1.5], [1.9, 2.55, 1.5], 0.2, 0.45);
    halo(0, 2.1, 0.3, 3.6);
    b.box(0, 2.72, 0, 0.5, 0.1, 0.5, 0xffdf9e, "glow");
    pool(0, 1.6, 5);
    if (poi) hit(poi, 0, 2, 0, 4, 4.2, 3, 4.9);
    b.pop();
  };

  tent(-11.4, -3.6, L, "TEXTILES", "textile", "textile");
  tent(-12, -11.4, L, "ACCESSOIRES", "textile");
  tent(11.4, -3.6, -L, "PAËLLA", "pan", "paella");
  tent(12, -11.4, -L, "CHOUCROUTE", "pan");
  tent(-14.5, 6, L, "ŒUFS", "food");
  tent(-14.5, 13, L, "VÊTEMENTS", "textile");
  tent(12.6, 8, L, "PRODUCTEURS", "food");

  /* ----------------------------- Grand sapin ------------------------------ */

  b.push(0, 0, -9);
  {
    // Bac en bois.
    for (const s of [-1, 1]) {
      b.box(s * 2.1, 0.55, 0, 0.3, 0.85, 4.5, WOOD_DARK);
      b.box(0, 0.55, s * 2.1, 4.5, 0.85, 0.3, WOOD_DARK);
      b.box(s * 2.1, 1.05, 0, 0.44, 0.18, 4.6, SNOW, "snow");
      b.box(0, 1.05, s * 2.1, 4.6, 0.18, 0.44, SNOW, "snow");
    }
    b.box(0, 1.6, 0, 1.1, 2.4, 1.1, 0x5a3a24);
    const greens = [0x1f5c3a, 0x26704a, 0x1a4d35, 0x2d7a4f];
    const levels = 22;
    for (let i = 0; i < levels; i++) {
      const y = 2.0 + i * 0.47;
      const saw = 1 - (i % 4) * 0.13; // étages successifs
      const r = Math.max(0.35, (4.5 * (1 - i / levels) + 0.35) * saw);
      for (let gx = -r; gx <= r; gx += 0.5) {
        for (let gz = -r; gz <= r; gz += 0.5) {
          const d = Math.hypot(gx, gz);
          if (d > r + 0.1 || d < r - 1.0) continue;
          b.box(gx, y + (d > r - 0.4 ? -0.08 : 0.05), gz, 0.52, 0.48, 0.52, pick(greens));
          if (d > r - 0.45 && i % 4 === 0 && rand() < 0.75) b.box(gx, y + 0.22, gz, 0.46, 0.14, 0.46, SNOW, "snow");
          if (d > r - 0.35 && rand() < 0.07) {
            const c = pick([0xff4d4d, 0xffd23f, 0x4dc9ff, 0xffffff]);
            const k = (d + 0.28) / d;
            b.box(gx * k, y, gz * k, 0.27, 0.27, 0.27, c, "glow");
          }
        }
      }
    }
    // Guirlande en spirale.
    for (let i = 0; i < 190; i++) {
      const t = i / 190;
      const a = t * Math.PI * 13;
      const r = 4.75 * (1 - t) + 0.45;
      bulb(Math.cos(a) * r, 1.9 + t * 10.2, Math.sin(a) * r, BULB_WARM, 0.55);
    }
    // Étoile.
    const sy = 13;
    b.box(0, sy, 0, 0.6, 0.6, 0.6, 0xfff1a8, "glow");
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      b.box(dx * 0.48, sy + dy * 0.48, 0, 0.36, 0.36, 0.36, 0xffd75e, "glow");
      b.box(dx * 0.82, sy + dy * 0.82, 0, 0.2, 0.2, 0.2, 0xffd75e, "glow");
    }
    halo(0, sy, 0, 7, 0xffd97a);
    // Paquets cadeaux.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rand() * 0.2;
      const s = 0.45 + rand() * 0.45;
      const gx = Math.cos(a) * 2.95;
      const gz = Math.sin(a) * 2.95;
      const c = pick([0xc0392b, 0x1f6f8b, 0xe9b44c, 0x6b4c9a, 0x2e8b57]);
      b.box(gx, 0.15 + s / 2, gz, s, s, s, c);
      b.box(gx, 0.15 + s / 2, gz, s + 0.02, s + 0.02, 0.1, 0xfff3d6);
      b.box(gx, 0.15 + s / 2, gz, 0.1, s + 0.02, s + 0.02, 0xfff3d6);
    }
    pool(0, 0, 17, 0xffb055);
    hit("sapin", 0, 7, 0, 6, 12.5, 6, 14.4);
  }
  b.pop();

  /* ----------------------- Boîte aux lettres, bancs ----------------------- */

  b.push(5.2, 0, -2.6, -0.5);
  b.box(0, 0.75, 0, 0.22, 1.3, 0.22, WOOD_DARK);
  b.box(0, 1.8, 0, 0.95, 0.95, 0.7, 0xc62e35);
  b.box(0, 2.38, 0, 1.1, 0.22, 0.85, 0x9e2229);
  b.box(0, 2.56, 0, 1.0, 0.14, 0.75, SNOW, "snow");
  b.box(0, 2.05, 0.36, 0.5, 0.08, 0.04, 0x1b1b1b);
  sign(0, 1.66, 0.37, 0.8, 0.36, "PÈRE NOËL", "", { bg: "#fff4dc", fg: "#a51d26" });
  halo(0, 2, 0.6, 2);
  hit("lettres", 0, 1.6, 0, 1.6, 2.6, 1.4, 3.1);
  b.pop();

  const bench = (x: number, z: number, rot: number) => {
    b.push(x, 0, z, rot);
    for (const sx of [-0.85, 0.85]) b.box(sx, 0.4, 0, 0.14, 0.6, 0.6, 0x2a2d36);
    for (let i = 0; i < 3; i++) b.box(0, 0.72, -0.2 + i * 0.2, 2.1, 0.09, 0.17, 0xa8703f);
    for (let i = 0; i < 2; i++) b.box(0, 1.05 + i * 0.25, -0.34, 2.1, 0.17, 0.09, 0xa8703f);
    b.box(0, 1.46, -0.34, 2.05, 0.1, 0.18, SNOW, "snow");
    b.pop();
  };
  bench(-4.6, -3.2, 2.55);
  bench(-6.9, -14.2, 0.75);
  bench(6.9, -14.2, -0.75);

  /* ------------------- Lampadaires courbes & guirlandes ------------------- */

  const lamp = (x: number, z: number, dir: number) => {
    b.push(x, 0, z, dir);
    b.box(0, 0.35, 0, 0.45, 0.4, 0.45, 0x22262f);
    b.box(0, 2.9, 0, 0.17, 5.4, 0.17, 0x2c313d);
    b.box(0, 5.75, 0.14, 0.15, 0.4, 0.15, 0x2c313d);
    b.box(0, 6.02, 0.45, 0.14, 0.17, 0.6, 0x2c313d);
    b.box(0, 6.06, 0.95, 0.36, 0.13, 0.6, 0x22262f);
    b.box(0, 5.95, 0.95, 0.26, 0.1, 0.46, 0xffd89a, "glow");
    halo(0, 5.9, 0.95, 3.4);
    pool(0, 1.1, 6);
    b.pop();
  };
  for (const z of [22.8, 14.5, 7.5, 0.5]) {
    lamp(-4.4, z, L);
    lamp(4.4, z, -L);
    garland([-4.4, 5.55, z], [4.4, 5.55, z], 0.75, 0.52, FESTIVE);
  }
  for (const [x, z] of [[-9, -17], [9, -17], [-17, -3], [17, -6], [-18, 19], [15.5, 20]]) lamp(x, z, Math.atan2(-x, -z - 9));
  // Rayons lumineux autour de la place.
  for (const [x, z] of [[-9, -17], [9, -17], [-10, 0.6], [10, 0.6]]) {
    b.box(x, 2.9, z, 0.16, 5.6, 0.16, 0x2c313d);
    garland([x, 5.7, z], [0, 10.6, -9], 1.3, 0.62);
  }

  /* ----------------------------- Arche d'entrée --------------------------- */

  b.push(0, 0, 27.2);
  {
    for (const sx of [-1, 1]) {
      b.box(sx * 4.6, 0.6, 0, 1.3, 0.9, 1.3, 0x8b8f9c);
      b.box(sx * 4.6, 1.15, 0, 1.45, 0.2, 1.45, SNOW, "snow");
      for (let i = 0; i < 16; i++) b.box(sx * 4.6, 1.4 + i * 0.36, 0, 0.8, 0.34, 0.8, i % 2 ? 0x14466b : 0x175079);
      for (let i = 0; i < 14; i++) bulb(sx * 4.6 + Math.sin(i * 1.4) * 0.46, 1.4 + i * 0.4, 0.46, FESTIVE[i % 6]);
      // Petits sapins au pied.
      for (let i = 0; i < 6; i++) {
        const s = 1.4 - i * 0.22;
        b.box(sx * 6, 0.6 + i * 0.35, 0, s, 0.36, s, i % 2 ? 0x26704a : 0x1f5c3a);
      }
      b.box(sx * 6, 2.7, 0, 0.24, 0.24, 0.24, 0xffd75e, "glow");
    }
    b.box(0, 7.55, 0, 10.6, 2.0, 0.55, 0x0f3553);
    b.box(0, 8.7, 0, 11.0, 0.3, 0.8, 0x1fa6ab);
    b.box(0, 8.95, 0, 10.8, 0.26, 0.85, SNOW, "snow");
    b.box(0, 6.42, 0, 11.0, 0.24, 0.7, 0x1fa6ab);
    sign(0, 7.55, 0.3, 9.6, 1.8, "MARCHÉ DU CANIGOU", "TOUS LES MERCREDIS · 8H – 13H", { bg: "#0f3553" });
    sign(0, 7.55, -0.3, 9.6, 1.8, "À BIENTÔT !", "MERCREDI PROCHAIN", { bg: "#0f3553" }, Math.PI);
    for (let i = 0; i <= 22; i++) bulb(-5.4 + i * 0.49, 6.2 - (i % 2) * 0.14, 0.36, BULB_WARM);
    for (let i = 0; i <= 22; i++) bulb(-5.4 + i * 0.49, 9.15, 0.42, BULB_WARM, 0.5);
    pool(0, 0.5, 11);
    hit("arche", 0, 7.5, 0, 11, 2.8, 1.2, 10);
  }
  b.pop();

  /* --------------------- Centre commercial Le Canigou --------------------- */

  b.push(0, 0, -28.5);
  {
    b.box(0, 3.3, -1, 40, 6.4, 4, 0x8e939e);
    b.box(0, 6.0, 1.05, 40.2, 1.1, 0.3, 0xb6bbc5);
    b.box(0, 6.72, -0.9, 40.8, 0.35, 4.6, 0x6b707c);
    b.box(0, 7.0, -0.9, 40.4, 0.24, 4.3, SNOW, "snow");
    for (let x = -19.5; x <= 19.5; x += 1.5) b.box(x, 6.0, 1.22, 0.05, 1.05, 0.05, 0x767c88);
    // Boutiques : [centre, largeur, façade, enseigne]
    const shops: [number, number, number, string][] = [
      [-16, 7, 0x596273, "IMMOBILIER"],
      [-8.5, 7, 0x8b6844, "COIFFURE"],
      [0, 8, 0x3a3432, "LA CAUSERIE"],
      [8.5, 7, 0x4fb3a0, "FROMAGERIE"],
      [16, 7, 0x49505e, "BOUTIQUES"],
    ];
    for (const [cx, w, color, name] of shops) {
      b.box(cx, 3.9, 1.12, w - 0.4, 1.3, 0.24, color);
      sign(cx, 3.9, 1.26, w - 1.6, 0.85, name, "", {
        bg: `#${color.toString(16).padStart(6, "0")}`,
        fg: "#fdf6e8",
      });
      b.box(cx, 1.75, 1.02, w - 0.7, 2.9, 0.06, 0xd79a52, "glow");
      for (let x = cx - (w - 0.7) / 2; x <= cx + (w - 0.7) / 2 + 0.01; x += (w - 0.7) / 4) {
        b.box(x, 1.75, 1.1, 0.14, 2.95, 0.1, 0x2b2f39);
      }
      b.box(cx, 2.55, 1.1, w - 0.6, 0.1, 0.1, 0x2b2f39);
      // Silhouettes de vitrine.
      for (let k = 0; k < 6; k++) {
        const h = 0.4 + rand() * 0.9;
        b.box(cx - w / 2 + 1 + k * ((w - 2) / 5), 0.3 + h / 2, 1.09, 0.5, h, 0.03, pick([0x6d3b2a, 0x34505c, 0x7a5326]));
      }
      pool(cx, 3, 6, 0xff9a40, 0.2);
    }
    // Enseigne posée sur le bord de la toiture, lisible aussi en vue aérienne.
    b.box(0, 6.2, 9.6, 17.4, 1.25, 0.2, 0x14324f);
    sign(0, 6.2, 9.72, 17, 1.1, "CENTRE COMMERCIAL LE CANIGOU", "", { bg: "#e9e6dd", fg: "#14324f" });
    // Grande toiture sur colonnes.
    b.box(0, 5.15, 6.2, 23, 0.34, 7.4, 0xd5d2cb);
    b.box(0, 4.92, 6.2, 22.4, 0.14, 6.9, 0xa9a7a2);
    b.box(0, 5.43, 6.2, 22.6, 0.22, 7.0, SNOW, "snow");
    for (const x of [-10.4, -4.6, 4.6, 10.4]) {
      b.box(x, 2.55, 9.2, 0.34, 4.8, 0.34, 0x70737b);
      b.box(x, 2.55, 3.4, 0.34, 4.8, 0.34, 0x70737b);
    }
    for (const x of [-7.5, 0, 7.5]) {
      b.box(x, 4.82, 6.2, 1.4, 0.07, 1.4, 0xffe2b0, "glow");
      halo(x, 4.6, 6.2, 3.4);
      pool(x, 6.6, 8, 0xffb866, 0.2);
    }
    // Fanions multicolores (vus sur la photo du centre).
    const flags = [0xe63946, 0xffb703, 0x2a9d8f, 0x3a86ff, 0xfb5607, 0x8ac926];
    for (let i = 0; i < 40; i++) {
      const x = -11.2 + i * 0.575;
      const c = flags[i % flags.length];
      const y = 4.82 - Math.abs(Math.sin(i * 0.39)) * 0.32;
      b.box(x, y, 9.95, 0.42, 0.14, 0.05, c);
      b.box(x, y - 0.14, 9.95, 0.27, 0.14, 0.05, c);
      b.box(x, y - 0.27, 9.95, 0.12, 0.13, 0.05, c);
    }
    garland([-11.4, 5.05, 10.05], [11.4, 5.05, 10.05], 0.04, 0.5);
    // Tables de café et stands abrités.
    for (const x of [-7.6, -2, 2, 7.6]) {
      b.box(x, 1.0, 5, 1.1, 0.1, 1.1, 0x2b2b31);
      b.box(x, 0.55, 5, 0.12, 0.85, 0.12, 0x2b2b31);
      for (const s of [-1, 1]) {
        b.box(x + s * 0.85, 0.65, 5, 0.45, 0.1, 0.45, 0x1f1f25);
        b.box(x + s * 1.05, 1.0, 5, 0.09, 0.65, 0.45, 0x1f1f25);
      }
    }
    hit("centre", 0, 4.6, 1, 40, 6, 3, 8.6);
  }
  b.pop();

  /* ------------------------------- Parking -------------------------------- */

  const car = (x: number, z: number, rot: number, color: number) => {
    b.push(x, 0, z, rot);
    b.box(0, 0.68, 0, 1.8, 0.62, 3.5, color);
    b.box(0, 1.22, -0.2, 1.62, 0.55, 1.9, color);
    b.box(0, 1.22, -0.2, 1.66, 0.36, 1.66, 0x1c2a40);
    b.box(0, 1.58, -0.2, 1.55, 0.18, 1.75, SNOW, "snow");
    b.box(0, 1.04, 1.3, 1.5, 0.1, 0.7, SNOW, "snow");
    for (const sx of [-0.92, 0.92]) for (const sz of [-1.1, 1.1]) b.box(sx, 0.4, sz, 0.3, 0.62, 0.62, 0x16161b);
    for (const sx of [-0.55, 0.55]) {
      b.box(sx, 0.75, 1.77, 0.34, 0.18, 0.05, 0xfff2c4, "glow");
      b.box(sx, 0.75, -1.77, 0.34, 0.16, 0.05, 0xd83a34, "glow");
    }
    b.pop();
  };
  const carColors = [0xb8312f, 0x2d6cae, 0xd9dde4, 0x2f3a45, 0xe0a030, 0x3c7d5a];
  for (let z = 4.5; z <= 24; z += 3.2) {
    if (rand() < 0.85) car(20.5, z, L, pick(carColors));
    if (rand() < 0.75) car(27.5, z, -L, pick(carColors));
    for (const x of [20.5, 27.5]) b.box(x, 0.12, z + 1.6, 4.2, 0.03, 0.12, 0xcfd3dc);
  }
  b.push(16.4, 0, 24.6, -0.35);
  b.box(0, 1.4, 0, 0.18, 2.6, 0.18, 0x3a3f4f);
  b.box(0, 3.2, 0, 1.5, 1.5, 0.2, 0x1d5fb8);
  sign(0, 3.2, 0.12, 1.4, 1.4, "P", "", { bg: "#1d5fb8" });
  hit("parking", 0, 2.2, 0, 2.4, 4.4, 1.6, 4.5);
  b.pop();

  /* ---------------------- Clocher, maisons, végétation -------------------- */

  b.push(-27, 0, -19, 0.55);
  {
    for (let i = 0; i < 24; i++) {
      const y = 0.5 + i * 0.46;
      b.box(0, y, 0, 3.8, 0.45, 3.8, i % 3 ? 0xc0643c : 0xb45a36);
      for (const sx of [-1.9, 1.9]) for (const sz of [-1.9, 1.9]) b.box(sx, y, sz, i % 2 ? 0.55 : 0.35, 0.45, i % 2 ? 0.55 : 0.35, 0xe2cfae);
    }
    b.box(0, 11.6, 0, 4.5, 0.4, 4.5, 0xe2cfae);
    sign(0, 9.4, 1.93, 1.7, 1.7, "◴", "", { bg: "#f6ecd2", fg: "#2b2018", border: "#8a5a33" });
    for (const [w, y] of [[1.2, 5.5], [1.2, 2.6]]) b.box(0, y, 1.92, w * 0.6, w, 0.05, 0xffc36a, "glow");
    // Campanile en fer forgé.
    for (let i = 0; i < 12; i++) {
      const s = i < 7 ? 1.45 : 1.45 * (1 - (i - 6) / 6.5);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * s, 12 + i * 0.38, sz * s, 0.13, 0.42, 0.13, 0x23252e);
      if (i === 3 || i === 7) {
        for (const d of [-s, s]) {
          b.box(0, 12 + i * 0.38, d, s * 2, 0.1, 0.1, 0x23252e);
          b.box(d, 12 + i * 0.38, 0, 0.1, 0.1, s * 2, 0x23252e);
        }
      }
    }
    b.box(0, 13.0, 0, 0.9, 0.8, 0.9, 0xc99a3a);
    b.box(0, 16.9, 0, 0.1, 1.2, 0.1, 0x23252e);
    b.box(0, 17.1, 0, 0.6, 0.1, 0.1, 0x23252e);
    halo(0, 13.4, 0, 6);
    hit("clocher", 0, 8, 0, 4.6, 16, 4.6, 18.4);
  }
  b.pop();

  const house = (x: number, z: number, w: number, h: number, rot: number, wall: number) => {
    b.push(x, 0, z, rot);
    b.box(0, h / 2 + 0.2, 0, w, h, 4, wall);
    for (let i = 0; i < 5; i++) {
      b.box(0, h + 0.35 + i * 0.3, 0, w + 0.5, 0.3, 4.6 - i * 0.95, i % 2 ? 0xb3553a : 0xc4633f);
      if (i > 1) b.box(0, h + 0.55 + i * 0.3, 0, w + 0.54, 0.12, 4.62 - i * 0.95, SNOW, "snow");
    }
    for (let y = 1.3; y < h; y += 1.7) {
      for (let wx = -w / 2 + 1; wx <= w / 2 - 0.8; wx += 1.5) {
        const lit = rand() < 0.65;
        b.box(wx, y, 2.02, 0.65, 0.85, 0.05, lit ? 0xffbe5c : 0x26334d, lit ? "glow" : "matte");
        for (const s of [-0.45, 0.45]) b.box(wx + s, y, 2.04, 0.2, 0.9, 0.08, 0x2f6d73);
      }
    }
    smoke.push(b.world(w / 2 - 0.8, h + 2.2, 0));
    b.box(w / 2 - 0.8, h + 1.4, 0, 0.6, 1.2, 0.6, 0x9a4f3b);
    b.pop();
  };
  house(-28, -6, 7, 4.2, L, 0xe8c39e);
  house(-29, 5, 6, 3.6, L, 0xd98f6a);
  house(-27, 24, 7, 4.6, L - 0.2, 0xf0d9b0);
  house(28, -16, 8, 4, -L, 0xe3b08a);
  house(27, -27, 7, 5.2, -0.5, 0xd9a07a);

  const cypress = (x: number, z: number, h: number) => {
    b.box(x, 0.6, z, 0.3, 0.8, 0.3, 0x4a2f1e);
    const n = Math.round(h / 0.5);
    for (let i = 0; i < n; i++) {
      const s = 0.35 + Math.sin((Math.PI * (i + 1)) / (n + 1.4)) * 0.95;
      b.box(x, 1.2 + i * 0.5, z, s, 0.5, s, i % 2 ? 0x1f4a39 : 0x234f3e, "matte", i * 0.5);
    }
    b.box(x, 1.2 + n * 0.5 - 0.15, z, 0.3, 0.3, 0.3, SNOW, "snow");
  };
  const pine = (x: number, z: number, s: number) => {
    b.box(x, 0.6 * s, z, 0.4 * s, 1.2 * s, 0.4 * s, 0x4a2f1e);
    for (let i = 0; i < 5; i++) {
      const w = (2.8 - i * 0.52) * s;
      b.box(x, (1.2 + i * 0.68) * s, z, w, 0.55 * s, w, i % 2 ? 0x1d5140 : 0x225b47);
      b.box(x, (1.5 + i * 0.68) * s, z, w * 0.94, 0.12 * s, w * 0.94, SNOW_SHADE, "snow");
    }
  };
  for (const [x, z, h] of [[-20, -23, 6], [-22, -27, 7], [22, -27, 6.5], [-21, 1, 5], [-22, 16, 5.5], [34, -4, 6], [-33, -30, 7], [20, -22, 5]]) cypress(x, z, h);
  for (let i = 0; i < 70; i++) {
    const x = -34 + rand() * 68;
    const z = -34 + rand() * 68;
    const outer = Math.abs(x) > 21 || (z > 25 && Math.abs(x) > 9);
    const nearHouse = (x < -23 && z < 29 && z > -23) || (x > 23 && z < -11) || inParking(x, z) || inForecourt(x, z);
    if (outer && !nearHouse) pine(x, z, 0.6 + rand() * 0.75);
  }
  // Bonhomme de neige.
  b.push(-11.5, 0, 22, 0.6);
  b.box(0, 0.8, 0, 1.3, 1.1, 1.3, SNOW, "snow");
  b.box(0, 1.75, 0, 0.95, 0.85, 0.95, SNOW, "snow");
  b.box(0, 2.5, 0, 0.7, 0.65, 0.7, SNOW, "snow");
  b.box(0, 2.45, 0.46, 0.13, 0.13, 0.34, 0xf08a24);
  for (const s of [-0.16, 0.16]) b.box(s, 2.64, 0.36, 0.11, 0.11, 0.05, 0x17171c);
  b.box(0, 2.15, 0, 0.82, 0.18, 0.82, 0xc0392b);
  b.box(0, 2.9, 0, 0.9, 0.1, 0.9, 0x1d1d24);
  b.box(0, 3.15, 0, 0.55, 0.45, 0.55, 0x1d1d24);
  b.pop();

  /* --------------------------- Massif du Canigó --------------------------- */

  const far = new VoxelBuilder();
  const peaks: [number, number, number][] = [[-4, -106, 36], [-36, -100, 21], [27, -108, 25], [56, -100, 14], [-64, -104, 13]];
  for (let x = -90; x <= 82; x += 2.4) {
    for (let z = -130; z <= -80; z += 2.4) {
      let h = -4;
      for (const [px, pz, ph] of peaks) h = Math.max(h, ph - Math.hypot(x - px, (z - pz) * 1.3) * 0.98);
      h += rand() * 1.8 - 0.9;
      h = Math.round(h / 0.9) * 0.9;
      if (h < -1) continue;
      far.box(x, (h - 4) / 2, z, 2.4, h + 4, 2.4, h > 8 ? 0x8292bd : 0x60759c);
      // Calotte neigeuse : la limite ondule comme des couloirs d'avalanche.
      const line = 11 + Math.sin(x * 0.45) * 2.5 + rand() * 2;
      if (h > line) far.box(x, h - (h - line) * 0.3, z + 0.08, 2.42, (h - line) * 0.6 + 0.5, 2.42, 0xf4f6ff, "snow");
      else if (h < 7 && rand() < 0.35) far.box(x, h + 0.7, z, 1.3, 1.5, 1.3, 0x2f5a5a);
    }
  }

  /* ------------- Passe de détails : organique, usure, petits props --------
   * Rand dédié : il ne perturbe pas la composition historique de la scène. */

  const dr = makeRandom(9876);
  const pickD = <T,>(a: T[]) => a[Math.floor(dr() * a.length)];
  const DETAIL_GREENS = [0x1f5c3a, 0x26704a, 0x1a4d35, 0x2d7a4f];

  // Tas de neige doux (plus de marches d'escalier cubiques au bord des chemins).
  const snowMound = (x: number, z: number, s = 1) => {
    b.ball(x, 0.3 * s, z, 1.6 * s, 0.6 * s, 1.25 * s, dr() < 0.5 ? SNOW : SNOW_SHADE, "snow");
    b.ball(x + 0.4 * s, 0.22 * s, z + 0.18 * s, 0.95 * s, 0.42 * s, 0.8 * s, SNOW, "snow");
  };
  // Buisson rond coiffé de neige.
  const bush = (x: number, z: number, s = 1) => {
    b.ball(x, 0.55 * s, z, 1.1 * s, 0.9 * s, 1.1 * s, pickD(DETAIL_GREENS));
    b.ball(x + 0.08 * s, 0.86 * s, z, 0.82 * s, 0.42 * s, 0.82 * s, SNOW, "snow");
    b.ball(x - 0.3 * s, 0.42 * s, z + 0.25 * s, 0.55 * s, 0.5 * s, 0.55 * s, pickD(DETAIL_GREENS));
  };
  // Petit sapin en pot, conique (branches en cônes, pas en cubes), décoré de boules.
  const miniTree = (x: number, z: number, s = 1) => {
    b.box(x, 0.3 * s, z, 0.62 * s, 0.6 * s, 0.62 * s, 0x8a4636);
    b.box(x, 0.66 * s, z, 0.2 * s, 0.35 * s, 0.2 * s, 0x4a2f1e);
    const tiers: [number, number, number][] = [[1.35, 1.05, 1.0], [1.05, 1.55, 0.78], [0.72, 2.0, 0.55]];
    tiers.forEach(([w, y, snowW], i) => {
      b.cone(x, y * s, z, w * s, 1.05 * s, w * s, DETAIL_GREENS[i % DETAIL_GREENS.length], "matte", dr() * 0.6);
      b.cone(x + 0.1 * s, (y + 0.28) * s, z, snowW * s, 0.5 * s, snowW * s, SNOW, "snow", dr() * 0.6);
    });
    for (let k = 0; k < 6; k++) {
      const a = dr() * Math.PI * 2;
      const y = (1.0 + dr() * 1.2) * s;
      const r = (0.62 - (y / s - 1) * 0.22) * s;
      b.ball(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.17 * s, 0.17 * s, 0.17 * s,
        pickD([0xff4d4d, 0xffd23f, 0x4dc9ff, 0xffe9a8]), "glow");
    }
    b.ball(x, 2.62 * s, z, 0.2 * s, 0.2 * s, 0.2 * s, 0xffe9a8, "glow");
  };

  // Bordures de trottoir le long de l'allée : le sol cesse d'être une nappe plate.
  for (let z = -1.5; z < 35; z += 1.02) {
    for (const sx of [-1, 1]) {
      b.box(sx * 3.85, 0.17, z, 0.28, 0.22, 0.98, 0x8d8578);
      b.box(sx * 3.85, 0.3, z, 0.3, 0.05, 1.0, SNOW, "snow");
    }
  }
  // Traces de pas dans la neige tassée (allée puis anneau de la place).
  const footprint = (x: number, y: number, z: number, rot: number) =>
    b.box(x, y, z, 0.19, 0.035, 0.3, 0xa9bad8, "snow", rot);
  for (let i = 0; i < 42; i++) {
    const z = 0.6 + i * 0.78;
    const x = Math.sin(i * 0.55) * 0.9 + (i % 2 ? 0.19 : -0.19);
    footprint(x, 0.145, z, Math.sin(i * 0.55) * 0.25);
  }
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2;
    footprint(Math.cos(a) * 8.1, 0.145, -9 + Math.sin(a) * 8.1, -a + (i % 2 ? 0.16 : -0.16));
  }

  // Sapins en pot le long de l'allée et buissons autour de la place.
  for (const sx of [-1, 1]) for (const z of [3.8, 10.8, 17.8, 24.6]) miniTree(sx * 4.6, z, 0.9 + dr() * 0.25);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    if (Math.sin(a) > 0.82) continue; // passage sud de la place
    const x = Math.cos(a) * 11.1;
    const z = -9 + Math.sin(a) * 11.1;
    if (i % 3 === 0) miniTree(x, z, 0.85); else bush(x, z, 0.9 + dr() * 0.4);
  }

  // Clôture basse autour du grand sapin, avec guirlande festive.
  b.push(0, 0, -9);
  {
    const FR = 5.7;
    const SEG = 26;
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const x = Math.cos(a) * FR;
      const z = Math.sin(a) * FR;
      b.box(x, 0.55, z, 0.14, 0.85, 0.14, WOOD_DARK);
      b.ball(x, 1.02, z, 0.2, 0.16, 0.2, SNOW, "snow");
      const a2 = ((i + 1) / SEG) * Math.PI * 2;
      const mx = Math.cos((a + a2) / 2) * FR;
      const mz = Math.sin((a + a2) / 2) * FR;
      const chord = 2 * FR * Math.sin(Math.PI / SEG) + 0.06;
      for (const ry of [0.42, 0.78]) b.box(mx, ry, mz, chord, 0.07, 0.06, 0x6b4a2f, "matte", -(a + a2) / 2 - Math.PI / 2);
      if (i % 2 === 0) garland([x, 0.92, z], [Math.cos(a2) * FR, 0.92, Math.sin(a2) * FR], 0.1, 0.42, FESTIVE);
    }
    // Boules supplémentaires accrochées aux branches basses du grand sapin.
    for (let i = 0; i < 64; i++) {
      const a = dr() * Math.PI * 2;
      const y = 2.1 + dr() * 7.5;
      const r = Math.max(0.5, 4.55 * (1 - (y - 2) / 10.6) + 0.3);
      b.ball(Math.cos(a) * r, y, Math.sin(a) * r, 0.24, 0.24, 0.24,
        pickD([0xff4d4d, 0xffd23f, 0x4dc9ff, 0xff8fab, 0xffffff]), "glow");
    }
  }
  b.pop();

  // Caisses, cageots et sacs au pied des chalets : la vie du marché.
  const crateStack = (x: number, z: number, rot: number) => {
    b.push(x, 0, z, rot);
    const n = 2 + Math.floor(dr() * 2);
    for (let i = 0; i < n; i++) {
      b.box((dr() - 0.5) * 0.14, 0.5 + i * 0.52, (dr() - 0.5) * 0.14, 0.82, 0.48, 0.82, pickD(WOOD), "matte", (dr() - 0.5) * 0.35);
      for (let k = 0; k < 3; k++) {
        b.ball(-0.2 + k * 0.2, 0.82 + i * 0.52, (dr() - 0.5) * 0.3, 0.19, 0.19, 0.19,
          pickD([0xe74c3c, 0xf39c12, 0x5dab4a, 0xf4c95d]));
      }
    }
    b.ball(0.85, 0.35, 0.3, 0.62, 0.7, 0.62, 0xb59a72); // sac de toile
    b.ball(0.85, 0.72, 0.3, 0.4, 0.25, 0.4, 0xc7ab7f);
    b.pop();
  };
  crateStack(-10.9, 1.6, 0.4);
  crateStack(10.9, 8.2, -0.3);
  crateStack(-10.9, 15.4, -0.5);
  crateStack(11, 21.6, 0.2);
  crateStack(-13.6, -7.6, 0.9);
  crateStack(14.2, -0.6, -0.8);

  // Végétation et rochers organiques dans les zones enneigées extérieures.
  for (let i = 0; i < 130; i++) {
    const x = -34 + dr() * 68;
    const z = -34 + dr() * 68;
    const outer = Math.abs(x) > 21 || (z > 25 && Math.abs(x) > 9);
    const nearHouse = (x < -23 && z < 29 && z > -23) || (x > 23 && z < -11) || inParking(x, z) || inForecourt(x, z);
    if (!outer || nearHouse || inPlaza(x, z) || inAlley(x, z)) continue;
    const r = dr();
    if (r < 0.42) bush(x, z, 0.7 + dr() * 0.7);
    else if (r < 0.72) snowMound(x, z, 0.8 + dr() * 1.1);
    else if (r < 0.88) b.shape("ball", x, 0.25, z, 0.7 + dr() * 0.8, 0.45 + dr() * 0.3, 0.6 + dr() * 0.7, pickD([0x8b93a5, 0x767d8f, 0x9aa1b1]), "matte", dr() * 2);
    else miniTree(x, z, 0.8 + dr() * 0.5);
  }

  // Détail du centre commercial : joints de façade et nervures de l'auvent.
  for (let x = -18; x <= 18; x += 3) b.box(x, 3.4, -27.44, 0.09, 6.1, 0.06, 0x565d68);
  for (let x = -10.5; x <= 10.5; x += 1.75) b.box(x, 5.57, -22.3, 0.09, 0.05, 7.1, 0x8f8c85);
  b.box(0, 6.9, -27.35, 40.2, 0.1, 0.12, 0xd8d3c4);

  // Flaques gelées : miroirs froids qui captent l'éclairage ambiant (IBL).
  const iceMaterial = new THREE.MeshStandardMaterial({ color: 0x9fc0e8, roughness: 0.13, metalness: 0.5 });
  const iceGeometry = new THREE.CircleGeometry(1, 26).rotateX(-Math.PI / 2);
  for (const [x, z, w, d, y] of [[5.9, -3.4, 1.7, 1.1, 0.135], [-6.1, -14.6, 1.4, 0.9, 0.135], [1.9, 16.5, 1.5, 1, 0.135], [23.8, 10.5, 2.2, 1.4, 0.115]] as const) {
    const ice = new THREE.Mesh(iceGeometry, iceMaterial);
    ice.position.set(x, y, z);
    ice.scale.set(w, 1, d);
    ice.receiveShadow = true;
    group.add(ice);
  }

  // Rochers et sapins supplémentaires sur les pentes du Canigó.
  for (let i = 0; i < 110; i++) {
    const x = -88 + dr() * 168;
    const z = -128 + dr() * 46;
    let h = -4;
    for (const [px, pz, ph] of peaks) h = Math.max(h, ph - Math.hypot(x - px, (z - pz) * 1.3) * 0.98);
    if (h < 0.5) continue;
    if (h < 9 && dr() < 0.75) far.cone(x, h + 0.9, z, 1.6 + dr() * 1.4, 2 + dr() * 1.6, 1.6 + dr() * 1.4, pickD([0x24483e, 0x2f5a4c, 0x1d4038]), "matte", dr() * 2);
    else if (h >= 9) far.shape("ball", x, h + 0.2, z, 1.4 + dr() * 1.6, 0.9 + dr(), 1.2 + dr() * 1.4, 0x707a94, "matte", dr() * 2);
  }

  /* ---------------------------- Assemblage final -------------------------- */

  const glowMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const materials: Record<Layer, THREE.Material> = {
    matte: addSurfaceDetail(new THREE.MeshStandardMaterial({ roughness: 0.88 }), { grain: 0.1 }),
    snow: addSurfaceDetail(new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.05 }), { grain: 0.055, sparkle: true }),
    glow: glowMaterial,
  };
  group.add(...b.build(materials));

  const farMaterials = [0, 1].map(() =>
    addSurfaceDetail(new THREE.MeshStandardMaterial({ roughness: 0.9, fog: false }), { grain: 0.14, frequency: 0.45 }),
  );
  const farMeshes = far.build({ matte: farMaterials[0], snow: farMaterials[1], glow: glowMaterial });
  farMeshes.forEach((m) => (m.castShadow = m.receiveShadow = false));
  group.add(...farMeshes);

  const wireGeometry = new THREE.BufferGeometry();
  wireGeometry.setAttribute("position", new THREE.Float32BufferAttribute(wires, 3));
  group.add(new THREE.LineSegments(wireGeometry, new THREE.LineBasicMaterial({ color: 0x1a1c2a, transparent: true, opacity: 0.7 })));

  const field = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2),
    addSurfaceDetail(new THREE.MeshStandardMaterial({ color: 0x8793b8, roughness: 0.9 }), { grain: 0.07, frequency: 1.4 }),
  );
  field.position.y = -3.4;
  group.add(field);

  return { group, bulbs, halos, pools, smoke, hitboxes, anchors, glowMaterial, farMaterials };
}
