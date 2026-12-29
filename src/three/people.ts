import * as THREE from "three";
import { makeRandom } from "./voxel";

interface Person {
  path: THREE.Vector2[] | null; // boucle de déplacement (x, z) ; null = immobile
  lengths: number[];
  total: number;
  dist: number;
  speed: number;
  x: number;
  z: number;
  heading: number;
  scale: number;
  phase: number;
}

const COATS = [0xc0392b, 0x1f6f8b, 0xd98c2b, 0x3f7d4e, 0x6b4c9a, 0x2c3e66, 0xb8b2a7, 0xa23e5c, 0x27a3a8];
const PANTS = [0x2b2d3a, 0x3b4a66, 0x4a3b32, 0x1f2937];
const SKINS = [0xf2c9a0, 0xd9a06f, 0xa8714a, 0xf6d7b8];
const HATS = [0xe63946, 0xf4a261, 0x2a9d8f, 0xf1faee, 0x264653, 0x8d2f4b];

// [x, y, z, w, h, d] — modèle local d'un personnage, face vers +Z.
// Tête, bonnet et pompon sont des sphères séparées (voir plus bas) : ce sont
// elles qui cassent le plus l'effet « bonhomme en cubes ».
const PARTS: number[][] = [
  [-0.14, 0.28, 0, 0.22, 0.56, 0.26], // jambe G
  [0.14, 0.28, 0, 0.22, 0.56, 0.26], // jambe D
  [0, 0.88, 0, 0.58, 0.66, 0.36], // manteau
  [-0.38, 0.9, 0, 0.16, 0.56, 0.22], // bras G
  [0.38, 0.9, 0, 0.16, 0.56, 0.22], // bras D
  [0, 1.66, 0, 0.52, 0.1, 0.5], // rebord du bonnet
  [0, 1.22, 0.02, 0.54, 0.14, 0.44], // écharpe
  [0.48, 0.55, 0.02, 0.2, 0.28, 0.32], // cabas
];

// Sphères d'un personnage : [y, diamètre, écrasement Y, index couleur]
const ROUND_PARTS: [number, number, number][] = [
  [1.45, 0.47, 1], // tête
  [1.7, 0.5, 0.62], // calotte du bonnet
  [1.93, 0.17, 1], // pompon
];

export function createPeople(mobile: boolean) {
  const rand = makeRandom(2026);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const people: Person[] = [];

  const addWalker = (points: [number, number][], count: number) => {
    const path = points.map(([x, z]) => new THREE.Vector2(x, z));
    const lengths = path.map((p, i) => p.distanceTo(path[(i + 1) % path.length]));
    const total = lengths.reduce((a, b) => a + b, 0);
    for (let i = 0; i < count; i++) {
      people.push({
        path, lengths, total,
        dist: (i / count) * total + rand() * 3,
        speed: 0.7 + rand() * 0.55,
        x: 0, z: 0, heading: 0,
        scale: rand() < 0.18 ? 0.68 : 0.92 + rand() * 0.14,
        phase: rand() * 10,
      });
    }
  };

  const circle = (cx: number, cz: number, r: number, n = 20): [number, number][] =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
    });

  addWalker([[-1.8, 29], [-2.2, 14], [-1.4, 1], [1.6, 1], [2.1, 14], [1.7, 29]], mobile ? 9 : 13);
  addWalker(circle(0, -9, 6.3), mobile ? 4 : 7);
  addWalker(circle(0, -9, 8.4).reverse(), mobile ? 3 : 5);
  addWalker([[-15, -18], [15, -18.4], [15, -17], [-15, -16.6]], 5);
  addWalker([[20, 13.4], [4, 13.6], [4, 14.8], [20, 14.6]], 3);

  // Clients et commerçants immobiles : [x, z, orientation]
  const standing: [number, number, number][] = [
    [-4, 18.8, -Math.PI / 2], [-4.1, 17.2, -Math.PI / 2], [4, 11.6, Math.PI / 2], [-4, 3.4, -Math.PI / 2],
    [4.1, 4.8, Math.PI / 2], [4, 17.6, Math.PI / 2], [-9, -1.2, Math.PI], [9.2, -13.8, Math.PI / 2],
    [-9.2, -5.2, -Math.PI / 2], [4.6, -4.4, 0.4], [5.4, -4.1, -0.5],
  ];
  standing.forEach(([x, z, heading]) =>
    people.push({
      path: null, lengths: [], total: 0, dist: 0, speed: 0, x, z, heading,
      scale: 0.9 + rand() * 0.15, phase: rand() * 10,
    }),
  );

  const material = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, people.length * PARTS.length);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;

  // Têtes / bonnets / pompons sphériques, lissés (segments suffisants pour
  // ne plus lire la moindre facette à distance de caméra du diorama).
  const roundMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.5, 14, 10),
    new THREE.MeshStandardMaterial({ roughness: 0.75 }),
    people.length * ROUND_PARTS.length,
  );
  roundMesh.frustumCulled = false;
  roundMesh.receiveShadow = true;

  // Ombres de contact (les personnages bougent : pas d'ombre projetée).
  const shadow = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.46, 10).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x0a0c1c, transparent: true, opacity: 0.28, depthWrite: false }),
    people.length,
  );
  shadow.frustumCulled = false;

  const color = new THREE.Color();
  people.forEach((_, i) => {
    const coat = pick(COATS);
    const pants = pick(PANTS);
    const skin = pick(SKINS);
    const hat = pick(HATS);
    const scarf = pick(HATS);
    const bag = rand() < 0.5 ? 0xc9a36a : 0x5b3a29;
    [pants, pants, coat, coat, coat, hat, scarf, bag].forEach((c, k) =>
      mesh.setColorAt(i * PARTS.length + k, color.set(c)),
    );
    [skin, hat, 0xfafafa].forEach((c, k) => roundMesh.setColorAt(i * ROUND_PARTS.length + k, color.set(c)));
  });

  const root = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const out = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();

  const update = (time: number, dt: number) => {
    people.forEach((person, i) => {
      let y = 0.14;
      let swing = 0;
      if (person.path) {
        person.dist = (person.dist + person.speed * dt) % person.total;
        let d = person.dist;
        let k = 0;
        while (d > person.lengths[k]) d -= person.lengths[k++];
        const a = person.path[k];
        const b = person.path[(k + 1) % person.path.length];
        const f = d / person.lengths[k];
        person.x = a.x + (b.x - a.x) * f;
        person.z = a.y + (b.y - a.y) * f;
        const target = Math.atan2(b.x - a.x, b.y - a.y);
        const delta = Math.atan2(Math.sin(target - person.heading), Math.cos(target - person.heading));
        person.heading += delta * Math.min(1, dt * 6);
        swing = Math.sin(time * person.speed * 6 + person.phase) * 0.55;
        y += Math.abs(swing) * 0.07;
      } else {
        y += Math.sin(time * 1.6 + person.phase) * 0.015;
      }

      root.compose(p.set(person.x, y, person.z), q.setFromEuler(e.set(0, person.heading, 0)), s.setScalar(person.scale));

      PARTS.forEach(([x, py, z, w, h, d], k) => {
        let angle = 0;
        if (k === 0) angle = swing;
        else if (k === 1) angle = -swing;
        else if (k === 3) angle = -swing * 0.8;
        else if (k === 4) angle = swing * 0.8;
        if (angle) {
          // Rotation autour de la hanche ou de l'épaule.
          const pivot = k < 2 ? 0.56 : 1.16;
          const off = py - pivot;
          local.compose(
            p.set(x, pivot + off * Math.cos(angle), z + off * Math.sin(angle)),
            q.setFromEuler(e.set(angle, 0, 0)),
            s.set(w, h, d),
          );
        } else {
          local.compose(p.set(x, py, z), q.identity(), s.set(w, h, d));
        }
        mesh.setMatrixAt(i * PARTS.length + k, out.multiplyMatrices(root, local));
      });
      ROUND_PARTS.forEach(([py, d, squash], k) => {
        local.compose(p.set(0, py, 0), q.identity(), s.set(d, d * squash, d));
        roundMesh.setMatrixAt(i * ROUND_PARTS.length + k, out.multiplyMatrices(root, local));
      });
      shadow.setMatrixAt(i, out.makeTranslation(person.x, 0.165, person.z));
    });
    mesh.instanceMatrix.needsUpdate = true;
    roundMesh.instanceMatrix.needsUpdate = true;
    shadow.instanceMatrix.needsUpdate = true;
  };

  update(0, 0);
  return { mesh, roundMesh, shadow, update };
}
