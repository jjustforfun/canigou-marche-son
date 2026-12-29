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
/** Formes primitives mélangées aux cubes : casser les silhouettes « tout-cube ». */
export type Shape = "box" | "ball" | "cone";

interface Instance {
  shape: Shape;
  m: THREE.Matrix4;
  c: THREE.Color;
}

export class VoxelBuilder {
  private layers: Record<Layer, Instance[]> = { matte: [], snow: [], glow: [] };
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
    this.layers[layer].push({ shape: "box", m: this.matrix.clone().multiply(local), c });
  }

  /** Primitive organique (sphère facettée ou cône) : feuillages, tas de neige, boules… */
  shape(
    kind: Exclude<Shape, "box">,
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
    if (layer === "matte") c.multiplyScalar(0.92 + this.rand() * 0.16);
    this.layers[layer].push({ shape: kind, m: this.matrix.clone().multiply(local), c });
  }

  ball(x: number, y: number, z: number, w: number, h: number, d: number, color: number, layer: Layer = "matte") {
    this.shape("ball", x, y, z, w, h, d, color, layer);
  }

  cone(x: number, y: number, z: number, w: number, h: number, d: number, color: number, layer: Layer = "matte", rotY = 0) {
    this.shape("cone", x, y, z, w, h, d, color, layer, rotY);
  }

  build(materials: Record<Layer, THREE.Material>): THREE.InstancedMesh[] {
    const geometries: Record<Shape, THREE.BufferGeometry> = {
      box: new THREE.BoxGeometry(1, 1, 1),
      // Icosaèdre détail 1 : facettes douces qui accrochent la lumière, très bon marché.
      ball: new THREE.IcosahedronGeometry(0.5, 1),
      cone: new THREE.ConeGeometry(0.5, 1, 7),
    };
    const meshes: THREE.InstancedMesh[] = [];
    (Object.keys(this.layers) as Layer[]).forEach((key) => {
      (Object.keys(geometries) as Shape[]).forEach((shape) => {
        const items = this.layers[key].filter((i) => i.shape === shape);
        if (!items.length) return;
        const mesh = new THREE.InstancedMesh(geometries[shape], materials[key], items.length);
        items.forEach((item, i) => {
          mesh.setMatrixAt(i, item.m);
          mesh.setColorAt(i, item.c);
        });
        mesh.castShadow = key !== "glow";
        mesh.receiveShadow = key !== "glow";
        mesh.computeBoundingSphere();
        meshes.push(mesh);
      });
    });
    return meshes;
  }
}

/**
 * Micro-détail de surface injecté dans un MeshStandardMaterial : grain
 * procédural basé sur la position monde (donc indépendant de la taille des
 * boîtes), variation de rugosité et, pour la neige, scintillement cristallin.
 * C'est ce qui supprime l'aspect « plastique lisse / pixel plat » des faces.
 */
export function addSurfaceDetail(
  material: THREE.MeshStandardMaterial,
  opts: { grain?: number; frequency?: number; sparkle?: boolean } = {},
) {
  const grain = opts.grain ?? 0.09;
  const frequency = opts.frequency ?? 7;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDetailWorldPos;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        #ifdef USE_INSTANCING
          vDetailWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vDetailWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`,
      );
    shader.fragmentShader = (
      `varying vec3 vDetailWorldPos;
      float detailHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float detailNoise(vec3 p) {
        return detailHash(floor(p)) * 0.55 + detailHash(floor(p * 2.7)) * 0.3 + detailHash(floor(p * 6.1)) * 0.15;
      }
      `
    ) + shader.fragmentShader
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float detailN = detailNoise(vDetailWorldPos * ${frequency.toFixed(1)});
        diffuseColor.rgb *= ${(1 - grain).toFixed(3)} + ${(grain * 2).toFixed(3)} * detailN;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (detailN - 0.5) * 0.22, 0.05, 1.0);`,
      );
    if (opts.sparkle) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 viewDirD = normalize(vViewPosition);
          float glintCell = detailHash(floor(vDetailWorldPos * 21.0));
          float fresD = pow(1.0 - abs(dot(normal, viewDirD)), 1.5);
          float sparkleD = step(0.9965, glintCell) * (0.25 + 0.75 * fresD);
          totalEmissiveRadiance += vec3(0.85, 0.92, 1.0) * sparkleD * 0.28;
        }`,
      );
    }
  };
  // Force un programme distinct par jeu de paramètres.
  material.customProgramCacheKey = () => `detail-${grain}-${frequency}-${opts.sparkle ? 1 : 0}`;
  return material;
}
