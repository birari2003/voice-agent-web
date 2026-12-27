import { RefObject, useEffect, useRef } from "react";
import * as THREE from "three";
import { VoiceState } from "../types";

interface TeaGardenSceneProps {
  voiceState: VoiceState;
  volumeLevel: number;
  /** Gargee is drawn exactly where this element sits on the page */
  anchorRef: RefObject<HTMLElement | null>;
  /** Change this number to scatter the leaves */
  burst: number;
  onReady: () => void;
}

const CAMERA_Z = 14;
const SUN_Z = -46;
const MIST = "#DDF3E6";
const LEAF_COUNT = 44;
const MASCOT_URL = "/assets/aistudio/Friendly_Assamese_Robot_Mascot_f96ec44e.png";

const MOODS: Record<VoiceState, { sun: string; spin: number; rings: number }> = {
  idle: { sun: "#FFD35C", spin: 0.28, rings: 0 },
  listening: { sun: "#FF8A5C", spin: 0.55, rings: 1 },
  processing: { sun: "#FFC23D", spin: 2.4, rings: 0 },
  speaking: { sun: "#FFDF6B", spin: 0.8, rings: 0.75 },
};

/** Height of the rolling garden. `depth` grows away from the viewer. */
function groundHeight(x: number, depth: number): number {
  const swell = 0.35 + depth * 0.055;
  return (
    -3.7 +
    depth * 0.12 +
    swell * Math.sin(x * 0.16 + depth * 0.21) +
    swell * 0.55 * Math.sin(x * 0.07 - depth * 0.13 + 1.7)
  );
}

interface SceneInput {
  mood: VoiceState;
  volume: number;
  burst: number;
}

function createScene(
  canvas: HTMLCanvasElement,
  anchorRef: RefObject<HTMLElement | null>,
  input: SceneInput,
  onReady: () => void,
): () => void {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(MIST, 16, 60);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 120);
  camera.position.z = CAMERA_Z;
  scene.add(new THREE.HemisphereLight("#FFFDF0", "#3E8F5E", 2.1));
  const sunlight = new THREE.DirectionalLight("#FFE2A0", 2.4);
  sunlight.position.set(-6, 9, 4);
  scene.add(sunlight);

  // --- Tea garden -----------------------------------------------------------
  const garden = new THREE.Group();
  scene.add(garden);

  const ground = new THREE.PlaneGeometry(130, 46, 90, 46);
  ground.rotateX(-Math.PI / 2);
  const spots = ground.attributes.position;
  for (let i = 0; i < spots.count; i += 1) {
    const depth = spots.getZ(i) + 18; // from just behind the viewer's feet to the horizon
    spots.setZ(i, 3 - depth);
    spots.setY(i, groundHeight(spots.getX(i), depth) - 0.12);
  }
  // Mirroring Z above flipped the faces, so draw both sides
  ground.computeVertexNormals();
  garden.add(
    new THREE.Mesh(
      ground,
      new THREE.MeshLambertMaterial({ color: "#5FAE62", side: THREE.DoubleSide }),
    ),
  );

  const bushes: Array<{ x: number; y: number; z: number; size: number }> = [];
  for (let depth = -3.5, row = 0; depth < 40; row += 1) {
    const size = 0.42 + Math.max(0, depth) * 0.02;
    const halfWidth = Math.min(62, (CAMERA_Z + depth) * 0.75);
    for (let x = -halfWidth + (row % 2) * size; x < halfWidth; x += size * 1.75) {
      bushes.push({ x, y: groundHeight(x, depth), z: 3 - depth, size });
    }
    depth += size * 2.5;
  }

  const wind = {
    uTime: { value: 0 },
    uVolume: { value: 0 },
    uPointer: { value: new THREE.Vector2(999, 0) },
  };
  const bushMaterial = new THREE.MeshLambertMaterial({ flatShading: true });
  bushMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTime;\nuniform float uVolume;\nuniform vec2 uPointer;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 root = instanceMatrix[3].xyz;
        float wave = sin(root.x * 0.7 - uTime * 1.6 + root.z * 0.5);
        float near = exp(-0.35 * distance(root.xz, uPointer));
        transformed.y *= 1.0 + wave * (0.10 + uVolume * 0.9) + near * 0.9;
        transformed.x += wave * 0.08 * position.y;`,
      );
  };
  const bushGeometry = new THREE.IcosahedronGeometry(1, 1);
  bushGeometry.scale(1, 0.72, 0.85);
  const bushMesh = new THREE.InstancedMesh(bushGeometry, bushMaterial, bushes.length);
  bushMesh.frustumCulled = false;
  const greens = ["#2C9A55", "#46AF5B", "#6CC263", "#93D16B"].map((c) => new THREE.Color(c));
  const matrix = new THREE.Matrix4();
  bushes.forEach(({ x, y, z, size }, i) => {
    matrix.makeScale(size, size, size).setPosition(x, y, z);
    bushMesh.setMatrixAt(i, matrix);
    bushMesh.setColorAt(i, greens[Math.floor(Math.abs(Math.sin(i * 12.99)) * greens.length)]);
  });
  garden.add(bushMesh);

  // --- Sun with sound rings -------------------------------------------------
  const sun = new THREE.Group();
  const sunMaterial = new THREE.MeshBasicMaterial({ color: MOODS.idle.sun, fog: false });
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), sunMaterial);
  sun.add(sunDisc);
  const rings = [0, 1, 2].map(() => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.965, 1, 72),
      new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, fog: false }),
    );
    ring.position.z = 0.1;
    sun.add(ring);
    return ring;
  });
  scene.add(sun);

  // --- Birds ----------------------------------------------------------------
  const wing = new THREE.BufferGeometry();
  wing.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.16, 0.75, 0.05, -0.08], 3),
  );
  const birdMaterial = new THREE.MeshBasicMaterial({ color: "#2B5D4A", side: THREE.DoubleSide });
  const birds = [0, 1, 2, 3, 4].map((i) => {
    const bird = new THREE.Group();
    const right = new THREE.Mesh(wing, birdMaterial);
    const left = new THREE.Mesh(wing, birdMaterial);
    left.scale.x = -1;
    bird.add(right, left);
    bird.scale.setScalar(0.6);
    scene.add(bird);
    return { bird, right, left, offset: i * 1.35 };
  });

  // --- Gargee and her orbiting tea leaves -------------------------------------
  const gargee = new THREE.Mesh(
    new THREE.PlaneGeometry(2 / 3, 1),
    new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.4, fog: false }),
  );
  gargee.visible = false;
  scene.add(gargee);
  const texture = new THREE.TextureLoader().load(MASCOT_URL, () => {
    gargee.visible = true;
    onReady();
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  gargee.material.map = texture;

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.5);
  leafShape.quadraticCurveTo(0.34, -0.05, 0, 0.5);
  leafShape.quadraticCurveTo(-0.34, -0.05, 0, -0.5);
  const leaves = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(leafShape, 6),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }),
    LEAF_COUNT,
  );
  leaves.frustumCulled = false;
  const leafColors = ["#1F8A4C", "#57B75A", "#A5D65A", "#F4B740"].map((c) => new THREE.Color(c));
  const leafData = Array.from({ length: LEAF_COUNT }, (_, i) => {
    leaves.setColorAt(i, leafColors[i % leafColors.length]);
    return {
      angle: (i / LEAF_COUNT) * Math.PI * 2,
      height: ((i * 0.618) % 1) - 0.5,
      radius: 0.44 + ((i * 0.377) % 1) * 0.24,
      size: 0.045 + ((i * 0.733) % 1) * 0.03,
    };
  });
  scene.add(leaves);

  // --- Interaction and animation --------------------------------------------
  const pointer = new THREE.Vector2();
  const eased = new THREE.Vector2();
  const onPointerMove = (event: PointerEvent) => {
    pointer.set(
      (event.clientX / window.innerWidth) * 2 - 1,
      1 - (event.clientY / window.innerHeight) * 2,
    );
  };
  if (!still) window.addEventListener("pointermove", onPointerMove, { passive: true });

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  };
  onResize();
  window.addEventListener("resize", onResize);

  const visibleHeight = 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(35 / 2));
  const sunDepth = (CAMERA_Z - SUN_Z) / CAMERA_Z;
  const sunColor = new THREE.Color();
  const dummy = new THREE.Object3D();
  let time = 0;
  let last = performance.now();
  let spin = 0;
  let spinSpeed = MOODS.idle.spin;
  let volume = 0;
  let ringStrength = 0;
  let scatter = 0;
  let seenBurst = input.burst;

  renderer.setAnimationLoop((now) => {
    // The first frame can carry a time from before the scene was built
    const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.05);
    last = now;
    const step = still ? 0 : dt;
    const ease = still ? 1 : 1 - Math.exp(-dt * 6);
    time += step;

    const mood = MOODS[input.mood];
    const targetVolume =
      input.mood === "listening"
        ? input.volume
        : input.mood === "speaking" && !still
          ? 0.3 + 0.2 * Math.sin(time * 9) * Math.sin(time * 3.7)
          : 0;
    volume += (targetVolume - volume) * ease;
    ringStrength += (mood.rings - ringStrength) * ease;
    spinSpeed += (mood.spin - spinSpeed) * ease;
    spin += spinSpeed * step;
    eased.lerp(pointer, ease * 0.6);
    if (input.burst !== seenBurst) {
      seenBurst = input.burst;
      if (!still) scatter = 1;
    }
    scatter *= Math.exp(-step * 2.2);

    garden.position.x = -eased.x * 0.5;
    wind.uTime.value = time;
    wind.uVolume.value = volume;
    if (!still) {
      const depth = Math.max(0, (eased.y + 1) * 14);
      wind.uPointer.value.set(eased.x * (CAMERA_Z - 3 + depth) * 0.3 * camera.aspect, 3 - depth);
    }

    // Place Gargee over her element on the page
    const rect = anchorRef.current?.getBoundingClientRect();
    if (rect) {
      const unit = visibleHeight / window.innerHeight;
      const size = rect.height * unit;
      const x = (rect.left + rect.width / 2 - window.innerWidth / 2) * unit;
      const y = (window.innerHeight / 2 - rect.top - rect.height / 2) * unit;
      const bob = Math.sin(time * 1.7) * 0.012 + volume * 0.03;

      gargee.position.set(x, y + bob * size, 0);
      gargee.scale.set(size * (1 - volume * 0.02), size * (1 + volume * 0.03), 1);
      gargee.rotation.set(-eased.y * 0.06, eased.x * 0.28, Math.sin(time * 1.1) * 0.012);

      const sunSize = size * 0.46 * sunDepth;
      sun.position.set((x + eased.x * 0.15) * sunDepth, (y + size * 0.2) * sunDepth, SUN_Z);
      sun.scale.setScalar(sunSize);
      sunDisc.scale.setScalar(1 + volume * 0.22);
      sunMaterial.color.lerp(sunColor.set(mood.sun), ease * 0.5);
      rings.forEach((ring, i) => {
        const phase = (time * 0.55 + i / 3) % 1;
        ring.scale.setScalar(1.05 + phase * 0.75);
        ring.material.opacity = (1 - phase) * ringStrength;
      });

      leafData.forEach((leaf, i) => {
        const angle = leaf.angle + spin * (0.7 + leaf.radius);
        const radius = size * (leaf.radius + volume * 0.12 + scatter * (0.5 + leaf.size * 9));
        dummy.position.set(
          x + Math.cos(angle) * radius,
          y + size * (leaf.height * 0.95 + Math.sin(time * 0.9 + i) * 0.035 + scatter * leaf.height),
          Math.sin(angle) * radius * 0.7,
        );
        dummy.rotation.set(time * 0.7 + i, angle, time * 0.5 + i * 2);
        dummy.scale.setScalar(leaf.size * size * 1.5);
        dummy.updateMatrix();
        leaves.setMatrixAt(i, dummy.matrix);
      });
      leaves.instanceMatrix.needsUpdate = true;
    }

    const flightWidth = 26 * camera.aspect;
    birds.forEach(({ bird, left, right, offset }, i) => {
      const travel = (time * 0.9 + 9 + offset * 1.4) % flightWidth;
      // Across the sun, below the headline
      const height = gargee.position.y + gargee.scale.y * (0.4 + Math.sin(offset * 2.1) * 0.06);
      bird.position.set(travel - flightWidth / 2, height * 2.3, -18 - i * 0.4);
      const flap = Math.sin(time * 7 + offset * 3) * 0.55 + 0.15;
      right.rotation.z = flap;
      left.rotation.z = -flap;
    });

    renderer.render(scene, camera);
  });

  return () => {
    renderer.setAnimationLoop(null);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("resize", onResize);
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      (object.material as THREE.Material).dispose();
      if (object instanceof THREE.InstancedMesh) object.dispose();
    });
    texture.dispose();
    renderer.dispose();
  };
}

export default function TeaGardenScene({
  voiceState,
  volumeLevel,
  anchorRef,
  burst,
  onReady,
}: TeaGardenSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<SceneInput>({ mood: voiceState, volume: volumeLevel, burst });
  const onReadyRef = useRef(onReady);

  // Read by the animation loop, so voice changes never rebuild the scene
  useEffect(() => {
    Object.assign(inputRef.current, { mood: voiceState, volume: volumeLevel, burst });
    onReadyRef.current = onReady;
  });

  useEffect(() => {
    // A canvas cannot get a new WebGL context after disposal, so each mount makes its own
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "display:block;width:100%;height:100%";
    hostRef.current?.append(canvas);
    let dispose = () => {};
    try {
      dispose = createScene(canvas, anchorRef, inputRef.current, () => onReadyRef.current());
    } catch (err) {
      // No WebGL: the layout keeps showing the normal picture of Gargee
      console.warn("3D scene is not available:", err);
    }
    return () => {
      dispose();
      canvas.remove();
    };
  }, [anchorRef]);

  return <div ref={hostRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0" />;
}
