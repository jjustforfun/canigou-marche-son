import * as THREE from "three";
import { makeRandom } from "./voxel";

export interface Light {
  pos: THREE.Vector3;
  color: number;
}

/* ----------------------------- Neige (GPU) -------------------------------- */

export function createSnow(maxCount: number) {
  const rand = makeRandom(99);
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const offsets = new Float32Array(maxCount * 4);
  for (let i = 0; i < offsets.length; i++) offsets[i] = rand();
  geometry.setAttribute("aData", new THREE.InstancedBufferAttribute(offsets, 4));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uWind: { value: 0 },
      uArea: { value: new THREE.Vector3(84, 34, 84) },
      uOpacity: { value: 0.9 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aData;
      uniform float uTime, uWind;
      uniform vec3 uArea;
      varying float vFade;
      void main() {
        float seed = aData.w;
        float speed = 1.1 + seed * 1.6;
        vec3 p;
        p.y = mod(aData.y * uArea.y - uTime * speed, uArea.y);
        p.x = mod(aData.x * uArea.x + uWind + sin(uTime * 0.6 + seed * 40.0) * 0.9, uArea.x) - uArea.x * 0.5;
        p.z = mod(aData.z * uArea.z + cos(uTime * 0.45 + seed * 23.0) * 0.9 + uWind * 0.25, uArea.z) - uArea.z * 0.5;
        float size = 0.05 + pow(seed, 3.0) * 0.11;
        float a = uTime * (0.5 + seed) + seed * 6.28;
        vec3 v = position * size;
        v.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * v.xz;
        vec4 mv = viewMatrix * vec4(p + v, 1.0);
        // Profondeur : les flocons lointains s'estompent, les très proches aussi.
        vFade = smoothstep(1.5, 7.0, -mv.z) * (1.0 - smoothstep(55.0, 125.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vFade;
      void main() {
        gl_FragColor = vec4(0.93, 0.96, 1.0, uOpacity * vFade);
      }
    `,
  });

  const mesh = new THREE.InstancedMesh(geometry, material, maxCount);
  const identity = new THREE.Matrix4();
  for (let i = 0; i < maxCount; i++) mesh.setMatrixAt(i, identity);
  mesh.frustumCulled = false;
  return { mesh, material };
}

/* ------------------- Ampoules scintillantes + halos ----------------------- */

export function createBulbs(bulbs: Light[]) {
  const rand = makeRandom(5);
  // Ampoules sphériques : un globe de verre, pas un dé lumineux.
  const geometry = new THREE.SphereGeometry(0.095, 10, 8);
  geometry.scale(1, 1.2, 1);
  const colors = new Float32Array(bulbs.length * 3);
  const phases = new Float32Array(bulbs.length);
  const c = new THREE.Color();
  bulbs.forEach((b, i) => {
    c.set(b.color).toArray(colors, i * 3);
    phases[i] = rand() * 100;
  });
  geometry.setAttribute("aColor", new THREE.InstancedBufferAttribute(colors, 3));
  geometry.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uIntensity: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aPhase;
      uniform float uTime, uIntensity;
      varying vec3 vColor;
      void main() {
        float tw = 0.85 + 0.25 * sin(uTime * (1.3 + fract(aPhase) * 2.0) + aPhase) + 0.1 * sin(uTime * 5.3 + aPhase * 3.0);
        vColor = aColor * tw * (0.45 + uIntensity * 0.75);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        gl_FragColor = vec4(vColor, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.InstancedMesh(geometry, material, bulbs.length);
  const m = new THREE.Matrix4();
  bulbs.forEach((b, i) => mesh.setMatrixAt(i, m.makeTranslation(b.pos.x, b.pos.y, b.pos.z)));
  mesh.computeBoundingSphere();
  return { mesh, material };
}

export function createHalos(halos: (Light & { size: number })[]) {
  const rand = makeRandom(11);
  const positions = new Float32Array(halos.length * 3);
  const colors = new Float32Array(halos.length * 3);
  const sizes = new Float32Array(halos.length);
  const phases = new Float32Array(halos.length);
  const c = new THREE.Color();
  halos.forEach((h, i) => {
    h.pos.toArray(positions, i * 3);
    c.set(h.color).toArray(colors, i * 3);
    sizes[i] = h.size;
    phases[i] = rand() * 100;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uStrength: { value: 0.5 }, uScale: { value: 600 } },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize, aPhase;
      uniform float uTime, uScale;
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        vColor = aColor;
        vPulse = 0.8 + 0.2 * sin(uTime * (1.3 + fract(aPhase) * 2.0) + aPhase);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(aSize * uScale / -mv.z, 140.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uStrength;
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = pow(max(0.0, 1.0 - d), 2.2);
        gl_FragColor = vec4(vColor, a * uStrength * vPulse);
        #include <colorspace_fragment>
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  return { points, material };
}

/* ---------------------- Flaques de lumière sur la neige ------------------- */

function radialTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.45, "rgba(255,255,255,0.4)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function createPools(pools: (Light & { size: number })[]) {
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    map: radialTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.3,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, pools.length);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  pools.forEach((p, i) => {
    m.compose(p.pos, new THREE.Quaternion(), new THREE.Vector3(p.size, 1, p.size));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(p.color));
  });
  mesh.computeBoundingSphere();
  mesh.renderOrder = 1;
  return { mesh, material };
}

/* --------------------------------- Fumée ---------------------------------- */

export function createSmoke(sources: THREE.Vector3[]) {
  const PUFFS = 14;
  const material = new THREE.MeshLambertMaterial({
    color: 0xd9dbe8,
    emissive: 0x333848,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  // Volutes sphériques aplaties plutôt que cubes de brume.
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 12, 9), material, sources.length * PUFFS);
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const update = (time: number) => {
    let n = 0;
    sources.forEach((s, k) => {
      for (let i = 0; i < PUFFS; i++) {
        const t = (time * 0.11 + i / PUFFS + k * 0.37) % 1;
        const scale = (0.12 + t * 0.55) * Math.min(1, (1 - t) * 2.5);
        dummy.position.set(
          s.x + t * t * 2.2 + Math.sin(t * 9 + k + i) * 0.22,
          s.y + t * 3.8,
          s.z + Math.cos(t * 7 + i * 1.7) * 0.25,
        );
        dummy.rotation.set(t * 2, i + t * 3, 0);
        dummy.scale.set(scale, scale * 0.72, scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(n++, dummy.matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { mesh, update };
}
