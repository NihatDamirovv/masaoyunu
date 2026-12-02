import {
  laneWidth,
  roadHalf,
  traffic,
  trafficDistance,
  raceLap,
  raceLength,
  raceBarriers,
  roadCenter,
  type Race,
} from "@/lib/games/coast-race";

export const raceViewport = { width: 640, height: 440 };
const { width, height } = raceViewport;
const horizon = 132;
const chase = 25;
const focal = 510;

const roadEdge = roadHalf;
const step = 4;
const drawDistance = 415;

type Point = { x: number; y: number };
type Vertex = [x: number, y: number, z: number];

export function paintRace(
  canvas: HTMLCanvasElement,
  road: CanvasRenderingContext2D,
  race: Race,
  difficulty: string,
) {
  road.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  const eye = race.distance - chase;
  const cameraX = roadCenter(race.distance) + (race.lane - 1) * 3.2;
  const heading =
    (roadCenter(race.distance + 44) - roadCenter(race.distance)) / 44;
  const cameraHeight = 10;
  const project = (x: number, y: number, distance: number): Point => {
    const depth = distance - eye;
    const scale = focal / depth;
    return {
      x:
        width / 2 +
        (x - cameraX - (distance - race.distance) * heading) * scale,
      y: horizon + (cameraHeight - y) * scale,
    };
  };

  function polygon(color: string, points: Point[]) {
    road.fillStyle = color;
    road.beginPath();
    points.forEach(({ x, y }, index) =>
      index === 0 ? road.moveTo(x, y) : road.lineTo(x, y),
    );
    road.closePath();
    road.fill();
  }

  function surface(color: string, vertices: Vertex[]) {
    polygon(
      color,
      vertices.map(([x, y, z]) => project(x, y, z)),
    );
  }

  const sky = road.createLinearGradient(0, 0, 0, horizon + 26);
  sky.addColorStop(0, "#4388b4");
  sky.addColorStop(1, "#e5e9d7");
  road.fillStyle = sky;
  road.fillRect(0, 0, width, height);
  polygon("#8ba6aa", [
    { x: 0, y: horizon },
    { x: 0, y: 123 },
    { x: 42, y: 102 },
    { x: 83, y: 115 },
    { x: 122, y: 106 },
    { x: 174, y: 128 },
    { x: 215, y: 119 },
    { x: 275, y: horizon },
  ]);
  road.fillStyle = "#41848a";
  road.fillRect(0, horizon, width, height - horizon);

  function strip(
    near: number,
    far: number,
    left: number,
    right: number,
    color: string,
  ) {
    const a = roadCenter(near),
      b = roadCenter(far);
    const inner = project(a + left, 0, near);
    const outer = project(a + right, 0, near);
    // Overlap adjacent slices by a pixel to keep antialiased seams off the road.
    const farRight = project(b + right, 0, far);
    const farLeft = project(b + left, 0, far);
    farRight.y -= 1;
    farLeft.y -= 1;
    inner.y += 1;
    outer.y += 1;
    polygon(color, [inner, outer, farRight, farLeft]);
  }

  function block(
    x: number,
    z: number,
    w: number,
    h: number,
    length: number,
    front: string,
    side: string,
    top: string,
  ) {
    const left = x - w / 2,
      right = x + w / 2,
      back = z + length;
    const visibleSide =
      x > cameraX + (z - race.distance) * heading ? left : right;
    surface(side, [
      [visibleSide, 0, z],
      [visibleSide, 0, back],
      [visibleSide, h, back],
      [visibleSide, h, z],
    ]);
    surface(front, [
      [left, 0, z],
      [right, 0, z],
      [right, h, z],
      [left, h, z],
    ]);
    surface(top, [
      [left, h, z],
      [right, h, z],
      [right, h, back],
      [left, h, back],
    ]);
  }

  function scenery(z: number) {
    const index = Math.round(z / 24),
      center = roadCenter(z);
    if (index % 3 === 0) {
      const x = center + 21,
        buildingHeight = 11 + (Math.abs(index) % 5);
      block(x, z, 15, buildingHeight, 12, "#ccaf8d", "#a88467", "#697774");
      for (const window of [-4.6, 0, 4.6]) {
        const left = x + window - 1.4;
        for (const y of [3, 7.5]) {
          surface("#475e60", [
            [left, y, z],
            [left + 2.8, y, z],
            [left + 2.8, y + 2.5, z],
            [left, y + 2.5, z],
          ]);
        }
      }
      return;
    }
    const x = center + (index % 2 === 0 ? -10.5 : 12.5);
    block(x, z, 0.55, 7, 0.6, "#82654d", "#695242", "#a28765");
    for (let branch = 0; branch < 6; branch++) {
      const angle = (branch * Math.PI) / 3 + index * 0.38;
      const dx = Math.cos(angle) * 3.1,
        dz = Math.sin(angle) * 3.1;
      surface(branch % 2 ? "#2e6552" : "#3c7956", [
        [x, 7.8, z],
        [x + dx * 0.62 - dz * 0.28, 8.3, z + dz * 0.62],
        [x + dx, 6.2, z + dz],
        [x + dx * 0.56 + dz * 0.28, 7.1, z + dz * 0.56],
      ]);
    }
  }

  function car(
    distance: number,
    lane: number,
    body: string,
    side: string,
    steering = 0,
    name?: string,
  ) {
    const z = distance - 2.1,
      front = z + 4.3;
    const x = roadCenter(distance) + (lane - 1) * laneWidth;
    const yaw =
      (roadCenter(distance + 4) - roadCenter(distance)) / 4 + steering * 0.43;
    const face = (color: string, vertices: Vertex[]) =>
      surface(
        color,
        vertices.map(([dx, y, dz]) => [x + dx + dz * yaw, y, z + dz]),
      );
    face("#14282e73", [
      [-1.25, 0, -0.35],
      [1.28, 0, -0.35],
      [1.23, 0, 4.52],
      [-1.23, 0, 4.52],
    ]);
    for (const wheel of [-1, 0.76]) {
      block(
        x + wheel,
        z + 0.37,
        0.48,
        0.64,
        0.93,
        "#121b20",
        "#182226",
        "#28363b",
      );
      block(
        x + wheel + 2.8 * yaw,
        front - 1.35,
        0.48,
        0.64,
        0.9,
        "#121b20",
        "#182226",
        "#28363b",
      );
    }
    face(side, [
      [-1.05, 0.38, 0],
      [-1.05, 0.9, 0.15],
      [-0.89, 0.83, 4.2],
      [-0.89, 0.36, 4.2],
    ]);
    face(side, [
      [1.05, 0.38, 0],
      [1.05, 0.9, 0.15],
      [0.89, 0.83, 4.2],
      [0.89, 0.36, 4.2],
    ]);
    face(body, [
      [-1.05, 0.9, 0.15],
      [1.05, 0.9, 0.15],
      [0.89, 0.83, 4.2],
      [-0.89, 0.83, 4.2],
    ]);
    face("#263d49", [
      [-0.87, 0.9, 0.8],
      [0.87, 0.9, 0.8],
      [0.64, 1.5, 1.65],
      [-0.64, 1.5, 1.65],
    ]);
    face("#526b75", [
      [-0.87, 0.9, 0.8],
      [-0.64, 1.5, 1.65],
      [-0.58, 1.5, 2.86],
      [-0.78, 0.87, 3.32],
    ]);
    face("#526b75", [
      [0.87, 0.9, 0.8],
      [0.64, 1.5, 1.65],
      [0.58, 1.5, 2.86],
      [0.78, 0.87, 3.32],
    ]);
    face(body, [
      [-0.64, 1.5, 1.65],
      [0.64, 1.5, 1.65],
      [0.58, 1.5, 2.86],
      [-0.58, 1.5, 2.86],
    ]);
    face(side, [
      [-1.05, 0.38, 0],
      [1.05, 0.38, 0],
      [1.05, 0.9, 0.15],
      [-1.05, 0.9, 0.15],
    ]);
    for (const light of [-0.92, 0.48]) {
      face("#ff6655", [
        [light, 0.57, 0],
        [light + 0.44, 0.57, 0],
        [light + 0.44, 0.79, 0.04],
        [light, 0.79, 0.04],
      ]);
    }
    face("#ecdec0", [
      [-0.23, 0.51, 0],
      [0.23, 0.51, 0],
      [0.23, 0.68, 0],
      [-0.23, 0.68, 0],
    ]);
    if (name) {
      const tag = project(x, 2.7, distance);
      const font = Math.min(16, Math.max(10, 320 / (distance - eye)));
      road.font = `600 ${font}px system-ui`;
      const width = Math.min(130, road.measureText(name).width + 14);
      road.fillStyle = "#102229ee";
      road.beginPath();
      road.roundRect(tag.x - width / 2, tag.y - font, width, font + 7, 4);
      road.fill();
      road.textAlign = "center";
      road.fillStyle = "#f4fff4";
      road.fillText(name, tag.x, tag.y + 1, width - 7);
    }
  }
  const nearest = Math.ceil((eye + 10) / step) * step;
  const farthest = Math.floor((eye + drawDistance) / step) * step;
  const cars = [
    { ...race, index: 0 },
    ...race.rivals.map((rival, index) => ({ ...rival, index: index + 1 })),
  ];
  const colors = [
    ["#46bafa", "#235b88"],
    ["#e66350", "#9f332e"],
    ["#f0bd50", "#a86e29"],
    ["#a995e1", "#645291"],
  ];
  for (let z = farthest; z >= nearest; z -= step) {
    const alternate = Math.floor(z / 12) % 2 === 0;
    strip(z, z + step, -70, -10, alternate ? "#4e9094" : "#49898e");
    strip(z, z + step, -10, 80, alternate ? "#a99c7d" : "#ae9f82");
    strip(
      z,
      z + step,
      -roadEdge - 0.58,
      roadEdge + 0.58,
      alternate ? "#e5dfc3" : "#b98163",
    );
    strip(z, z + step, -roadEdge, roadEdge, alternate ? "#535f62" : "#566264");
    if (Math.floor(z / 8) % 2 === 0) {
      for (const divider of [-laneWidth / 2, laneWidth / 2]) {
        strip(z, z + step, divider - 0.046, divider + 0.046, "#dfd8b8");
      }
    }
    if (z >= 0 && z <= raceLength && z % raceLap === 0) {
      for (let index = 0; index < 10; index++) {
        const x = -roadEdge + (index * roadEdge) / 5;
        strip(
          z,
          z + step,
          x,
          x + roadEdge / 5,
          index % 2 ? "#263336" : "#eeead8",
        );
      }
    }
  }
  // Draw props and vehicles together, back to front, after the ground.
  const objects: { distance: number; draw: () => void }[] = [];
  for (const vehicle of traffic) {
    const d = trafficDistance(vehicle, race.elapsed);
    if (d < nearest + 8 || d >= Math.min(farthest, raceLength)) continue;
    objects.push({
      distance: d,
      draw: () => {
        const x = roadCenter(d) + (vehicle.lane - 1) * laneWidth;
        if (!vehicle.truck) return car(d, vehicle.lane, "#b98c62", "#674e46");
        block(x, d + 2.7, 2.7, 2.8, 3, "#ab5635", "#854a38", "#c57250");
        block(x, d - 5.7, 2.85, 3.4, 8.4, "#b6b7ad", "#92998f", "#d9dace");
      },
    });
  }
  for (let z = Math.ceil((eye + 15) / 24) * 24; z < farthest - 14; z += 24) {
    const distance = z;
    objects.push({ distance, draw: () => scenery(distance) });
  }
  for (const obstacle of raceBarriers(difficulty)) {
    if (obstacle.at < nearest || obstacle.at >= farthest) continue;
    const center = roadCenter(obstacle.at) + (obstacle.lane - 1) * laneWidth;
    objects.push({
      distance: obstacle.at,
      draw: () => {
        if (obstacle.kind === "cones") {
          for (const offset of [-0.85, 0, 0.85]) {
            const x = center + offset,
              z = obstacle.at;
            surface("#ff7731", [
              [x - 0.34, 0, z],
              [x + 0.34, 0, z],
              [x, 0.92, z],
            ]);
          }
          return;
        }
        if (
          obstacle.kind === "puddle" ||
          obstacle.kind === "oil" ||
          obstacle.kind === "sand"
        ) {
          const z = obstacle.at;
          const oil = obstacle.kind === "oil",
            sand = obstacle.kind === "sand";
          surface(oil ? "#262534" : sand ? "#c79b67" : "#367a91", [
            [center - 1.51, 0, z - 2.6],
            [center + 0.91, 0, z - 2.2],
            [center + 1.5, 0, z + 1.7],
            [center - 0.3, 0, z + 2.9],
            [center - 1.52, 0, z + 0.4],
          ]);
          surface(oil ? "#65516e" : sand ? "#ded09a" : "#8dd1dc", [
            [center - 0.9, 0.03, z - 1.6],
            [center + 0.7, 0.03, z - 0.8],
            [center + 0.5, 0.03, z - 0.55],
            [center - 0.8, 0.03, z - 1.2],
          ]);
          return;
        }
        if (obstacle.kind === "crates") {
          for (const offset of [-0.86, 0.86])
            block(
              center + offset,
              obstacle.at,
              1.6,
              1.05,
              1.4,
              "#a97446",
              "#725030",
              "#c89a67",
            );
          return;
        }
        block(
          center,
          obstacle.at,
          3.25,
          0.94,
          0.68,
          "#ad5942",
          "#814c3e",
          "#e9a16e",
        );
        for (const dx of [-1, 0, 1]) {
          const left = center + dx - 0.24,
            z = obstacle.at;
          surface("#f6df9f", [
            [left, 0.18, z],
            [left + 0.34, 0.18, z],
            [left + 0.62, 0.77, z],
            [left + 0.27, 0.77, z],
          ]);
        }
      },
    });
  }
  if (race.waveDistance >= nearest && race.elapsed > 1.25) {
    const z = race.waveDistance;
    const center = roadCenter(z);
    objects.push({
      distance: z,
      draw: () => {
        const ridge: Vertex[] = Array.from({ length: 22 }, (_, index) => [
          center - 15 + index * 1.4,
          1.34 + 0.78 * Math.sin(race.elapsed * 10 + index),
          z + Math.sin(index) * 1.7,
        ]);
        surface("#27b7cec9", [
          ...ridge,
          [center + 15, 0, z - 5],
          [center - 15, 0, z - 5],
        ]);
        road.beginPath();
        ridge.forEach(([x, y, distance], index) => {
          const point = project(x, y, distance);
          if (index === 0) road.moveTo(point.x, point.y);
          else road.lineTo(point.x, point.y);
        });
        road.strokeStyle = "#e9ffff";
        road.lineWidth = 4;
        road.stroke();
      },
    });
  }
  for (const {
    distance,
    lane,
    index,
    name,
    steering,
    color,
    impact,
    lateralSpeed,
    slow,
  } of cars) {
    if (distance < nearest + 2 || distance >= farthest) continue;
    const [body, side] = colors[color ?? index];
    objects.push({
      distance,
      draw: () =>
        car(
          distance,
          lane,
          body,
          side,
          steering + (impact === "oil" && slow > 0 ? lateralSpeed * 0.55 : 0),
          name,
        ),
    });
  }
  objects.sort((a, b) => b.distance - a.distance).forEach(({ draw }) => draw());
}
