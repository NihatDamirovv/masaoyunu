import * as THREE from "three";
import {
  raceBarriers,
  raceLength,
  laneWidth,
  roadHalf,
  traffic,
  trafficDistance,
  raceLap,
  roadCenter,
  type Driver,
  type Race,
} from "@/lib/games/coast-race";

const sky = "#b8d7d8";

function surface(color: string, metalness = 0, roughness = 0.85) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function roadTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const pixels = ctx.createImageData(128, 128);
  let seed = 1357;
  for (let index = 0; index < pixels.data.length; index += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const value = 84 + (seed >>> 27);
    pixels.data.set([value, value + 3, value + 5, 255], index);
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function ribbon(
  left: number,
  right: number,
  height: number,
  material: THREE.Material,
) {
  const vertices: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  for (let distance = -80; distance <= raceLength + 260; distance += 4) {
    const center = roadCenter(distance);
    const vertex = vertices.length / 3;
    vertices.push(
      center + left,
      height,
      -distance,
      center + right,
      height,
      -distance,
    );
    uvs.push(left / 4, distance / 4, right / 4, distance / 4);
    if (vertex)
      indices.push(
        vertex - 2,
        vertex - 1,
        vertex,
        vertex,
        vertex - 1,
        vertex + 1,
      );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

const boxGeometry = () => new THREE.BoxGeometry(1, 1, 1);
function box(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  depth: number,
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, depth);
  parent.add(mesh);
  return mesh;
}

function instances(
  scene: THREE.Scene,
  material: THREE.Material,
  data: number[][],
  geometry: THREE.BufferGeometry = boxGeometry(),
) {
  const meshes = new THREE.InstancedMesh(geometry, material, data.length);
  const placement = new THREE.Object3D();
  data.forEach(([x, y, z, w, h, depth, yaw = 0], index) => {
    placement.position.set(x, y, z);
    placement.scale.set(w, h, depth);
    placement.rotation.y = yaw;
    placement.updateMatrix();
    meshes.setMatrixAt(index, placement.matrix);
  });
  scene.add(meshes);
}

function solidBody(sections: [number, number, number, number][]) {
  const vertices = sections.flatMap(([z, w, bottom, top]) => [
    -w,
    bottom,
    z,
    w,
    bottom,
    z,
    w,
    top,
    z,
    -w,
    top,
    z,
  ]);
  const faces = [0, 1, 2, 0, 2, 3];
  for (let i = 4; i < vertices.length / 3; i += 4) {
    for (let j = 0; j < 4; j++) {
      const a = i - 4 + j,
        b = i - 4 + ((j + 1) % 4);
      faces.push(a, a + 4, b, b, a + 4, b + 4);
    }
  }
  const last = vertices.length / 3 - 4;
  faces.push(last, last + 2, last + 1, last, last + 3, last + 2);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  shape.setIndex(faces);
  const result = shape.toNonIndexed();
  result.computeVertexNormals();
  shape.dispose();
  return result;
}

function makeCar(color: string) {
  const car = new THREE.Group(),
    body = new THREE.Group();
  const metal = surface(color, 0.24, 0.32);
  const glass = surface("#284855", 0.18, 0.25);
  const tire = surface("#161b20");
  const rubber = surface("#212a2d");
  const rim = surface("#aab9bd", 0.45, 0.38);
  const accent = surface("#fff5da");
  const red = new THREE.MeshStandardMaterial({
    color: "#f84436",
    emissive: "#bb160c",
    emissiveIntensity: 0.65,
  });
  const cube = boxGeometry();
  // Profile sections run from the rear bumper toward the nose.
  const panels = solidBody([
    [2.02, 1.04, 0.39, 0.87],
    [1.33, 1.13, 0.35, 1.02],
    [-0.95, 1.1, 0.35, 0.88],
    [-2.05, 0.95, 0.42, 0.73],
  ]);
  const cabin = solidBody([
    [1.22, 0.84, 0.9, 1.03],
    [0.42, 0.69, 0.94, 1.56],
    [-0.42, 0.65, 0.92, 1.54],
    [-1.27, 0.82, 0.84, 0.92],
  ]);
  body.add(new THREE.Mesh(panels, metal), new THREE.Mesh(cabin, glass));
  box(body, cube, metal, 0, 1.53, 0, 1.31, 0.075, 0.84);
  box(body, cube, rubber, 0, 0.48, 2.055, 1.85, 0.22, 0.15);
  box(body, cube, rim, 0, 0.63, 2.105, 0.47, 0.16, 0.035);
  box(body, cube, metal, 0, 1.07, 1.75, 1.97, 0.11, 0.34);
  box(body, cube, accent, 0, 1.58, 0, 0.12, 0.018, 0.86);
  box(body, cube, rubber, 0, 0.69, 2.122, 1.36, 0.06, 0.022);
  box(body, cube, accent, 0, 0.55, 2.121, 0.33, 0.105, 0.02);
  box(body, cube, metal, 0, 0.43, -2.12, 1.73, 0.18, 0.24);
  box(body, cube, rubber, 0.74, 1.31, 1.38, 0.026, 0.78, 0.026).rotation.z =
    0.16;
  box(body, cube, red, 0.68, 1.71, 1.38, 0.085, 0.095, 0.085);
  const wheelGeometry = new THREE.CylinderGeometry(0.43, 0.43, 0.34, 14);
  const rimGeometry = new THREE.CylinderGeometry(0.265, 0.265, 0.06, 12);
  const wheels: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    box(body, cube, rim, side * 0.63, 0.44, 2.14, 0.15, 0.09, 0.12);
    box(body, cube, accent, side * 0.17, 0.98, 1.42, 0.1, 0.023, 0.62);
    box(body, cube, rubber, side * 1.09, 0.54, 0.02, 0.086, 0.16, 1.32);
    box(body, cube, red, side * 0.71, 0.75, 2.045, 0.46, 0.18, 0.08);
    box(body, cube, accent, side * 0.72, 0.71, -2.03, 0.34, 0.14, 0.07);
    box(body, cube, rubber, side * 0.93, 1.11, -0.65, 0.24, 0.16, 0.26);
    for (const z of [-1.27, 1.22]) {
      const wheel = new THREE.Group();
      wheel.position.set(side * 1.02, 0.44, z);
      const shell = new THREE.Mesh(wheelGeometry, tire);
      shell.rotation.z = Math.PI / 2;
      const hub = new THREE.Mesh(rimGeometry, rim);
      hub.rotation.z = Math.PI / 2;
      hub.position.x = side * 0.18;
      const spoke = box(
        wheel,
        cube,
        rubber,
        side * 0.216,
        0,
        0,
        0.023,
        0.34,
        0.07,
      );
      spoke.rotation.x = Math.PI / 4;
      wheel.add(shell, hub);
      wheels.push(wheel);
      body.add(wheel);
    }
  }
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.05, 4.85),
    new THREE.MeshBasicMaterial({
      color: "#101b20",
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  car.add(shadow, body);
  const plate = new THREE.Sprite(
    new THREE.SpriteMaterial({
      depthTest: false,
      depthWrite: false,
      transparent: true,
    }),
  );
  plate.position.y = 2.62;
  plate.scale.set(4.6, 0.84, 1);
  plate.renderOrder = 12;
  plate.visible = false;
  car.add(plate);
  return { car, body, wheels, metal, plate, name: "" };
}

function nameTag(name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 264;
  canvas.height = 49;
  const context = canvas.getContext("2d")!;
  context.beginPath();
  context.roundRect(0, 0, 264, 49, 11);
  context.fillStyle = "#102229e8";
  context.fill();
  context.lineWidth = 3;
  context.strokeStyle = "#b8f2df";
  context.stroke();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#f8fffa";
  context.font = "bold 26px system-ui";
  context.fillText(name, 132, 24, 238);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
function makeWave(scene: THREE.Scene) {
  const columns = 22;
  const strip = new THREE.BufferGeometry();
  const points = new THREE.Float32BufferAttribute(
    new Float32Array(columns * 9),
    3,
  );
  points.setUsage(THREE.DynamicDrawUsage);
  const indices: number[] = [];
  for (let column = 0; column < columns - 1; column++) {
    for (let row = 0; row < 2; row++) {
      const i = column * 3 + row;
      indices.push(i, i + 1, i + 3, i + 1, i + 4, i + 3);
    }
  }
  strip.setIndex(indices);
  strip.setAttribute("position", points);
  const water = new THREE.Mesh(
    strip,
    new THREE.MeshBasicMaterial({
      color: "#27b7ce",
      transparent: true,
      opacity: 0.77,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const group = new THREE.Group();
  group.add(water);
  const spray = new THREE.SphereGeometry(1, 8, 6);
  const foam = new THREE.MeshBasicMaterial({
    color: "#dafbfa",
    transparent: true,
    opacity: 0.85,
  });
  const foamClumps = Array.from({ length: columns }, () => {
    const clump = new THREE.Mesh(spray, foam);
    group.add(clump);
    return clump;
  });
  scene.add(group);
  return (race: Race) => {
    const distance = race.waveDistance;
    group.visible = race.elapsed > 1.25 && race.distance - distance < 35;
    if (!group.visible) return;
    group.position.set(roadCenter(distance), 0.04, -distance);
    for (let column = 0; column < columns; column++) {
      const x = -16 + column * 1.36;
      const phase = column * 0.63 + race.elapsed * 11;
      const z = Math.sin(phase) * 1.15 + x * 0.11;
      const crest = 1.3 + 0.64 * Math.sin(phase) + 0.34 * Math.cos(column);
      points.setXYZ(column * 3, x, 0, z - 2.2);
      points.setXYZ(column * 3 + 1, x, crest, z);
      points.setXYZ(column * 3 + 2, x, 0, z + 8);
      foamClumps[column].position.set(x, crest, z);
      foamClumps[column].scale.set(
        1.03,
        0.11 + 0.12 * (1 + Math.sin(phase)),
        0.8,
      );
    }
    points.needsUpdate = true;
    strip.computeBoundingSphere();
  };
}
export function createWebGLRace(canvas: HTMLCanvasElement, difficulty: string) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "low-power",
    });
  } catch {
    return null;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 16;
  skyCanvas.height = 128;
  const skyContext = skyCanvas.getContext("2d")!;
  const skyGradient = skyContext.createLinearGradient(0, 0, 0, 128);
  skyGradient.addColorStop(0, "#5597bb");
  skyGradient.addColorStop(0.56, sky);
  skyGradient.addColorStop(1, sky);
  skyContext.fillStyle = skyGradient;
  skyContext.fillRect(0, 0, 16, 128);
  const skyTexture = new THREE.CanvasTexture(skyCanvas);
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTexture;
  scene.fog = new THREE.Fog(sky, 95, 370);
  scene.add(new THREE.HemisphereLight("#e3f3fc", "#ae8866", 1.5));
  const sun = new THREE.DirectionalLight("#fff2cf", 2.05);
  sun.position.set(-38, 66, 28);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(53, 1, 0.3, 410);
  const asphalt = roadTexture();
  scene.add(
    ribbon(
      -roadHalf,
      roadHalf,
      0,
      new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.98 }),
    ),
    ribbon(roadHalf, 260, -0.13, surface("#b3a58e")),
    ribbon(roadHalf + 2.2, roadHalf + 4.6, -0.105, surface("#768569")),
    ribbon(-11.3, -roadHalf, -0.11, surface("#d7ccb3")),
    ribbon(-360, -11.3, -0.52, surface("#277d90", 0.18, 0.38)),
    ribbon(-11.5, -11.23, 0.27, surface("#cfc2aa")),
    ribbon(roadHalf, roadHalf + 0.23, 0.12, surface("#c4b9a6")),
    ribbon(-roadHalf - 0.25, -roadHalf, 0.12, surface("#d7c2af")),
  );

  const dashes: number[][] = [],
    kerbs: number[][] = [],
    whiteChecks: number[][] = [],
    blackChecks: number[][] = [];
  for (let d = -40; d < raceLength + 225; d += 8) {
    const x = roadCenter(d),
      yaw = -Math.atan2(roadCenter(d + 2) - roadCenter(d - 2), 4);
    for (const offset of [-laneWidth / 2, laneWidth / 2])
      dashes.push([x + offset, 0.015, -d, 0.075, 0.015, 3.1, yaw]);
    for (const offset of [-roadHalf, roadHalf])
      kerbs.push([x + offset, 0.135, -d, 0.26, 0.025, 3.9, yaw]);
  }
  for (const distance of [0, raceLap, raceLap * 2, raceLength]) {
    for (let tile = 0; tile < 12; tile++) {
      for (let row = 0; row < 2; row++) {
        (tile % 2 === row ? whiteChecks : blackChecks).push([
          roadCenter(distance) - roadHalf + ((tile + 0.5) * roadHalf) / 6,
          0.026,
          -distance + row * 0.5,
          roadHalf / 6,
          0.018,
          0.5,
        ]);
      }
    }
  }
  instances(scene, surface("#eee2bd"), dashes);
  instances(scene, surface("#a74938"), kerbs);
  instances(scene, surface("#ebe3cd"), whiteChecks);
  instances(scene, surface("#242d32"), blackChecks);

  const buildings: number[][] = [],
    roofs: number[][] = [],
    windows: number[][] = [],
    balconies: number[][] = [];
  const trunks: number[][] = [],
    leaves: number[][] = [],
    posts: number[][] = [];
  const warehouses: number[][] = [],
    boulders: number[][] = [],
    lamps: number[][] = [];
  for (let index = 0; index < Math.ceil((raceLength + 160) / 30); index++) {
    const distance = index * 30 - 32,
      center = roadCenter(distance);
    posts.push([center - 11.4, 0.62, -distance, 0.34, 1.24, 0.37]);
    const waterfront = Math.floor(
      (((distance % raceLap) + raceLap) % raceLap) / 330,
    );
    if (waterfront === 2 && index % 2 === 0) {
      warehouses.push([center + 25, 4, -distance, 20, 8, 24]);
      roofs.push([center + 25, 8.15, -distance, 21, 0.5, 25]);
      windows.push([center + 14.94, 2.5, -distance, 0.1, 4.2, 10]);
    }
    if (waterfront === 1) {
      boulders.push([center + 21, 0.8, -distance, 16, 5 + (index % 7), 19]);
      boulders.push([center + 38, 3.5, -distance - 12, 24, 11, 26]);
    }
    if (index % 3 === 0) {
      lamps.push([center + 8.7, 2.6, -distance, 0.19, 5.2, 0.22]);
      roofs.push([center + 8.2, 5.17, -distance, 1.28, 0.22, 0.44]);
    }
    if ((waterfront === 0 || waterfront === 3) && index % 3 !== 1) {
      const x = center + 24 + (index % 4) * 2.1,
        z = -distance;
      const h = 8.5 + (index % 5) * 2.5;
      buildings.push([x, h / 2, z, 15, h, 15]);
      roofs.push([x, h + 0.18, z, 15.7, 0.53, 15.65]);
      for (let level = 2.6; level < h - 0.6; level += 3.2) {
        balconies.push([x - 7.6, level - 0.86, z, 1.05, 0.21, 14.4]);
        for (const offset of [-4.7, 0, 4.7]) {
          windows.push([x + offset, level, z + 7.51, 2.24, 1.73, 0.07]);
          windows.push([x - 7.51, level, z + offset, 0.07, 1.73, 2.24]);
        }
      }
    }
    const x = center + (index % 2 ? -9.9 : 11.8);
    const h = 4.8 + (index % 4) * 0.7;
    trunks.push([x, h / 2, -distance, 0.34, h, 0.34]);
    for (let branch = 0; branch < 6; branch++) {
      const angle = (branch * Math.PI) / 3 + index * 0.72;
      leaves.push([
        x + 0.93 * Math.sin(angle),
        h - 0.17,
        -distance + 0.93 * Math.cos(angle),
        0.64,
        0.22,
        2.3,
        angle,
      ]);
    }
  }
  instances(scene, surface("#cbb08e"), buildings);
  instances(scene, surface("#e9d9bd"), roofs);
  instances(scene, surface("#506c74", 0.12, 0.46), windows);
  instances(scene, surface("#a79079"), balconies);
  instances(scene, surface("#87674a"), trunks);
  instances(scene, surface("#406a4f"), leaves);
  instances(scene, surface("#c2b399"), posts);

  instances(scene, surface("#717b74"), warehouses);
  instances(
    scene,
    surface("#918471"),
    boulders,
    new THREE.IcosahedronGeometry(0.57),
  );
  instances(scene, surface("#395457"), lamps);

  const coneGeometry = new THREE.CylinderGeometry(0.075, 0.36, 0.86, 9);
  const cones: number[][] = [],
    crate: number[][] = [],
    boards: number[][] = [],
    puddles: number[][] = [],
    slicks: number[][] = [],
    sheen: number[][] = [],
    sand: number[][] = [],
    grains: number[][] = [];
  const barriers: number[][] = [],
    stripes: number[][] = [];
  for (const { at, lane, kind } of raceBarriers(difficulty)) {
    const x = roadCenter(at) + (lane - 1) * laneWidth;
    if (kind === "oil" || kind === "sand") {
      const patches = kind === "oil" ? slicks : sand;
      patches.push(
        [x, 0.042, -at, 3.9, 0.06, 6.7, 0.12],
        [x - 0.7, 0.048, -at + 1.65, 2.5, 0.05, 3.6, -0.21],
      );
      if (kind === "oil") {
        sheen.push(
          [x - 0.45, 0.087, -at, 0.33, 0.018, 3.2, -0.32],
          [x + 0.24, 0.087, -at + 0.4, 0.17, 0.018, 2.4, -0.29],
        );
      } else {
        for (let i = 0; i < 22; i++) {
          grains.push([
            x + Math.sin(i * 4.7) * 1.5,
            0.09,
            -at + 2.3 * Math.cos(i * 2.3),
            0.12,
            0.035,
            0.2,
            i,
          ]);
        }
      }
      continue;
    }
    if (kind === "puddle") {
      puddles.push(
        [x - 0.24, 0.027, -at, 3.18, 0.02, 6.2, 0.34],
        [x + 0.45, 0.043, -at - 1.0, 2.12, 0.02, 4.1, -0.24],
      );
      continue;
    }
    if (kind === "cones") {
      for (const offset of [-0.84, 0, 0.84])
        cones.push([x + offset, 0.43, -at, 1, 1, 1]);
      continue;
    }
    if (kind === "crates") {
      for (const offset of [-0.86, 0.86]) {
        crate.push([x + offset, 0.55, -at, 1.61, 1.1, 1.51]);
        boards.push(
          [x + offset, 0.79, -at + 0.76, 1.52, 0.105, 0.05],
          [x + offset, 0.25, -at + 0.76, 1.52, 0.105, 0.05],
        );
      }
      continue;
    }
    barriers.push([x, 0.45, -at, 3.18, 0.9, 0.77]);
    for (const offset of [-1.04, 0, 1.04])
      stripes.push([x + offset, 0.54, -at + 0.39, 0.48, 0.31, 0.025]);
  }
  instances(scene, surface("#d45132"), barriers);
  instances(scene, surface("#fff1b4"), stripes);

  instances(scene, surface("#ff7731"), cones, coneGeometry);
  instances(scene, surface("#8b5c38"), crate);
  instances(scene, surface("#d2a672"), boards);
  const patch = new THREE.SphereGeometry(0.5, 14, 6);
  instances(scene, surface("#211f30", 0.54, 0.18), slicks, patch);
  instances(scene, surface("#756487", 0.35, 0.23), sheen, patch);
  instances(scene, surface("#c99c5d"), sand, patch);
  instances(scene, surface("#ebd194"), grains);
  instances(
    scene,
    surface("#377381", 0.32, 0.2),
    puddles,
    new THREE.SphereGeometry(0.5, 12, 6),
  );
  const cube = boxGeometry();
  const rubber = surface("#273036"),
    glass = surface("#4b6a79", 0.26),
    trailer = surface("#dedfd4");
  const lampsRed = surface("#ff4841"),
    tires = new THREE.CylinderGeometry(0.46, 0.46, 0.32, 12);
  const paints = ["#df9537", "#558a86", "#9e4947", "#507999", "#c7b597"].map(
    (c) => surface(c, 0.25),
  );
  const trafficModels = traffic.map(({ truck }, index) => {
    const group = new THREE.Group();
    const paint = paints[index % paints.length];
    const part = (
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) => box(group, cube, mat, x, y, z, w, h, d);
    if (truck) {
      part(rubber, 0, 0.48, 0, 2.65, 0.42, 11.4);
      part(paint, 0, 1.55, -4.5, 2.72, 2.5, 2.5);
      part(glass, 0, 2.24, -4.65, 2.75, 0.74, 2.2);
      part(trailer, 0, 2.08, 1.55, 2.86, 2.74, 8.5);
      for (const x of [-0.68, 0.68])
        part(rubber, x, 2.1, 5.82, 0.05, 2.5, 0.07);
    } else {
      part(paint, 0, 0.77, 0, 2.08, 0.72, 4.25);
      part(glass, 0, 1.34, 0.16, 1.72, 0.66, 2.14);
      part(paint, 0, 1.69, 0.16, 1.7, 0.09, 1.85);
    }
    for (const side of [-1, 1]) {
      for (const z of truck ? [-4.8, -2.5, 3.2, 4.5] : [-1.28, 1.28]) {
        const wheel = new THREE.Mesh(tires, rubber);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(side * (truck ? 1.31 : 1), 0.46, z);
        group.add(wheel);
      }
      part(
        lampsRed,
        side * (truck ? 1.12 : 0.72),
        0.81,
        truck ? 5.83 : 2.14,
        0.4,
        0.16,
        0.08,
      );
    }
    scene.add(group);
    return group;
  });
  const colors = ["#219ac6", "#c54235", "#c99126", "#7d64ad"];
  const cars = colors.map(makeCar);
  cars.forEach(({ car }) => scene.add(car));
  // Reuse a short ring of world-space tire marks. Marks stay where traction was lost.
  const marks = new THREE.InstancedMesh(
    boxGeometry(),
    new THREE.MeshBasicMaterial({
      color: "#28282c",
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
    192,
  );
  marks.frustumCulled = false;
  marks.count = 0;
  scene.add(marks);
  const stamp = new THREE.Object3D();
  let markIndex = 0;
  const previousTires = cars.map(() => ({ x: 0, distance: -100 }));
  const spray = cars.map(() => {
    const particles = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      surface("#bee8ee"),
      12,
    );
    particles.frustumCulled = false;
    scene.add(particles);
    return particles;
  });
  const drawWave = makeWave(scene);
  let width = 0,
    height = 0;
  const look = new THREE.Vector3();
  const positionCar = (model: ReturnType<typeof makeCar>, driver: Driver) => {
    const {
      distance,
      lane,
      steering,
      slow,
      impact,
      lateralSpeed,
      elapsed,
      impactAt,
    } = driver;
    const slide = impact === "oil" ? Math.min(1, slow * 2) * lateralSpeed : 0;
    model.car.position.set(
      roadCenter(distance) + (lane - 1) * laneWidth,
      0,
      -distance,
    );
    model.body.rotation.y =
      -Math.atan2(roadCenter(distance + 3) - roadCenter(distance - 3), 6) -
      steering * 0.2 -
      slide * 0.28;
    model.body.rotation.z = -steering * 0.045;
    const bump =
      impact === "crates" ||
      impact === "cones" ||
      impact === "barrier" ||
      impact === "contact";
    const age = elapsed - impactAt;
    model.body.rotation.x =
      bump && age >= 0 && age < 0.45
        ? Math.sin(age * 28) * 0.12 * (1 - age / 0.45)
        : 0;
    model.body.position.y =
      impact === "sand" && slow > 0
        ? Math.abs(Math.sin(distance * 0.45)) * 0.05
        : 0;
    for (const wheel of model.wheels) wheel.rotation.x = -distance / 0.43;
  };
  function draw(race: Race) {
    const nextWidth = canvas.clientWidth,
      nextHeight = canvas.clientHeight;
    if (!nextWidth || !nextHeight) return;
    if (width !== nextWidth || height !== nextHeight) {
      width = nextWidth;
      height = nextHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.55));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    traffic.forEach((vehicle, index) => {
      const d = trafficDistance(vehicle, race.elapsed),
        model = trafficModels[index];
      model.visible =
        d < raceLength && d > race.distance - 18 && d < race.distance + 360;
      if (model.visible) {
        model.position.set(
          roadCenter(d) + (vehicle.lane - 1) * laneWidth,
          0,
          -d,
        );
        model.rotation.y = -Math.atan2(
          roadCenter(d + 2) - roadCenter(d - 2),
          4,
        );
      }
    });
    drawWave(race);
    const fleet = [race, ...race.rivals];
    cars.forEach((model, index) => {
      const driver = fleet[index];
      model.car.visible = !!driver;
      spray[index].visible = false;
      if (!driver) return;
      positionCar(model, driver);
      const x = model.car.position.x;
      const last = previousTires[index];
      const span = driver.distance - last.distance;
      if (span < 0 && index === 0) {
        marks.count = 0;
        markIndex = 0;
      }
      if (span >= 0.8 || span < 0) {
        if (
          driver.slow > 0 &&
          driver.impact === "oil" &&
          span < 10 &&
          span > 0
        ) {
          for (const side of [-1, 1]) {
            stamp.position.set(
              (x + last.x) / 2 + side * 0.96,
              0.047,
              -(driver.distance + last.distance) / 2 + 1.2,
            );
            stamp.scale.set(0.21, 0.012, Math.hypot(span, x - last.x) + 0.1);
            stamp.rotation.y = -Math.atan2(x - last.x, span);
            stamp.updateMatrix();
            marks.setMatrixAt(markIndex, stamp.matrix);
            markIndex = (markIndex + 1) % marks.instanceMatrix.count;
            marks.count = Math.min(marks.count + 1, marks.instanceMatrix.count);
          }
          marks.instanceMatrix.needsUpdate = true;
        }
        last.x = x;
        last.distance = driver.distance;
      }
      const plume = spray[index];
      if (
        driver.slow > 0 &&
        driver.speed > 8 &&
        (driver.impact === "sand" ||
          driver.impact === "puddle" ||
          driver.impact === "wave")
      ) {
        plume.visible = true;
        plume.material.color.set(
          driver.impact === "sand" ? "#d8b284" : "#bce7ed",
        );
        for (let i = 0; i < plume.count; i++) {
          const age = (driver.elapsed * 2.6 + i * 0.38197) % 1;
          const side = i % 2 ? 1 : -1;
          stamp.position.set(
            x + side * (0.9 + age * (1 + (i % 3)) * 0.44),
            0.18 + 3.5 * age * (1 - age),
            -driver.distance + 1.3 + age * 6,
          );
          stamp.scale.setScalar((1 - age) * 0.17);
          stamp.updateMatrix();
          plume.setMatrixAt(i, stamp.matrix);
        }
        plume.instanceMatrix.needsUpdate = true;
      }
      model.metal.color.set(colors[driver.color ?? index]);
      const name = driver.name ?? "";
      if (model.name !== name) {
        model.plate.material.map?.dispose();
        model.plate.material.map = name ? nameTag(name) : null;
        model.plate.material.needsUpdate = true;
        model.name = name;
      }
      model.plate.visible =
        !!name && Math.abs(driver.distance - race.distance) < 185;
    });
    const distance = race.distance;
    camera.position.set(
      roadCenter(distance - 13) + (race.lane - 1) * 3.15,
      race.slow > 0 ? 4.35 + Math.sin(race.elapsed * 39) * 0.08 : 4.35,
      -distance + 13,
    );
    const ahead = distance + 30;
    look.set(roadCenter(ahead) + 0.45 * (race.lane - 1), 0.35, -ahead);
    camera.lookAt(look);
    renderer.render(scene, camera);
  }
  function dispose() {
    const geometries = new Set<THREE.BufferGeometry>(),
      materials = new Set<THREE.Material>();
    scene.traverse((object) => {
      if (object instanceof THREE.InstancedMesh) object.dispose();
      if (!(object instanceof THREE.Mesh)) return;
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material)
        ? object.material
        : [object.material])
        materials.add(material);
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    cars.forEach(({ plate }) => {
      plate.material.map?.dispose();
      plate.material.dispose();
    });
    skyTexture.dispose();
    asphalt.dispose();
    renderer.dispose();
  }
  return { draw, dispose };
}
