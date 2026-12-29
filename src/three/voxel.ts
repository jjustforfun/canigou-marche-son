import * as THREE from "three";

/** Familles de matériaux : un seul InstancedMesh (donc un draw call) par famille. */
export type Layer = "matte" | "snow" | "glow";

/** Générateur pseudo-aléatoire déterministe : le diorama est identique à chaque visite. */
export function makeRandom(seed = 1337) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Accumule des boîtes (position centre + dimensions) puis les convertit en
 * InstancedMesh. `push/pop` permet de modéliser un objet en coordonnées locales
 * puis de le placer et l'orienter dans la scène.
 */
export class VoxelBuilder {
  private layers: Record<Layer, { m: THREE.Matrix4[]; c: THREE.Color[] }> = {
    matte: { m: [], c: [] },
    snow: { m: [], c: [] },
    glow: { m: [], c: [] },
  };
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private rand = makeRandom(7);

  get matrix() {
    return this.stack[this.stack.length - 1];
  }

  push(x: number, y: number, z: number, rotY = 0) {
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
    this.stack.push(this.matrix.clone().multiply(m));
  }

  pop() {
    this.stack.pop();
  }

  /** Convertit un point local en coordonnées monde. */
  world(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.matrix);
  }

  box(
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    color: number,
    layer: Layer = "matte",
    rotY = 0,
  ) {
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
      new THREE.Vector3(w, h, d),
    );
    const c = new THREE.Color(color);
    // Légère variation de teinte : évite l'aspect « plastique uni ».
    if (layer === "matte") c.multiplyScalar(0.94 + this.rand() * 0.12);
    this.layers[layer].m.push(this.matrix.clone().multiply(local));
    this.layers[layer].c.push(c);
  }

  build(materials: Record<Layer, THREE.Material>): THREE.InstancedMesh[] {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    return (Object.keys(this.layers) as Layer[]).map((key) => {
      const { m, c } = this.layers[key];
      const mesh = new THREE.InstancedMesh(geometry, materials[key], m.length);
      m.forEach((matrix, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, c[i]);
      });
      mesh.castShadow = key !== "glow";
      mesh.receiveShadow = key !== "glow";
      mesh.computeBoundingSphere();
      return mesh;
    });
  }
}
