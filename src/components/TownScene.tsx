import { RefObject, useEffect, useRef } from "react";
import * as THREE from "three";
import { VoiceState } from "../types";

export type SpotId = "garbage" | "electricity" | "road" | "water" | "schemes" | "more";
/** "ok" = nothing reported; the rest follow the newest complaint about that problem */
export type SpotState = "ok" | "submitted" | "review" | "assigned" | "resolved";
export type SpotStates = Record<SpotId, SpotState>;

interface TownSceneProps {
  voiceState: VoiceState;
  volumeLevel: number;
  spots: SpotStates;
  /** The camera flies to `id` each time `key` changes */
  focus: { id: SpotId | null; key: number; seconds: number };
  /** Labels the scene keeps attached to their place in the town */
  labels: RefObject<Partial<Record<SpotId, HTMLElement | null>>>;
}

type SceneInput = Omit<TownSceneProps, "labels">;

const MASCOT_URL = "/assets/aistudio/Friendly_Assamese_Robot_Mascot_f96ec44e.png";
/** `label` is where the tip of the label points, relative to the place */
const SPOTS: Record<SpotId, { x: number; z: number; label: [number, number, number] }> = {
  electricity: { x: -3.1, z: 0, label: [0.75, 2.9, 0.9] },
  schemes: { x: 2.7, z: -0.2, label: [0, 3.3, 0] },
  garbage: { x: -3.2, z: 5.6, label: [0, 1.3, 0] },
  road: { x: 2.4, z: 5.9, label: [0, 0.7, 0] },
  water: { x: 8.6, z: -1.6, label: [0, 2.4, 0] },
  more: { x: 7.7, z: 5.2, label: [0, 4.7, 0] },
};

function createTown(
  host: HTMLElement,
  input: SceneInput,
  labels: TownSceneProps["labels"],
): () => void {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y";
  host.append(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
  scene.add(new THREE.HemisphereLight("#FFFFFF", "#D9A24A", 2));
  const sun = new THREE.DirectionalLight("#FFF1D0", 2.6);
  sun.position.set(-7, 16, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 45 });
  sun.shadow.normalBias = 0.05;
  scene.add(sun);

  // --- Small building kit -----------------------------------------------------
  const materials = new Map<string, THREE.MeshLambertMaterial>();
  const paint = (color: string) => {
    let material = materials.get(color);
    if (!material) {
      material = new THREE.MeshLambertMaterial({ color, flatShading: true });
      materials.set(color, material);
    }
    return material;
  };
  const add = (
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: string | THREE.Material,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const mesh = new THREE.Mesh(
      geometry,
      typeof material === "string" ? paint(material) : material,
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const tube = (top: number, bottom: number, h: number, sides = 12) =>
    new THREE.CylinderGeometry(top, bottom, h, sides);
  const groupAt = (x: number, z: number, parent: THREE.Object3D = scene) => {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    parent.add(group);
    return group;
  };

  // --- Island, river and road ---------------------------------------------------
  const outline = new THREE.Shape();
  const [hw, hd, r] = [10.4, 7.4, 1.8];
  outline.moveTo(-hw + r, -hd);
  outline.lineTo(hw - r, -hd);
  outline.quadraticCurveTo(hw, -hd, hw, -hd + r);
  outline.lineTo(hw, hd - r);
  outline.quadraticCurveTo(hw, hd, hw - r, hd);
  outline.lineTo(-hw + r, hd);
  outline.quadraticCurveTo(-hw, hd, -hw, hd - r);
  outline.lineTo(-hw, -hd + r);
  outline.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const slab = (depth: number) => {
    const geometry = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false });
    geometry.rotateX(Math.PI / 2);
    return geometry;
  };
  add(scene, slab(0.45), "#8FD062");
  add(scene, slab(1.1), "#C7773E", 0, -0.45);

  const ribbon = (
    curve: THREE.Curve<THREE.Vector3>,
    width: number,
    color: string,
    y: number,
    segments = 120,
  ) => {
    const points: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= segments; i += 1) {
      const p = curve.getPointAt(i / segments);
      const dir = curve.getTangentAt(i / segments);
      const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(width / 2);
      points.push(p.x + side.x, y, p.z + side.z, p.x - side.x, y, p.z - side.z);
      if (i < segments) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const material = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
    const mesh = add(scene, geometry, material);
    mesh.castShadow = false;
    return mesh;
  };
  const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  const river = new THREE.CatmullRomCurve3([v(-9.1, -6.9), v(-8.3, -3), v(-9, 1), v(-8.2, 4), v(-8.9, 6.6)]);
  ribbon(river, 1.9, "#4FB8E8", 0.02);
  const loop = new THREE.CatmullRomCurve3(
    [v(-5.4, 3.6), v(0, 3.6), v(5.4, 3.6), v(6.4, 2.6), v(6.4, -2.6), v(5.4, -3.6), v(0, -3.6), v(-5.4, -3.6), v(-6.4, -2.6), v(-6.4, 2.6)],
    true,
    "catmullrom",
    0.35,
  );
  ribbon(loop, 1.5, "#F4EBDD", 0.02);
  ribbon(loop, 1.2, "#59607E", 0.03);
  ribbon(new THREE.LineCurve3(v(2.4, 3.6), v(2.4, 7.4)), 1.2, "#59607E", 0.035, 2);
  for (let i = 0; i < 40; i += 1) {
    const p = loop.getPointAt(i / 40);
    const dir = loop.getTangentAt(i / 40);
    const dash = add(scene, box(0.06, 0.01, 0.36), "#FFFFFF", p.x, 0.045, p.z);
    dash.rotation.y = Math.atan2(dir.x, dir.z);
    dash.castShadow = false;
  }

  // --- Houses and trees: they bounce with the voice ------------------------------
  const bouncy: Array<{ object: THREE.Object3D; phase: number }> = [];
  const bounce = <T extends THREE.Object3D>(object: T): T => {
    bouncy.push({ object, phase: object.position.x * 0.6 + object.position.z * 0.4 });
    return object;
  };
  const gable = (w: number, h: number, d: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(0, h);
    shape.lineTo(w / 2, 0);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
    geometry.translate(0, 0, -d / 2);
    return geometry;
  };
  const house = (
    x: number,
    z: number,
    roof: string,
    w = 1.5,
    h = 1.05,
    windows: string | THREE.Material = "#8FD3F0",
  ) => {
    const home = bounce(groupAt(x, z));
    add(home, box(w, h, 1.3), "#FFFBF2", 0, h / 2);
    add(home, box(w + 0.06, 0.2, 1.36), "#E9D8BE", 0, 0.1);
    add(home, gable(w + 0.4, 0.75, 1.7), roof, 0, h);
    add(home, box(0.34, 0.62, 0.06), "#A65A32", 0, 0.33, 0.67);
    for (const side of [-1, 1]) {
      add(home, box(0.26, 0.3, 0.05), windows, side * w * 0.3, h * 0.6, 0.67);
      add(home, box(0.05, 0.32, 0.3), windows, (w / 2 + 0.01), h * 0.55, side * 0.32);
    }
    return home;
  };
  const [red, teal, navy] = ["#E8553A", "#1FA39A", "#3D5BB8"];
  house(-4.6, -5.7, teal);
  house(-2, -5.8, red, 1.7, 1.3);
  house(0.6, -5.6, navy);
  house(3.2, -5.8, red);
  house(5.7, -5.6, teal, 1.6, 1.25);
  house(8.4, -4.7, navy);
  house(8.7, 1.4, red);
  house(-6, 5.8, navy, 1.3);
  house(-0.3, 5.8, teal);
  const tree = (x: number, z: number, size: number) => {
    const plant = bounce(groupAt(x, z));
    add(plant, tube(0.07, 0.1, 0.6, 6), "#8A5A35", 0, 0.3);
    add(plant, new THREE.IcosahedronGeometry(size, 1), "#3FA35A", 0, 0.55 + size * 0.8);
  };
  const trees = [
    [-6.6, -6.2, 0.55], [-3.3, -6.6, 0.4], [1.9, -6.5, 0.45], [7.1, -6.4, 0.5], [9.5, -2.9, 0.4],
    [9.6, 3.2, 0.5], [-4.8, 1.7, 0.4], [-0.4, 1.8, 0.45], [0.2, -1.7, 0.5], [4.9, 1.6, 0.4],
    [-5, 6.6, 0.4], [4.4, 6.6, 0.45], [5, -1.9, 0.35],
  ];
  for (const [x, z, size] of trees) tree(x, z, size);

  // --- Town hall: government schemes ---------------------------------------------
  const hall = bounce(groupAt(SPOTS.schemes.x, SPOTS.schemes.z));
  add(hall, box(3, 0.25, 2), "#E9D8BE", 0, 0.12);
  add(hall, box(2.5, 1.2, 1.4), "#FFFBF2", 0, 0.85);
  for (let i = -2; i <= 2; i += 1) add(hall, tube(0.09, 0.09, 1.2, 8), "#FFFFFF", i * 0.52, 0.85, 0.85);
  add(hall, box(2.8, 0.2, 1.9), "#E8553A", 0, 1.55);
  add(hall, new THREE.SphereGeometry(0.68, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), "#FFC83D", 0, 1.65);
  add(hall, tube(0.03, 0.03, 0.9, 6), "#59607E", 0, 2.7);
  const flag = add(hall, box(0.55, 0.32, 0.03), "#E8553A", 0.29, 2.98);

  // --- Problem places. Every one has a broken and a working look --------------------
  const glow = new THREE.MeshLambertMaterial({ color: "#FFD84D", emissive: "#FFB300" });
  house(-3.8, 0.1, red, 1.5, 1.1, glow);
  const poles = groupAt(SPOTS.electricity.x, SPOTS.electricity.z);
  const pole = (x: number, z: number) => {
    const post = groupAt(x, z, poles);
    add(post, tube(0.06, 0.08, 2.7, 8), "#7A5B45", 0, 1.35);
    add(post, box(0.9, 0.08, 0.08), "#7A5B45", 0, 2.45);
    return post;
  };
  const brokenPole = pole(0.75, 0.9);
  pole(1.6, -1.2);
  const wireMaterial = new THREE.LineBasicMaterial({ color: "#2A3050" });
  const wire = (from: THREE.Vector3, to: THREE.Vector3) => {
    const middle = from.clone().lerp(to, 0.5).setY(Math.min(from.y, to.y) - 0.35);
    const points = new THREE.QuadraticBezierCurve3(from, middle, to).getPoints(14);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), wireMaterial);
    poles.add(line);
    return line;
  };
  const goodWires = [-0.4, 0.4].map((o) =>
    wire(new THREE.Vector3(0.75 + o, 2.48, 0.9), new THREE.Vector3(1.6 + o, 2.48, -1.2)),
  );
  const cutWire = wire(new THREE.Vector3(1.2, 2.48, -1.2), new THREE.Vector3(1.35, 0.25, 0.3));
  const spark = add(poles, new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: "#FF5A36" }), 1.35, 0.35, 0.3);

  const bins = groupAt(SPOTS.garbage.x, SPOTS.garbage.z);
  for (const [x, color] of [[-0.45, "#1FA39A"], [0.4, "#3D5BB8"]] as const) {
    add(bins, box(0.62, 0.8, 0.6), color, x, 0.4);
    add(bins, box(0.7, 0.1, 0.68), "#2A3050", x, 0.85);
  }
  const heap = groupAt(0, 0.75, bins);
  const scraps = ["#E8553A", "#FFFBF2", "#2A3050", "#A65A32", "#4FB8E8", "#59607E"];
  for (let i = 0; i < 22; i += 1) {
    const angle = i * 2.4;
    const spread = Math.sqrt(i / 22) * 0.95;
    const scrap = add(
      heap,
      i % 3 ? new THREE.DodecahedronGeometry(0.2) : box(0.3, 0.22, 0.26),
      scraps[i % scraps.length],
      Math.cos(angle) * spread * 1.2,
      0.12 + (1 - spread) * 0.45,
      Math.sin(angle) * spread * 0.6,
    );
    scrap.rotation.set(i, i * 2, i * 3);
  }

  const roadworks = groupAt(SPOTS.road.x, SPOTS.road.z);
  const hole = groupAt(0, 0, roadworks);
  const flat = (mesh: THREE.Mesh) => {
    mesh.scale.y = 0.03;
    mesh.castShadow = false;
  };
  flat(add(hole, new THREE.DodecahedronGeometry(0.52), "#8B6B52", 0, 0.045));
  flat(add(hole, new THREE.DodecahedronGeometry(0.38), "#1D2140", 0.02, 0.06));
  for (const [x, z] of [[-0.45, -0.75], [0.45, -0.7], [0.5, 0.65]]) {
    add(hole, tube(0.02, 0.14, 0.4, 10), "#FF6B2C", x, 0.24, z);
    add(hole, box(0.32, 0.05, 0.32), "#FF6B2C", x, 0.06, z);
  }
  const patch = add(roadworks, box(1.05, 0.02, 1.1), "#3E4566", 0, 0.05);
  patch.castShadow = false;

  const waterworks = groupAt(SPOTS.water.x, SPOTS.water.z);
  for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
    add(waterworks, tube(0.05, 0.05, 1.1, 6), "#59607E", x, 0.55, z);
  }
  add(waterworks, tube(0.68, 0.68, 0.85, 16), "#4FA7E0", 0, 1.5);
  add(waterworks, new THREE.ConeGeometry(0.78, 0.35, 16), "#3D5BB8", 0, 2.1);
  const pipe = add(waterworks, tube(0.1, 0.1, 1.3, 10), "#59607E", -0.75, 0.3, 0.1);
  pipe.rotation.z = Math.PI / 2;
  const puddle = groupAt(-0.95, 0.35, waterworks);
  flat(add(puddle, new THREE.SphereGeometry(0.75, 20, 10), "#4FB8E8", 0, 0.03));
  const drops = Array.from({ length: 9 }, () =>
    add(puddle, new THREE.SphereGeometry(0.075, 8, 6), "#4FB8E8"),
  );

  // --- Vans --------------------------------------------------------------------
  const makeVan = (color: string) => {
    const van = groupAt(0, 0);
    add(van, box(0.62, 0.55, 0.85), color, 0, 0.48, -0.2);
    add(van, box(0.6, 0.38, 0.4), "#FFFBF2", 0, 0.39, 0.42);
    add(van, box(0.5, 0.2, 0.05), "#2A3050", 0, 0.47, 0.62);
    for (const [x, z] of [[-0.3, -0.35], [0.3, -0.35], [-0.3, 0.38], [0.3, 0.38]]) {
      const wheel = add(van, tube(0.15, 0.15, 0.1, 12), "#1D2140", x, 0.15, z);
      wheel.rotation.z = Math.PI / 2;
    }
    const lamp = add(van, box(0.2, 0.12, 0.14), new THREE.MeshBasicMaterial({ color: "#FF5A36" }), 0, 0.82, 0);
    return { van, lamp };
  };
  const traffic = [
    { ...makeVan("#FFC83D"), at: 0 },
    { ...makeVan("#1FA39A"), at: 0.5 },
  ];
  const boat = groupAt(0, 0);
  add(boat, box(0.4, 0.16, 1.3), "#A65A32", 0, 0.12);
  add(boat, box(0.34, 0.3, 0.55), "#FFFBF2", 0, 0.32);

  // --- What each place looks like at each step ------------------------------------
  const repair = (Object.keys(SPOTS) as SpotId[]).map((id) => {
    const place = groupAt(SPOTS[id].x, SPOTS[id].z);
    const { van, lamp } = makeVan("#3D5BB8");
    van.position.set(-1.7, 0, id === "road" ? 0.2 : 1.5);
    van.rotation.y = Math.PI / 2;
    place.add(van);
    const lens = groupAt(0, 0, place);
    add(lens, new THREE.TorusGeometry(0.36, 0.075, 10, 28), "#1D2547");
    add(
      lens,
      new THREE.CircleGeometry(0.34, 24),
      new THREE.MeshBasicMaterial({ color: "#BDEBFF", transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
    ).castShadow = false;
    const handle = add(lens, tube(0.075, 0.075, 0.55, 8), "#E8553A", 0.42, -0.42);
    handle.rotation.z = Math.PI / 4;
    return { id, van, lamp, lens, state: "" as SpotState | "" };
  });
  const isBroken = (state: SpotState) => state !== "ok" && state !== "resolved";
  const applyState = (id: SpotId, state: SpotState) => {
    const broken = isBroken(state);
    if (id === "electricity") {
      brokenPole.rotation.z = broken ? -0.32 : 0;
      goodWires.forEach((line) => (line.visible = !broken));
      cutWire.visible = broken;
      spark.visible = broken;
      glow.color.set(broken ? "#4A5270" : "#FFD84D");
      glow.emissive.set(broken ? "#000000" : "#FFB300");
    } else if (id === "garbage") heap.visible = broken;
    else if (id === "road") {
      hole.visible = broken;
      patch.visible = state === "resolved";
    } else if (id === "water") puddle.visible = broken;
  };

  // --- Confetti when something is solved -------------------------------------------
  const CONFETTI = 70;
  const confetti = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.17, 0.24),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    CONFETTI,
  );
  confetti.frustumCulled = false;
  confetti.visible = false;
  ["#E8553A", "#1FA39A", "#FFFFFF", "#3D5BB8", "#46AF5B"].forEach((color, c, all) => {
    for (let i = c; i < CONFETTI; i += all.length) confetti.setColorAt(i, new THREE.Color(color));
  });
  scene.add(confetti);
  let party = { time: 99, x: 0, z: 0 };

  // --- Gargee, with sound rings on the ground ----------------------------------------
  const texture = new THREE.TextureLoader().load(MASCOT_URL);
  texture.colorSpace = THREE.SRGBColorSpace;
  const gargee = new THREE.Mesh(
    new THREE.PlaneGeometry(2 / 3, 1).translate(0, 0.49, 0),
    new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5, transparent: true }),
  );
  gargee.position.set(SPOTS.more.x, 0, SPOTS.more.z);
  scene.add(gargee);
  const rings = [0, 1, 2].map(() => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, depthWrite: false }),
    );
    ring.position.set(SPOTS.more.x, 0.06, SPOTS.more.z);
    scene.add(ring);
    return ring;
  });

  // --- Interaction ------------------------------------------------------------------
  let yaw = 0;
  let yawTarget = 0;
  let dragFrom: { x: number; yaw: number } | null = null;
  canvas.addEventListener("pointerdown", (event) => {
    dragFrom = { x: event.clientX, yaw: yawTarget };
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("pointermove", (event) => {
    if (dragFrom) yawTarget = dragFrom.yaw - (event.clientX - dragFrom.x) * 0.006;
  });
  const endDrag = () => {
    dragFrom = null;
    canvas.style.cursor = "grab";
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  let width = 1;
  let height = 1;
  const resize = () => {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  const dummy = new THREE.Object3D();
  const projected = new THREE.Vector3();
  const target = new THREE.Vector3(0, 0.6, 0);
  const wanted = new THREE.Vector3();
  let time = 0;
  let last = performance.now();
  let volume = 0;
  let zoom = 1;
  let focusKey = input.focus.key;
  let focusLeft = 0;

  renderer.setAnimationLoop((now) => {
    // The first frame can carry a time from before the scene was built
    const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.05);
    last = now;
    const step = still ? 0 : dt;
    const ease = still ? 1 : 1 - Math.exp(-dt * 5);
    time += step;

    const mood = input.voiceState;
    const loudness =
      mood === "listening"
        ? input.volumeLevel
        : mood === "speaking" && !still
          ? 0.35 + 0.25 * Math.sin(time * 9) * Math.sin(time * 3.7)
          : 0;
    volume += (loudness - volume) * ease;

    // Camera
    if (input.focus.key !== focusKey) {
      focusKey = input.focus.key;
      focusLeft = input.focus.seconds;
    }
    focusLeft = Math.max(0, focusLeft - dt);
    const focused = focusLeft > 0 && input.focus.id ? SPOTS[input.focus.id] : null;
    if (focused) wanted.set(focused.x, 1, focused.z);
    else {
      // On tall screens the town sits lower, clear of the headline
      const spare = Math.max(0, 12.4 / (width / height) - 8.6);
      wanted.set(0, 0.6 + spare * 0.45, 0);
    }
    target.lerp(wanted, ease * 0.7);
    zoom += ((focused ? 1.5 : 1) - zoom) * ease * 0.7;
    yaw += (yawTarget - yaw) * ease;
    const angle = 0.62 + yaw + Math.sin(time * 0.22) * 0.05;
    camera.position.set(
      target.x + Math.sin(angle) * 34,
      target.y + 25,
      target.z + Math.cos(angle) * 34,
    );
    camera.lookAt(target);
    const halfHeight = Math.max(8.6, 12.4 / (width / height)) / zoom;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.right = halfHeight * (width / height);
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Complaint steps
    for (const spot of repair) {
      const state = input.spots[spot.id];
      if (state !== spot.state) {
        const justSolved = state === "resolved" && spot.state !== "" && isBroken(spot.state);
        applyState(spot.id, state);
        spot.state = state;
        if (justSolved && !still) party = { time: 0, x: SPOTS[spot.id].x, z: SPOTS[spot.id].z };
      }
      const vanSize = spot.van.scale.x + ((state === "assigned" ? 1 : 0) - spot.van.scale.x) * ease;
      spot.van.scale.setScalar(Math.max(0.001, vanSize));
      spot.van.visible = vanSize > 0.02;
      spot.van.position.y = state === "assigned" ? Math.abs(Math.sin(time * 5)) * 0.04 : 0;
      spot.lamp.visible = still || time % 0.6 < 0.3;
      const lensSize = spot.lens.scale.x + ((state === "review" ? 1 : 0) - spot.lens.scale.x) * ease;
      spot.lens.scale.setScalar(Math.max(0.001, lensSize));
      spot.lens.visible = lensSize > 0.02;
      spot.lens.position.set(Math.sin(time * 1.3) * 0.7 + 0.5, 1.1 + Math.sin(time * 2.1) * 0.15, 1);
      spot.lens.rotation.y = angle;
    }
    spark.scale.setScalar(0.7 + Math.abs(Math.sin(time * 17) * Math.sin(time * 5)) * 1.1);
    spark.rotation.y = time * 9;
    drops.forEach((drop, i) => {
      const phase = (time * 1.1 + i / drops.length) % 1;
      const way = i * 2.1;
      drop.position.set(
        Math.cos(way) * phase * 0.7,
        0.25 + phase * 2.6 - phase * phase * 2.8,
        Math.sin(way) * phase * 0.5,
      );
    });

    // Town life
    for (const { object, phase } of bouncy) {
      const hop = Math.abs(Math.sin(time * 6 - phase)) * volume * 0.55;
      object.scale.set(1 - hop * 0.2, 1 + hop, 1 - hop * 0.2);
    }
    traffic.forEach(({ van, at }) => {
      const t = (at + time * 0.022) % 1;
      const p = loop.getPointAt(t);
      const dir = loop.getTangentAt(t);
      van.position.set(p.x, 0.03, p.z);
      van.rotation.y = Math.atan2(dir.x, dir.z);
    });
    const sail = 0.5 + Math.sin(time * 0.16) * 0.42;
    const boatAt = river.getPointAt(sail);
    const boatDir = river.getTangentAt(sail);
    boat.position.set(boatAt.x, Math.sin(time * 2) * 0.03, boatAt.z);
    boat.rotation.y = Math.atan2(boatDir.x, boatDir.z);
    flag.rotation.y = Math.sin(time * 3) * 0.25;

    // Gargee
    const thinking = mood === "processing" ? Math.sin(time * 5) * 0.08 : 0;
    gargee.rotation.set(0, angle, thinking);
    gargee.scale.set(4.6 * (1 - volume * 0.03), 4.6 * (1 + volume * 0.05), 1);
    gargee.position.y = Math.abs(Math.sin(time * 6)) * volume * 0.35;
    rings.forEach((ring, i) => {
      const phase = (time * 0.7 + i / 3) % 1;
      const active = mood === "listening" || mood === "speaking";
      ring.scale.setScalar(0.8 + phase * (2 + volume * 2));
      ring.material.opacity = active ? 1 - phase : 0;
    });

    party.time += step;
    confetti.visible = party.time < 2.4;
    if (confetti.visible) {
      for (let i = 0; i < CONFETTI; i += 1) {
        const way = i * 2.4;
        const speed = 0.8 + ((i * 0.618) % 1) * 1.6;
        const t = party.time;
        dummy.position.set(
          party.x + Math.cos(way) * speed * t,
          Math.max(0.08, 1 + (4 + speed * 1.6) * t - 4.2 * t * t),
          party.z + Math.sin(way) * speed * t,
        );
        dummy.rotation.set(t * 6 + i, t * 4 + i, i);
        dummy.updateMatrix();
        confetti.setMatrixAt(i, dummy.matrix);
      }
      confetti.instanceMatrix.needsUpdate = true;
    }

    // Keep the page's labels on their places
    for (const id of Object.keys(SPOTS) as SpotId[]) {
      const label = labels.current?.[id];
      if (!label) continue;
      const spot = SPOTS[id];
      const [dx, dy, dz] = spot.label;
      projected.set(spot.x + dx, dy, spot.z + dz).project(camera);
      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (0.5 - projected.y * 0.5) * height;
      const half = label.offsetWidth / 2 + 4;
      const visible = x > -20 && x < width + 20 && y > 0 && y < height + 20;
      label.style.visibility = visible ? "visible" : "hidden";
      const clamped = Math.min(Math.max(x, half), Math.max(half, width - half));
      label.style.transform = `translate(${clamped}px, ${y}px) translate(-50%, -100%)`;
    }

    renderer.render(scene, camera);
  });

  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.Line)) return;
      object.geometry.dispose();
      (object.material as THREE.Material).dispose();
      if (object instanceof THREE.InstancedMesh) object.dispose();
    });
    texture.dispose();
    sun.dispose();
    renderer.dispose();
    canvas.remove();
  };
}

export default function TownScene({ labels, ...input }: TownSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<SceneInput>(input);

  // Read by the animation loop, so new values never rebuild the town
  useEffect(() => {
    Object.assign(inputRef.current, input);
  });

  useEffect(() => {
    try {
      return createTown(hostRef.current!, inputRef.current, labels);
    } catch (err) {
      console.warn("3D town is not available:", err);
      return undefined;
    }
  }, [labels]);

  return <div ref={hostRef} aria-hidden="true" className="town-canvas absolute inset-0" />;
}
