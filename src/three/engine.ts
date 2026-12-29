import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { buildWorld } from "./world";
import { createBulbs, createHalos, createPools, createSmoke, createSnow } from "./effects";
import { createPeople } from "./people";
import { clearSigns, refreshSignsWhenFontReady } from "./signs";
import { makeRandom } from "./voxel";

export type TimeOfDay = "dusk" | "night" | "day";

/* -------------------------- Ambiances lumineuses -------------------------- */

const PRESETS = {
  dusk: {
    skyTop: 0x131c46, skyMid: 0x4a467e, skyHorizon: 0xd98a78, fog: 0x6a5580,
    hemiSky: 0x8d93d6, hemiGround: 0x5a3b4c, hemi: 1.15,
    sun: 0xffa477, sunI: 1.5, sunPos: [-38, 22, 26],
    glow: 1.25, halo: 0.42, pool: 0.28, point: 55, stars: 0.35, exposure: 1.05, fogDensity: 0.0052,
  },
  night: {
    skyTop: 0x03061a, skyMid: 0x0d1742, skyHorizon: 0x2b3a78, fog: 0x17214a,
    hemiSky: 0x5a6cc4, hemiGround: 0x1d1a35, hemi: 0.75,
    sun: 0x9db6ff, sunI: 0.85, sunPos: [26, 40, 18],
    glow: 1.5, halo: 0.62, pool: 0.42, point: 85, stars: 1, exposure: 1.1, fogDensity: 0.0062,
  },
  day: {
    skyTop: 0x5d8fd1, skyMid: 0x9dc0e8, skyHorizon: 0xe4eef8, fog: 0xc8d8ec,
    hemiSky: 0xdcebff, hemiGround: 0x8d8290, hemi: 1.25,
    sun: 0xfff0d8, sunI: 1.9, sunPos: [22, 42, 30],
    glow: 0.85, halo: 0.1, pool: 0.03, point: 8, stars: 0, exposure: 0.95, fogDensity: 0.0045,
  },
};

/* ------------------------- Trajectoire scénarisée ------------------------- */

type V = [number, number, number];
interface Keyframe {
  pos: V;
  look: V;
  /** Points de passage entre ce chapitre et le suivant (évitent les obstacles). */
  via?: { pos: V[]; look: V[] };
}

const KEYS: Keyframe[] = [
  // 0 — Ouverture : panorama aérien.
  { pos: [33, 34, 55], look: [0, 1, -6], via: { pos: [[10, 17, 42]], look: [[0, 3, 6]] } },
  // 1 — Plongée dans l'allée des chalets.
  { pos: [2, 9.4, 25], look: [-1.6, 2, 8], via: { pos: [[2.4, 10.4, 17]], look: [[-0.6, 3.5, -4]] } },
  // 2 — Cœur festif : sapin et place.
  { pos: [3.2, 10, 10.5], look: [-0.6, 5.8, -9], via: { pos: [[4, 20, 17]], look: [[0, 3, -8]] } },
  // 3 — Infos pratiques : recul dégagé.
  { pos: [-33, 24, 37], look: [0, 2, -6], via: { pos: [[-18, 36, 40]], look: [[0, 1, -6]] } },
  // 4 — Synthèse & sources : plan d'ensemble avec le Canigó.
  { pos: [0, 30, 62], look: [0, 6, -26] },
];

const ease = (t: number) => t * t * (3 - 2 * t);

export interface EngineOptions {
  onPoi: (id: string) => void;
  markers: Map<string, HTMLElement>;
}

export function createEngine(container: HTMLElement, options: EngineOptions) {
  const mobile = window.matchMedia("(max-width: 820px), (pointer: coarse)").matches;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  // Résolution native (jusqu'à 2×) : première source de « pixelisation » supprimée.
  let pixelRatio = Math.min(window.devicePixelRatio, mobile ? 1.75 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Le décor est statique : les ombres ne sont recalculées que si la lumière bouge.
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.style.display = "block";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(PRESETS.dusk.fog, PRESETS.dusk.fogDensity);
  scene.fog = fog;
  // Éclairage d'environnement (IBL) : les matériaux reçoivent des reflets et
  // une lumière d'appoint douce et directionnelle, fini l'aspect « carton plat ».
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 600);

  clearSigns();
  const world = buildWorld();
  scene.add(world.group);
  refreshSignsWhenFontReady();

  const bulbs = createBulbs(world.bulbs);
  const halos = createHalos(world.halos);
  const pools = createPools(world.pools);
  const smoke = createSmoke(world.smoke);
  const SNOW_MAX = mobile ? 2600 : 5200;
  const snow = createSnow(SNOW_MAX);
  const people = createPeople(mobile);
  scene.add(bulbs.mesh, halos.points, pools.mesh, smoke.mesh, snow.mesh, people.mesh, people.roundMesh, people.shadow);

  /* ----------------------- Post-traitement (qualité) ----------------------
   * Bloom léger (les lumières « bavent » comme de vrais globes), puis SMAA :
   * anti-crénelage bien supérieur au seul MSAA sur les arêtes des voxels. */
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pixelRatio);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.55, 0.82);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  composer.addPass(new SMAAPass());

  /* ------------------------------- Ciel ----------------------------------- */

  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uMid, uHorizon;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 c = mix(uHorizon, uMid, smoothstep(-0.02, 0.16, h));
        c = mix(c, uTop, smoothstep(0.14, 0.6, h));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), skyMaterial);
  scene.add(sky);

  const rand = makeRandom(3);
  const starPositions = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const a = rand() * Math.PI * 2;
    const y = 0.04 + rand() * 0.95;
    const r = Math.sqrt(1 - y * y);
    starPositions.set([Math.cos(a) * r * 400, y * 400, Math.sin(a) * r * 400], i * 3);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const starMaterial = new THREE.PointsMaterial({
    color: 0xdfe8ff, size: 1.8, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false,
  });
  scene.add(new THREE.Points(starGeometry, starMaterial));

  // Lune (disque + halo diffus) et nuages lents formés de volumes sphériques.
  const moonMaterial = new THREE.MeshBasicMaterial({ color: 0xeef3ff, fog: false, transparent: true, opacity: 0.35 });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 18), moonMaterial);
  moon.position.set(-150, 118, -285);
  const moonHaloMaterial = new THREE.MeshBasicMaterial({
    color: 0xbcd2ff, fog: false, transparent: true, opacity: 0.1,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const moonHalo = new THREE.Mesh(new THREE.SphereGeometry(17, 24, 18), moonHaloMaterial);
  moonHalo.position.copy(moon.position);
  scene.add(moon, moonHalo);

  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: 0xf2f4fb, roughness: 1, transparent: true, opacity: 0.34, fog: false, depthWrite: false,
  });
  const cloudGeometry = new THREE.SphereGeometry(1, 14, 10);
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const cloud = new THREE.Group();
    const puffs = 5 + Math.floor(rand() * 4);
    for (let k = 0; k < puffs; k++) {
      const puff = new THREE.Mesh(cloudGeometry, cloudMaterial);
      puff.position.set((k - puffs / 2) * 5 + rand() * 3, (rand() - 0.5) * 1.6, (rand() - 0.5) * 4);
      puff.scale.set(4.5 + rand() * 4, 1.5 + rand() * 0.9, 2.6 + rand() * 1.4);
      cloud.add(puff);
    }
    cloud.position.set(-190 + i * 62 + rand() * 24, 58 + rand() * 26, -150 - rand() * 90);
    clouds.push(cloud);
    scene.add(cloud);
  }

  /* ------------------------------ Lumières -------------------------------- */

  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(mobile ? 1536 : 3072);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 150 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 3;
  scene.add(hemi, sun);

  const points = (
    [[0, 6, -4], [0, 5, -15], [0, 4, 18], [0, 4, 6], [0, 3.8, -22], [-13, 4, -7], [13, 4, -7]] as V[]
  )
    .slice(0, mobile ? 4 : 7)
    .map((p) => {
      const light = new THREE.PointLight(0xffb05c, 40, 22, 1.7);
      light.position.set(...p);
      scene.add(light);
      return light;
    });

  /* ------------------------------ Ambiance -------------------------------- */

  let preset = PRESETS.dusk;
  const sunTarget = new THREE.Vector3(...(preset.sunPos as V));
  const tmpColor = new THREE.Color();
  const num = {
    hemi: preset.hemi, sunI: preset.sunI, glow: preset.glow, halo: preset.halo, pool: preset.pool,
    point: preset.point, stars: preset.stars, exposure: preset.exposure, fogDensity: preset.fogDensity,
  };
  let transition = 3;

  const applyAmbience = (k: number) => {
    const blend = (c: THREE.Color, hex: number) => c.lerp(tmpColor.set(hex), k);
    blend(skyMaterial.uniforms.uTop.value, preset.skyTop);
    blend(skyMaterial.uniforms.uMid.value, preset.skyMid);
    blend(skyMaterial.uniforms.uHorizon.value, preset.skyHorizon);
    blend(fog.color, preset.fog);
    blend(hemi.color, preset.hemiSky);
    blend(hemi.groundColor, preset.hemiGround);
    blend(sun.color, preset.sun);
    for (const key of Object.keys(num) as (keyof typeof num)[]) num[key] += (preset[key] - num[key]) * k;
    sun.position.lerp(sunTarget, k);
    hemi.intensity = num.hemi;
    sun.intensity = num.sunI;
    fog.density = num.fogDensity;
    // La montagne échappe au brouillard : une teinte d'atmosphère la détache du ciel.
    world.farMaterials.forEach((m) => m.emissive.copy(fog.color).multiplyScalar(0.3));
    renderer.toneMappingExposure = num.exposure;
    world.glowMaterial.color.setScalar(num.glow);
    bulbs.material.uniforms.uIntensity.value = num.glow;
    halos.material.uniforms.uStrength.value = num.halo;
    pools.material.opacity = num.pool;
    starMaterial.opacity = num.stars;
    bloomPass.strength = 0.16 + num.glow * 0.2;
    moonMaterial.opacity = num.stars;
    moonHaloMaterial.opacity = num.stars * 0.14;
    cloudMaterial.opacity = 0.36 - num.stars * 0.12;
    points.forEach((p) => (p.intensity = num.point));
  };
  applyAmbience(1);

  /* ------------------------------- Caméra --------------------------------- */

  const curves = KEYS.slice(0, -1).map((k, i) => {
    const next = KEYS[i + 1];
    const curve = (a: V, via: V[] = [], b: V) =>
      new THREE.CatmullRomCurve3([a, ...via, b].map((v) => new THREE.Vector3(...v)), false, "centripetal");
    return { pos: curve(k.pos, k.via?.pos, next.pos), look: curve(k.look, k.via?.look, next.look) };
  });

  let progress = 0;
  let free = false;
  const desiredPos = new THREE.Vector3(...KEYS[0].pos);
  const desiredLook = new THREE.Vector3(...KEYS[0].look);
  const look = desiredLook.clone();
  // Intro : la caméra arrive de plus haut.
  camera.position.copy(desiredPos).multiplyScalar(reduced ? 1 : 1.35);
  const offset = new THREE.Vector2();

  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, {
    enabled: false, enableDamping: true, dampingFactor: 0.07, enablePan: false,
    minDistance: 16, maxDistance: 85, minPolarAngle: 0.15, maxPolarAngle: 1.34,
    rotateSpeed: 0.7, zoomSpeed: 0.8,
  });
  // OrbitControls impose « touch-action: none » : on rend le défilement tactile à la page.
  renderer.domElement.style.touchAction = "pan-y";

  const computeDesired = () => {
    const max = KEYS.length - 1;
    const t = THREE.MathUtils.clamp(progress, 0, max);
    const i = Math.min(Math.floor(t), max - 1);
    const f = ease(t - i);
    curves[i].pos.getPoint(f, desiredPos);
    curves[i].look.getPoint(f, desiredLook);
    // Écran étroit : on recule un peu pour garder la composition.
    const aspect = camera.aspect;
    if (aspect < 1) {
      const pull = 1 + (1 - aspect) * (t < 0.5 || t > 2.5 ? 0.75 : 0.3);
      desiredPos.sub(desiredLook).multiplyScalar(pull).add(desiredLook);
    }
  };

  /* ---------------------------- Redimensionnement ------------------------- */

  let width = 1;
  let height = 1;
  const resize = () => {
    width = container.clientWidth;
    height = container.clientHeight;
    renderer.setSize(width, height);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.fov = width < height ? 54 : 42;
    camera.updateProjectionMatrix();
    halos.material.uniforms.uScale.value = height * pixelRatio * 0.9;
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  /* ------------------------------ Interaction ----------------------------- */

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let down: { x: number; y: number } | null = null;

  const pickPoi = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(world.hitboxes, false)[0]?.object.userData.poi as string | undefined;
  };
  const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
  const onUp = (e: PointerEvent) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7) {
      const id = pickPoi(e);
      if (id) options.onPoi(id);
    }
    down = null;
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || down) return;
    renderer.domElement.style.cursor = pickPoi(e) ? "pointer" : free ? "grab" : "default";
  };
  renderer.domElement.addEventListener("pointerdown", onDown);
  renderer.domElement.addEventListener("pointerup", onUp);
  renderer.domElement.addEventListener("pointermove", onMove);

  /* --------------------------------- Boucle ------------------------------- */

  const projected = new THREE.Vector3();
  const updateMarkers = () => {
    options.markers.forEach((el, id) => {
      const anchor = world.anchors[id];
      if (!anchor) return;
      projected.copy(anchor).project(camera);
      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (-projected.y * 0.5 + 0.5) * height;
      // En visite guidée, on masque les pastilles situées derrière les textes.
      const covered = !free && (width < 900 ? y > height * (progress < 0.5 ? 0.4 : 0.2) : x < Math.min(width * 0.45, 670));
      const visible = !covered && projected.z < 1 && x > 16 && x < width - 16 && y > 70 && y < height - 40;
      el.style.visibility = visible ? "visible" : "hidden";
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    });
  };

  const timer = new THREE.Clock();
  let raf = 0;
  let time = 0;
  let wind = 0;
  let snowAmount = 0.6;
  let frames = 0;
  let fpsTime = 0;
  let shadowFrame = 0;

  const loop = () => {
    raf = requestAnimationFrame(loop);
    const raw = timer.getDelta();
    const dt = Math.min(raw, 0.05);
    time += dt;
    wind += dt * (0.5 + Math.sin(time * 0.17) * 0.9 + Math.sin(time * 0.61) * 0.35);

    if (transition > 0) {
      transition -= dt;
      applyAmbience(1 - Math.exp(-dt * 3));
      if (shadowFrame++ % 4 === 0 || transition <= 0) renderer.shadowMap.needsUpdate = true;
    }

    const k = reduced ? 1 : 1 - Math.exp(-dt * 3.6);
    if (free) {
      controls.target.lerp(projected.set(0, 3, -6), 1 - Math.exp(-dt * 3));
      controls.update();
      look.copy(controls.target);
    } else {
      computeDesired();
      camera.position.lerp(desiredPos, k);
      look.lerp(desiredLook, k);
      camera.lookAt(look);
    }

    // Décentrage : la scène reste visible à côté (ou au-dessus) des panneaux.
    const narrow = width < 900;
    const chapter = Math.min(1, Math.max(0, progress));
    const ox = free || narrow ? 0 : -width * 0.17;
    const oy = free || !narrow ? 0 : height * (0.14 + chapter * 0.06);
    offset.x += (ox - offset.x) * k;
    offset.y += (oy - offset.y) * k;
    camera.setViewOffset(width, height, offset.x, offset.y, width, height);

    bulbs.material.uniforms.uTime.value = time;
    halos.material.uniforms.uTime.value = time;
    snow.material.uniforms.uTime.value = time;
    snow.material.uniforms.uWind.value = wind;
    snow.mesh.count = Math.round(SNOW_MAX * snowAmount);
    smoke.update(time);
    people.update(time, dt);
    // Dérive lente des nuages (bouclée hors champ).
    clouds.forEach((cloud, i) => {
      cloud.position.x += dt * (0.35 + i * 0.06);
      if (cloud.position.x > 240) cloud.position.x = -240;
    });

    composer.render();
    updateMarkers();

    // Résolution adaptative pour tenir ~60 images/seconde.
    frames++;
    fpsTime += raw;
    if (fpsTime > 2.5) {
      if (frames / fpsTime < 45 && pixelRatio > 1) {
        pixelRatio = Math.max(1, pixelRatio - 0.25);
        renderer.setPixelRatio(pixelRatio);
        composer.setPixelRatio(pixelRatio);
        resize();
      }
      frames = 0;
      fpsTime = 0;
    }
  };
  renderer.shadowMap.needsUpdate = true;
  loop();

  return {
    setProgress(value: number) {
      progress = value;
    },
    setTime(value: TimeOfDay) {
      preset = PRESETS[value];
      sunTarget.set(...(preset.sunPos as V));
      transition = 2.5;
    },
    setSnow(value: number) {
      snowAmount = value;
    },
    setFree(value: boolean) {
      free = value;
      controls.enabled = value;
      if (value) controls.target.copy(look);
      renderer.domElement.style.touchAction = value ? "none" : "pan-y";
      renderer.domElement.style.cursor = value ? "grab" : "default";
    },
    zoom(factor: number) {
      if (!free) return;
      const d = camera.position.clone().sub(controls.target);
      d.setLength(THREE.MathUtils.clamp(d.length() * factor, controls.minDistance, controls.maxDistance));
      camera.position.copy(controls.target).add(d);
    },
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(material) ? material : material ? [material] : []).forEach((m) => m.dispose());
      });
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

export type Engine = ReturnType<typeof createEngine>;
