import {
  golfBounds,
  golfCourse,
  golfHeight,
  golfTheme,
  golfWidth,
} from "@/lib/games/golf";

type Context = CanvasRenderingContext2D;
const scenery = {
  park: {
    ground: ["#a8be87", "#708e5d"],
    turf: ["#4a925c", "#326f4c"],
    rim: "#d6b381",
  },
  city: {
    ground: ["#68777e", "#3c5058"],
    turf: ["#589180", "#39756b"],
    rim: "#d9d0ad",
  },
  desert: {
    ground: ["#e1b079", "#9c654a"],
    turf: ["#9d9b65", "#708450"],
    rim: "#efc48d",
  },
};

function ellipse(
  ctx: Context,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function tree(ctx: Context, x: number, y: number, size: number) {
  ellipse(
    ctx,
    x + size * 0.44,
    y + size * 0.53,
    size * 0.95,
    size * 0.49,
    "#213d334c",
  );
  ctx.fillStyle = "#674e32";
  ctx.fillRect(x - size * 0.12, y, size * 0.24, size * 0.7);
  const crown = ctx.createRadialGradient(
    x - size * 0.36,
    y - size * 0.65,
    1,
    x,
    y,
    size * 1.4,
  );
  crown.addColorStop(0, "#a0be66");
  crown.addColorStop(0.65, "#4e7d48");
  crown.addColorStop(1, "#2e563f");
  for (const [dx, dy, ratio] of [
    [-0.53, -0.05, 0.62],
    [0.53, -0.05, 0.64],
    [0, -0.54, 0.72],
    [0, 0.17, 0.69],
  ]) {
    ctx.fillStyle = crown;
    ctx.beginPath();
    ctx.ellipse(
      x + dx * size,
      y + dy * size,
      ratio * size,
      ratio * size * 0.88,
      -0.3,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

function building(
  ctx: Context,
  x: number,
  y: number,
  width: number,
  height: number,
  light: boolean,
) {
  ctx.fillStyle = "#1b344277";
  ctx.fillRect(x + 5, y + 9, width + 5, height);
  ctx.fillStyle = light ? "#e6c397" : "#a0b0ac";
  ctx.fillRect(x, y + 4, width, height);
  ctx.fillStyle = light ? "#b67f63" : "#657f87";
  ctx.fillRect(x, y, width, height - 8);
  ctx.strokeStyle = light ? "#dba98a" : "#a4b9bc";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 3, y + 3, width - 6, height - 14);
  ctx.fillStyle = "#e7e2c5";
  for (let i = x + 4; i < x + width - 3; i += 6)
    ctx.fillRect(i, y + height - 6, 3, 4);
}

function cactus(ctx: Context, x: number, y: number, size: number) {
  ellipse(ctx, x + 3, y + 2, size * 0.76, size * 0.22, "#663e3755");
  const branches = new Path2D();
  branches.moveTo(x, y);
  branches.lineTo(x, y - size);
  branches.moveTo(x, y - size * 0.42);
  branches.quadraticCurveTo(
    x - size * 0.55,
    y - size * 0.48,
    x - size * 0.54,
    y - size * 0.79,
  );
  branches.moveTo(x, y - size * 0.26);
  branches.quadraticCurveTo(
    x + size * 0.5,
    y - size * 0.32,
    x + size * 0.53,
    y - size * 0.63,
  );
  ctx.lineCap = "round";
  ctx.strokeStyle = "#38614d";
  ctx.lineWidth = size * 0.27;
  ctx.stroke(branches);
  ctx.strokeStyle = "#86a05e";
  ctx.lineWidth = size * 0.08;
  ctx.stroke(branches);
}

export function drawGolfCourse(ctx: Context, hole: number, rules: 1 | 2) {
  const course = golfCourse(hole, rules);
  const { left, right, top, bottom } = golfBounds(course);
  const theme = golfTheme(hole);
  const colors = scenery[theme];
  let seed = hole + 61;
  const random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const ground = ctx.createLinearGradient(0, 0, golfWidth, golfHeight);
  ground.addColorStop(0, colors.ground[0]);
  ground.addColorStop(1, colors.ground[1]);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, golfWidth, golfHeight);
  if (theme === "city") {
    ctx.fillStyle = "#263f4a9b";
    for (const x of [left * 0.45, golfWidth - left * 0.68])
      ctx.fillRect(x, 0, left * 0.31, golfHeight);
    ctx.strokeStyle = "#d6d0ab8f";
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    for (const x of [left * 0.6, golfWidth - left * 0.52]) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, golfHeight);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (let i = 0; i < 270; i++) {
    const x = random() * golfWidth;
    const y = random() * golfHeight;
    ctx.fillStyle = i % 2 === 0 ? "#fff3c322" : "#243a2e22";
    ctx.fillRect(x, y, 1 + random() * 3, 1);
  }
  for (let i = 0; i < 13; i++) {
    const y = 23 + i * 35 + random() * 19;
    const offset = Math.min(left / 2, 19 + random() * 12);
    const x = i % 2 === 0 ? offset : golfWidth - offset;
    if (theme === "city") {
      const width = Math.min(left * 0.48, 27);
      building(
        ctx,
        i % 2 === 0 ? 2 : golfWidth - width - 4,
        y,
        width,
        15 + random() * 18,
        i % 3 === 0,
      );
    } else if (theme === "desert") {
      if (i % 3) cactus(ctx, x, y, 13 + random() * 10);
      else {
        ellipse(ctx, x + 3, y + 3, 10, 5, "#85543d65");
        ellipse(ctx, x, y, 9, 6, "#ddae84");
      }
    } else tree(ctx, x, y, 12 + random() * 11);
  }
  const width = right - left;
  const height = bottom - top;
  ctx.fillStyle = "#182c3058";
  ctx.fillRect(left - 6, top + 4, width + 14, height + 5);
  ctx.fillStyle = colors.rim;
  ctx.fillRect(left - 4, top - 4, width + 8, height + 8);
  const grass = ctx.createLinearGradient(left, top, right, bottom);
  grass.addColorStop(0, colors.turf[0]);
  grass.addColorStop(1, colors.turf[1]);
  ctx.fillStyle = grass;
  ctx.fillRect(left, top, width, height);
  for (let y = top; y < bottom; y += 34) {
    ctx.fillStyle = "#fbffd412";
    ctx.fillRect(left, y, width, Math.min(17, bottom - y));
  }
  for (let i = 0; i < 360; i++) {
    ctx.fillStyle = i % 2 ? "#eaf6a31b" : "#153d3d20";
    ctx.fillRect(
      left + random() * (width - 2),
      top + random() * (height - 2),
      1,
      2,
    );
  }
  ctx.lineWidth = 1.5;
  for (const [regions, fill, edge] of [
    [course.sand, "#cda56b", "#f0d296"],
    [course.water, "#37858d", "#a9cdb5"],
    [
      course.walls,
      theme === "city" ? "#626f73" : "#886647",
      theme === "city" ? "#bdc3b7" : "#d2af80",
    ],
  ] as const) {
    for (const [x, y, w, h] of regions ?? []) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = edge;
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = "#fffad430";
      for (let i = 0; i < Math.ceil((w * h) / 290); i++) {
        ctx.fillRect(
          x + 2 + random() * Math.max(0, w - 8),
          y + 2 + random() * (h - 4),
          regions === course.water ? 6 : 2,
          1,
        );
      }
    }
  }
  ellipse(ctx, course.cup.x, course.cup.y, 8.8, 7.2, "#d9e7ba");
  ellipse(ctx, course.cup.x, course.cup.y, 7.5, 5.9, "#20332e");
  ctx.fillStyle = "#fff3d2";
  ctx.fillRect(course.cup.x - 1, course.cup.y - 26, 2, 21);
  ctx.fillStyle = "#f09169";
  ctx.beginPath();
  ctx.moveTo(course.cup.x + 1, course.cup.y - 27);
  ctx.lineTo(course.cup.x + 19, course.cup.y - 22);
  ctx.lineTo(course.cup.x + 1, course.cup.y - 17);
  ctx.fill();
}
