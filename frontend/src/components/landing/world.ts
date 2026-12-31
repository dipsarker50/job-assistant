import * as T from "three";
import { clamp, smooth } from "./scroll";

/**
 * The 3D story: the yellow dot of the logo travels from the first "j" to the last one.
 * One number from 0 to 5 decides where everything is, so it runs the same forwards and backwards.
 */
export type World = { goTo(place: number, hidden: boolean): void; show(): void; remove(): void };

const BLUE = "#1546f0";
const NAVY = "#0b1433";
const YELLOW = "#ffdf6b";
const SKY = "#e8eefc";
const MUTED = "#4d587a";
const TRACK = "#dbe3f6";

/** Places along the road (x). Far enough apart that the last stop is never behind the text. */
const WALL = 33;
const STEPS = 68;
const CV = 101;
const BUTTON = 128;
const END = 162;

/** How sharp the picture is at most. More costs much time and is hard to see while things move. */
const SHARPEST = 1.25;
const ROUGHEST = 0.75;

/** What to look at in each chapter, how big it is, from where, and the colours. */
const LOOKS = [
  { at: [0.6, 5.6, 0], w: 9, h: 13.5, yaw: -0.32, pitch: 0.1, side: 1, bg: BLUE, city: "#2a58f5", fill: "#ffffff", track: "#4c74f8" },
  { at: [WALL, 6.6, -2], w: 21, h: 16, phoneW: 15, yaw: 0.16, pitch: 0.1, side: 1, bg: SKY, city: "#d3defa", fill: BLUE, track: "#c6d3f6" },
  { at: [STEPS + 9.4, 5.6, 0], w: 23, h: 14.5, yaw: -0.3, pitch: 0.2, side: 1, bg: NAVY, city: "#18254f", fill: "#6d8fff", track: "#26345f" },
  { at: [CV, 5.1, 0], w: 14, h: 12.5, yaw: 0.26, pitch: 0.08, side: -1, bg: SKY, city: "#d3defa", fill: BLUE, track: "#c6d3f6" },
  { at: [BUTTON, 4.5, 0], w: 14.5, h: 14.5, yaw: -0.2, pitch: 0.46, side: 1, bg: "#a9bdff", city: "#94abf8", fill: BLUE, track: "#8ea6f6" },
  { at: [END + 0.6, 5.6, 0], w: 9, h: 13.5, yaw: 0.32, pitch: 0.1, side: 1, bg: BLUE, city: "#2a58f5", fill: "#ffffff", track: "#4c74f8" },
];

/** The seven jobs that go on to the steps, with their scores. */
const JOBS: [title: string, type: string, score: number][] = [
  ["Embedded Engineer", "Part-time", 22],
  ["Network Engineer", "Full-time", 35],
  ["Senior Java Engineer", "Full-time", 48],
  ["Backend Developer", "Full-time", 61],
  ["QA Engineer", "Contract", 68],
  ["Frontend Engineer", "Full-time", 74],
  ["Full-Stack Developer", "Full-time", 86],
];
const OTHER_JOBS: [title: string, type: string][] = [
  ["Data Analyst", "Full-time"],
  ["Product Designer", "Contract"],
  ["Android Developer", "Full-time"],
  ["Support Engineer", "Part-time"],
  ["DevOps Engineer", "Full-time"],
  ["Project Manager", "Full-time"],
];
/** Their places among the 25 cards of the wall. */
const PLACES = [12, 3, 20, 9, 16, 6, 18];
const BEST = 6;

type Point = [x: number, y: number, z: number];
type Move = { from: number; to: number; a: Point; b: Point; jump: number };
type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

const mix = T.MathUtils.lerp;
const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
const inOut = (t: number) => smooth(0, 1, t);
/** Lets the browser react to the visitor between two parts of the work. */
const pause = () => new Promise<void>((done) => setTimeout(done));
const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

export async function createWorld(stage: HTMLElement, signal: AbortSignal, onLost: () => void): Promise<World> {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    powerPreference: "high-performance",
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) throw new Error("no fast 3D on this device");
  await Promise.all(["450", "730"].map((weight) => document.fonts.load(`${weight} 30px "Mona Sans"`)));

  const renderer = new T.WebGLRenderer({ canvas, context: gl });
  renderer.toneMapping = T.NoToneMapping; // Keeps the brand colours exact.
  renderer.localClippingEnabled = true;
  const background = new T.Color(BLUE);
  const fog = new T.Fog(BLUE, 40, 110);
  const scene = new T.Scene();
  scene.background = background;
  scene.fog = fog;
  const camera = new T.PerspectiveCamera(34, 1, 1, 260);
  const sun = new T.DirectionalLight("#ffffff", 1.75);
  scene.add(new T.HemisphereLight("#ffffff", "#c3ccea", 2), sun, sun.target);
  const textures: T.Texture[] = [];

  /* ---- helpers ---- */
  const material = (color: string, options: T.MeshStandardMaterialParameters = {}) =>
    new T.MeshStandardMaterial({ color, roughness: 0.62, ...options });
  const add = <M extends T.Object3D>(object: M, x = 0, y = 0, z = 0) => {
    object.position.set(x, y, z);
    scene.add(object);
    return object;
  };
  const box = (w: number, h: number, d: number, radius: number, bevel = 0.05) => {
    const x = w / 2 - bevel;
    const y = h / 2 - bevel;
    const r = Math.min(radius, x, y);
    const shape = new T.Shape();
    shape.moveTo(-x + r, -y);
    shape.lineTo(x - r, -y);
    shape.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
    shape.lineTo(x, y - r);
    shape.absarc(x - r, y - r, r, 0, Math.PI / 2);
    shape.lineTo(-x + r, y);
    shape.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
    shape.lineTo(-x, -y + r);
    shape.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    const depth = d - bevel * 2;
    return new T.ExtrudeGeometry(shape, {
      depth,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: 8,
    }).translate(0, 0, -depth / 2);
  };
  const setFont = (c: CanvasRenderingContext2D, weight: number, size: number, spacing = 0) => {
    c.font = `${weight} ${size}px "Mona Sans", sans-serif`;
    c.fontStretch = weight > 700 ? "semi-expanded" : "normal";
    c.letterSpacing = `${spacing * size}px`;
  };
  const picture = (w: number, h: number, draw: Draw) => {
    const paper = document.createElement("canvas");
    paper.width = w;
    paper.height = h;
    draw(paper.getContext("2d")!, w, h);
    const texture = new T.CanvasTexture(paper);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    textures.push(texture);
    return texture;
  };
  const face = (w: number, h: number, map: T.Texture) =>
    new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true, fog: false }));
  const pill = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, h / 2);
    c.fill();
  };

  /* A soft dark spot under a thing. Real shadows need the whole scene to be drawn twice. */
  const spotMap = picture(128, 128, (c) => {
    const fade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, "#ffffff");
    fade.addColorStop(0.45, "#ffffffa0");
    fade.addColorStop(1, "#ffffff00");
    c.fillStyle = fade;
    c.fillRect(0, 0, 128, 128);
  });
  const spotShape = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const spot = (w: number, d: number, opacity: number) => {
    const mesh = new T.Mesh(
      spotShape,
      new T.MeshBasicMaterial({ map: spotMap, color: NAVY, transparent: true, opacity, depthWrite: false, fog: false }),
    );
    mesh.scale.set(w, 1, d);
    return mesh;
  };

  /* ---- a quiet city of match bars, far away ---- */
  const cityMaterial = material("#ffffff", {
    roughness: 1,
    clippingPlanes: [new T.Plane(new T.Vector3(0, 1, 0), 0)],
  });
  const CITY = 114;
  const city = new T.InstancedMesh(box(3.6, 40, 3.6, 0.8, 0.12).translate(0, -20, 0), cityMaterial, CITY);
  city.frustumCulled = false;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const matrix = new T.Matrix4();
  for (let i = 0; i < CITY; i++) {
    const row = i % 3;
    const x = -34 + (i / CITY) * 240 + random() * 2;
    const y = 3 + random() * random() * (13 + row * 6);
    city.setMatrixAt(i, matrix.makeTranslation(x, y, -24 - row * 11 - random() * 4));
  }
  scene.add(city);

  /* ---- the letter j, the same shape as in the logo ---- */
  const unit = 0.26;
  const jx = (value: number) => (value - 32) * unit;
  const jy = (value: number) => (49 - value) * unit + 1.1;
  const BALL = 1.35;
  const DOT = { x: jx(37.5), y: jy(15.5) };
  const white = material("#ffffff");
  const stroke = 1.105;
  const at = (a: number, b: number) => new T.Vector3(jx(a), jy(b), 0);
  const round = 9 * 0.5523;
  const letter = new T.CurvePath<T.Vector3>();
  letter.add(new T.LineCurve3(at(37.5, 27), at(37.5, 40)));
  letter.add(new T.CubicBezierCurve3(at(37.5, 40), at(37.5, 40 + round), at(28.5 + round, 49), at(28.5, 49)));
  letter.add(new T.LineCurve3(at(28.5, 49), at(25, 49)));
  // TubeGeometry accepts every curve, but its type names only single ones.
  const tube = new T.TubeGeometry(letter as unknown as T.Curve<T.Vector3>, 60, stroke, 24);
  const cap = new T.SphereGeometry(stroke, 24, 16);
  for (const x of [0, END]) {
    const group = add(new T.Group(), x);
    group.add(new T.Mesh(tube, white));
    for (const end of [at(37.5, 27), at(25, 49)]) {
      const mesh = new T.Mesh(cap, white);
      mesh.position.copy(end);
      group.add(mesh);
    }
    add(spot(9, 5, 0.34), x, 0.02, 0.3);
  }

  /* ---- the ball, and the match bar that fills behind it ---- */
  const ball = new T.Mesh(
    new T.SphereGeometry(BALL, 40, 28),
    material(YELLOW, { roughness: 0.45, emissive: YELLOW, emissiveIntensity: 0.16 }),
  );
  scene.add(ball);
  const ballSpot = add(spot(3.6, 3.6, 0.4));
  const ROAD = 5;
  const ROAD_Z = 3.4;
  const trackMaterial = material(TRACK);
  const fillMaterial = material(BLUE);
  const slab = (use: T.Material, h: number, w: number) =>
    new T.Mesh(new T.BoxGeometry(1, h, w).translate(0.5, 0, 0), use);
  const track = add(slab(trackMaterial, 0.22, 1.5), ROAD, 0.11, ROAD_Z);
  track.scale.x = BUTTON - ROAD;
  const fill = add(slab(fillMaterial, 0.3, 1.6), ROAD, 0.15, ROAD_Z);
  await pause();

  /* ---- job cards ---- */
  const CARD_W = 4.1;
  const CARD_H = 2.15;
  const cardShape = box(CARD_W, CARD_H, 0.24, 0.42);
  const paper = material("#ffffff", { roughness: 0.8, emissive: "#ffffff", emissiveIntensity: 0.12 });
  const cardPicture = (title: string, type: string, score?: number) =>
    picture(820, 430, (c, w) => {
      c.fillStyle = NAVY;
      setFont(c, 700, 62, -0.025);
      c.fillText(title, 56, 116, w - 110);
      c.fillStyle = MUTED;
      setFont(c, 500, 44);
      c.fillText(type, 56, 182);
      if (score === undefined) {
        pill(c, 56, 262, 560, 26, TRACK);
        pill(c, 56, 322, 400, 26, TRACK);
        return;
      }
      const isLow = score < 50;
      const color = isLow ? "#5d688c" : BLUE;
      pill(c, 56, 342, w - 112, 26, TRACK);
      pill(c, 56, 342, ((w - 112) * score) / 100, 26, color);
      c.fillStyle = color;
      setFont(c, 740, 108, -0.03);
      c.fillText(String(score), 52, 310);
      c.fillStyle = MUTED;
      setFont(c, 500, 40);
      c.fillText(isLow ? "low match" : "CV match", 200, 306);
    });
  const otherPictures = OTHER_JOBS.map(([title, type]) => cardPicture(title, type));
  const cards = Array.from({ length: 25 }, (_, i) => {
    const group = add(new T.Group());
    group.add(new T.Mesh(cardShape, paper));
    const rank = PLACES.indexOf(i);
    const job = JOBS[rank];
    const front = face(CARD_W, CARD_H, job ? cardPicture(job[0], job[1]) : otherPictures[i % OTHER_JOBS.length]!);
    front.position.z = 0.135;
    group.add(front);
    let scored: typeof front | undefined;
    if (job) {
      scored = face(CARD_W, CARD_H, cardPicture(...job));
      scored.position.z = 0.14;
      group.add(scored);
    }
    const column = (i % 5) - 2;
    const row = Math.floor(i / 5);
    return {
      group,
      front,
      scored,
      rank,
      start: new T.Vector3(WALL + (i % 2 ? 3.2 : -3.2), 1.4, -1.6),
      slot: new T.Vector3(WALL + column * 4.5, 3.6 + (4 - row) * 2.55, -5.5 + column ** 2 * 0.45),
      turn: -column * 0.1,
      late: ((i * 7) % 25) / 25,
    };
  });
  const bestCard = cards[PLACES[BEST]!]!.group;
  const wallSpot = add(spot(27, 7, 0.3), WALL, 0.02, -4.6);
  await pause();

  /* ---- where the cards come from ---- */
  const siteShape = box(5.2, 2.3, 2.2, 0.5, 0.08);
  const siteMaterial = material(BLUE);
  for (const [name, x] of [
    ["Job sites", WALL - 3.2],
    ["Remote jobs", WALL + 3.2],
  ] as const) {
    const site = add(new T.Mesh(siteShape, siteMaterial), x, 1.15, -1.2);
    const sign = picture(780, 345, (c, w) => {
      c.fillStyle = "#ffffff";
      c.textAlign = "center";
      setFont(c, 720, 104, -0.025);
      c.fillText(name, w / 2, 208);
    });
    const front = face(5.2, 2.3, sign);
    front.position.z = 1.11;
    site.add(front);
    add(spot(7.4, 4.4, 0.42), x, 0.03, -0.9);
  }

  /* ---- the score steps ---- */
  const stepX = (i: number) => STEPS + i * 3;
  const stepShape = box(2.7, 20, 3.6, 0.45, 0.08).translate(0, -10, 0);
  const aboveGround = [new T.Plane(new T.Vector3(0, 1, 0), 0)];
  const lowStep = material("#56628f", { clippingPlanes: aboveGround });
  const goodStep = material("#3f6bff", { clippingPlanes: aboveGround });
  const steps = JOBS.map(([, , score], i) => {
    const mesh = add(new T.Mesh(stepShape, score < 50 ? lowStep : goodStep), stepX(i));
    const number = picture(520, 300, (c, w) => {
      c.fillStyle = "#ffffff";
      c.textAlign = "center";
      setFont(c, 740, 190, -0.04);
      c.fillText(String(score), w / 2, 220);
    });
    return { mesh, sign: add(face(2.6, 1.5, number), stepX(i), 0, 1.84), height: 0.6 + score * 0.074 };
  });
  await pause();

  /* ---- the CV. New lines slide into their places ---- */
  const cv = add(new T.Group());
  cv.add(new T.Mesh(box(6.6, 8.8, 0.3, 0.45), paper));
  const cvFace = face(
    6.6,
    8.8,
    picture(990, 1320, (c) => {
      const line = (text: string, y: number, weight = 460) => {
        c.fillStyle = weight > 600 ? NAVY : "#3c4668";
        setFont(c, weight, 38);
        c.fillText(text, 78, y);
      };
      c.fillStyle = NAVY;
      setFont(c, 740, 88, -0.03);
      c.fillText("Nadia Rahman", 74, 150);
      line("Web Developer, Dhaka", 216);
      c.fillStyle = BLUE;
      setFont(c, 720, 50, -0.01);
      c.fillText("Work", 78, 336);
      c.fillText("Skills", 78, 906);
      line("Sample Studio, 2024 to now", 404, 650);
      line("Tested web apps before each release", 768);
      line("TypeScript, PostgreSQL, SQL, Linux", 1126);
      c.fillStyle = TRACK;
      for (const y of [450, 590, 950]) {
        c.beginPath();
        c.roundRect(66, y, 858, 100, 24);
        c.fill();
      }
    }),
  );
  cvFace.position.z = 0.16;
  cv.add(cvFace);
  const stripShape = box(5.72, 0.67, 0.26, 0.17, 0.03);
  const yellow = material(YELLOW);
  const newLines = [
    { text: "Built web apps with React and Node.js", y: 500 },
    { text: "Built REST APIs with PostgreSQL", y: 640 },
    { text: "React, Node.js", y: 1000 },
  ].map(({ text, y }) => {
    const group = new T.Group();
    group.add(new T.Mesh(stripShape, yellow));
    const words = picture(1144, 134, (c) => {
      c.fillStyle = NAVY;
      setFont(c, 640, 52, -0.01);
      c.fillText(text, 30, 85);
    });
    const front = face(5.72, 0.67, words);
    front.position.z = 0.135;
    group.add(front);
    cv.add(group);
    return { group, y: (660 - y) / 150 };
  });
  const cvSpot = add(spot(9, 4.4, 0.34));

  /* ---- the big button ---- */
  add(new T.Mesh(box(12.4, 7, 1.1, 3.4, 0.12).rotateX(-Math.PI / 2), material(NAVY)), BUTTON, 0.55);
  add(spot(18, 11, 0.4), BUTTON, 0.02, 0.4);
  const button = add(new T.Group());
  button.add(new T.Mesh(box(11, 5.7, 1.5, 2.8, 0.2).rotateX(-Math.PI / 2), material(BLUE)));
  const buttonFace = face(
    11,
    5.7,
    picture(1320, 684, (c, w) => {
      c.fillStyle = "#ffffff";
      c.textAlign = "center";
      setFont(c, 730, 170, -0.03);
      c.fillText("Apply", w / 2, 560);
    }),
  );
  buttonFace.rotation.x = -Math.PI / 2;
  buttonFace.position.y = 0.765;
  button.add(buttonFace);
  const BUTTON_TOP = 2.25;

  /* ---- the way of the ball. A jump of 0 is rolling ---- */
  const onRoad = (x: number): Point => [x, 0.24 + BALL, ROAD_Z];
  const onStep = (i: number): Point => [stepX(i), steps[i]!.height + BALL, 0.75];
  const onButton: Point = [BUTTON, BUTTON_TOP + BALL, -0.9];
  const route: Move[] = [
    { from: 0.1, to: 0.34, a: [DOT.x, DOT.y, 0], b: onRoad(8), jump: 1.4 },
    { from: 0.34, to: 0.46, a: onRoad(8), b: onRoad(11.5), jump: 1.3 },
    { from: 0.46, to: 1, a: onRoad(11.5), b: onRoad(WALL + 6.8), jump: 0 },
    { from: 1, to: 1.3, a: onRoad(WALL + 6.8), b: onRoad(STEPS - 3.6), jump: 0 },
    ...JOBS.map((_, i) => ({
      from: 1.3 + i * 0.1,
      to: 1.4 + i * 0.1,
      a: i ? onStep(i - 1) : onRoad(STEPS - 3.6),
      b: onStep(i),
      jump: i ? 1.1 : 1.6,
    })),
    { from: 2.2, to: 2.44, a: onStep(BEST), b: onRoad(CV - 9), jump: 1.6 },
    { from: 2.44, to: 2.55, a: onRoad(CV - 9), b: onRoad(CV - 7), jump: 0.9 },
    { from: 2.55, to: 3, a: onRoad(CV - 7), b: onRoad(CV - 3.4), jump: 0 },
    { from: 3.05, to: 3.5, a: onRoad(CV - 3.4), b: onRoad(BUTTON - 10), jump: 0 },
    { from: 3.5, to: 3.88, a: onRoad(BUTTON - 10), b: onButton, jump: 6.5 },
    { from: 4.28, to: 4.92, a: onButton, b: [END + DOT.x, DOT.y, 0], jump: 8 },
  ];
  const placeBall = (q: number) => {
    let point = route[0]!.a;
    for (const move of route) {
      if (q < move.from) break;
      point = move.b;
      if (q < move.to) {
        const t = (q - move.from) / (move.to - move.from);
        const { a, b, jump } = move;
        ball.position.set(mix(a[0], b[0], t), mix(a[1], b[1], t) + 4 * jump * t * (1 - t), mix(a[2], b[2], t));
        return;
      }
    }
    ball.position.set(...point);
  };

  /* ---- where everything is, for one place in the story ---- */
  let width = 1;
  let height = 1;
  let sharpness = Math.min(devicePixelRatio, SHARPEST);
  let frames: { at: T.Vector3; distance: number; yaw: number; pitch: number; sx: number; sy: number }[] = [];
  const tan = Math.tan((17 * Math.PI) / 180);
  const resize = () => {
    width = innerWidth;
    height = stage.clientHeight;
    const isPhone = width <= 820 && !(width > 600 && height <= 560);
    renderer.setPixelRatio(sharpness);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    frames = LOOKS.map((look, i) => {
      const isShort = height < 700;
      const wide = (isPhone && look.phoneW) || look.w;
      const room = isPhone ? (i === 0 ? (isShort ? 0.36 : 0.47) : 0.54) : 0.8;
      return {
        at: new T.Vector3(...look.at),
        distance: Math.max(wide / (2 * tan * camera.aspect * (isPhone ? 0.9 : 0.54)), look.h / (2 * tan * room)),
        yaw: look.yaw * (isPhone ? 0.7 : 1),
        pitch: look.pitch,
        sx: isPhone ? 0 : -0.215 * look.side,
        sy: isPhone ? (i === 0 ? (isShort ? 0.24 : 0.2) : 0.13) : 0,
      };
    });
  };
  const colors = LOOKS.map((look) => ({
    bg: new T.Color(look.bg),
    city: new T.Color(look.city),
    fill: new T.Color(look.fill),
    track: new T.Color(look.track),
  }));
  const blueBetween = new T.Color("#4f74f6");
  const cityBetween = new T.Color("#4268ee");
  /** To and from the night scene the colour goes through blue, never through grey. */
  const blend = (target: T.Color, from: T.Color, via: T.Color | null, to: T.Color, t: number) => {
    if (!via) target.lerpColors(from, to, t);
    else if (t < 0.5) target.lerpColors(from, via, t * 2);
    else target.lerpColors(via, to, t * 2 - 1);
  };
  const pointer = { x: 0, y: 0, toX: 0, toY: 0 };
  let hop = -1;
  let press = -1;
  let bounce = 0;
  const center = new T.Vector3();
  const goal = new T.Vector3();
  /** Moves a card on from where it is, in an arc. */
  const fly = (group: T.Group, x: number, y: number, z: number, t: number, arc: number) => {
    group.position.lerp(goal.set(x, y, z), t);
    group.position.y += Math.sin(Math.PI * t) * arc;
  };

  const pose = (q: number) => {
    const i = Math.min(4, Math.floor(q));
    const t = q - i;
    const e = inOut(t);
    const from = frames[i]!;
    const to = frames[i + 1]!;

    /* The camera and the light. */
    center.lerpVectors(from.at, to.at, e);
    const distance = mix(from.distance, to.distance, e) * (1 + 0.1 * Math.sin(Math.PI * e));
    const yaw = mix(from.yaw, to.yaw, e) + pointer.x * 0.05;
    const pitch = mix(from.pitch, to.pitch, e) + pointer.y * 0.03;
    camera.position.set(
      center.x + Math.sin(yaw) * Math.cos(pitch) * distance,
      center.y + Math.sin(pitch) * distance,
      center.z + Math.cos(yaw) * Math.cos(pitch) * distance,
    );
    camera.lookAt(center);
    camera.setViewOffset(width, height, mix(from.sx, to.sx, e) * width, mix(from.sy, to.sy, e) * height, width, height);
    sun.target.position.copy(center);
    sun.position.set(center.x - 13, 30, center.z + 22);

    /* Colours change between chapters, when no text is on the screen. */
    const change = smooth(0.4, 0.62, t);
    const before = colors[i]!;
    const after = colors[i + 1]!;
    const isNight = i === 1 || i === 2;
    blend(background, before.bg, isNight ? blueBetween : null, after.bg, change);
    blend(cityMaterial.color, before.city, isNight ? cityBetween : null, after.city, change);
    fillMaterial.color.lerpColors(before.fill, after.fill, change);
    trackMaterial.color.lerpColors(before.track, after.track, change);
    fog.color.copy(background);
    fog.near = distance + 14;
    fog.far = distance + 62;

    /* Cards: out of the two sites, into the wall. Then seven go on to the steps. */
    let onWall = 0;
    for (const card of cards) {
      const { group, rank } = card;
      const n = easeOut((q - 0.42 - card.late * 0.36) / 0.24);
      onWall += n;
      group.position.lerpVectors(card.start, card.slot, n);
      group.position.y += Math.sin(Math.PI * n) * 1.6;
      group.scale.setScalar(mix(0.45, 1, n));
      group.rotation.set(0, card.turn * n, (1 - n) * 0.5 * (card.late > 0.5 ? 1 : -1));
      group.visible = n > 0.001;
      if (!card.scored) {
        // Jobs that do not fit drop out.
        const away = inOut((q - 1.35 - card.late * 0.2) / 0.3);
        group.position.y -= away * 3;
        group.scale.multiplyScalar(Math.max(0.001, 1 - away));
        group.visible &&= away < 1;
        continue;
      }
      const m = inOut((q - 1.2 - rank * 0.035) / 0.4);
      card.scored.material.opacity = smooth(0.55, 0.95, m);
      card.scored.visible = m > 0.5;
      card.front.visible = m < 0.98;
      if (m === 0) continue;
      const isBest = rank === BEST;
      const top = steps[rank]!.height;
      if (isBest) fly(group, stepX(rank) - 1.2, top + 4.6, -1.3, m, 4);
      else fly(group, stepX(rank), top + CARD_H * 0.36 + 0.08, -1.3, m, 4);
      group.rotation.y = mix(card.turn, 0, m);
      group.scale.setScalar(mix(1, isBest ? 1.1 : 0.7, m));
      if (!isBest) continue;
      const toCv = inOut((q - 2.3) / 0.45);
      const toButton = inOut((q - 3.3) / 0.45);
      if (toCv > 0) {
        fly(group, CV - 4, 6.4, -0.4, toCv, 3);
        group.scale.setScalar(mix(1.1, 1.2, toCv));
        group.rotation.y = 0.16 * toCv;
      }
      if (toButton > 0) {
        fly(group, BUTTON - 4.2, 5.4, -5.4, toButton, 3);
        group.scale.setScalar(mix(1.2, 1.35, toButton));
        group.rotation.y = mix(0.16, 0.05, toButton);
      }
    }
    wallSpot.material.opacity = 0.3 * (onWall / cards.length) * (1 - smooth(1.3, 1.7, q));
    wallSpot.visible = wallSpot.material.opacity > 0.01;

    /* The steps grow. */
    steps.forEach((step, n) => {
      const grown = easeOut((q - 1.12 - n * 0.04) / 0.3);
      const y = Math.max(0.02, step.height * grown);
      step.mesh.position.y = y;
      step.mesh.visible = step.sign.visible = grown > 0;
      step.sign.position.y = y - 1;
      step.sign.material.opacity = smooth(0.7, 1, grown);
    });

    /* The CV. */
    const go = inOut((q - 3.32) / 0.45);
    cv.position.set(
      mix(CV + 3, BUTTON + 3.3, go),
      mix(4.7, 5.6, go) + Math.sin(Math.PI * go) * 3,
      mix(-1.2, -5.6, go),
    );
    cv.rotation.set(-0.05, mix(-0.12, -0.08, go), 0);
    cv.scale.setScalar(mix(1, 0.82, go));
    newLines.forEach(({ group, y }, n) => {
      const u = easeOut((q - 2.5 - n * 0.12) / 0.26);
      group.position.set(mix(9, 0, u), y + Math.sin(Math.PI * u) * 0.5, mix(3.5, 0.24, u));
      group.rotation.z = (1 - u) * -0.35;
      group.visible = u > 0;
    });
    const bye = inOut((q - 4.32) / 0.4);
    if (bye > 0) {
      for (const object of [cv, bestCard]) {
        object.position.y -= bye * 2;
        object.scale.multiplyScalar(Math.max(0.001, 1 - bye));
      }
    }
    cv.visible = bye < 1;
    bestCard.visible &&= bye < 1;
    cvSpot.position.set(cv.position.x, 0.02, cv.position.z + 0.4);
    cvSpot.material.opacity = 0.34 * (1 - go);
    cvSpot.visible = go < 0.98;

    /* The button goes down when the ball lands, and up again to throw it. */
    const landing = smooth(3.86, 3.9, q) * (1 - 0.75 * smooth(3.94, 4, q));
    const throwing = 0.75 * smooth(4.16, 4.26, q) * (1 - smooth(4.28, 4.32, q)) - 0.25 * smooth(4.28, 4.32, q);
    const down = landing + throwing + (press >= 0 ? Math.sin(Math.PI * press) * 0.8 : 0);
    const dy = -0.55 * clamp(down);
    button.position.set(BUTTON, 1.5 + dy, 0);

    /* The ball, and its spot on whatever is below it. */
    placeBall(q);
    if (hop >= 0) ball.position.y += 4 * 2.2 * hop * (1 - hop);
    else if (q < 0.1) ball.position.y += Math.max(0, Math.sin(bounce * 1.9)) ** 2 * 0.5;
    if (q >= 3.88 && q <= 4.28) ball.position.y += dy;
    const { x, y, z } = ball.position;
    fill.scale.x = clamp(x - ROAD, 0.01, BUTTON - ROAD);
    fill.visible = x > ROAD + 0.1;
    const step = steps[Math.round((x - STEPS) / 3)];
    let floor = 0.03;
    if (step && z < 1.7) floor = step.mesh.position.y + 0.01;
    else if (Math.abs(x - BUTTON) < 5.4 && z < 2.6) floor = BUTTON_TOP + dy + 0.02;
    else if (x > ROAD && x < BUTTON && z > 2.7) floor = 0.31;
    const above = Math.max(0, y - BALL - floor);
    ballSpot.position.set(x, floor, z);
    ballSpot.material.opacity = 0.42 * Math.max(0, 1 - above / 7);
    ballSpot.scale.setScalar(3 + above * 0.35);
    ballSpot.visible = q > 0.1 && ballSpot.material.opacity > 0.01;
  };

  /* ---- drawing, only when something changes ---- */
  let wanted = 0;
  let shown = 0;
  let isHidden = false;
  let isReady = false;
  let isDirty = true;
  let request = 0;
  let last = 0;
  let slow = 0;
  const wake = () => {
    if (isReady && !request) request = requestAnimationFrame(frame);
  };
  function frame(now: number) {
    request = 0;
    if (isHidden || document.hidden) {
      last = 0;
      return;
    }
    const passed = last ? now - last : 16;
    const dt = Math.min(0.05, passed / 1000);
    const before = shown;
    // Close behind the scrolling: only the jumps of a mouse wheel are rounded off.
    shown = mix(shown, wanted, 1 - Math.exp(-18 * dt));
    if (Math.abs(wanted - shown) < 0.0004) shown = wanted;
    pointer.x = mix(pointer.x, pointer.toX, 1 - Math.exp(-6 * dt));
    pointer.y = mix(pointer.y, pointer.toY, 1 - Math.exp(-6 * dt));
    if (hop >= 0 && (hop += dt / 0.6) > 1) hop = -1;
    if (press >= 0 && (press += dt / 0.35) > 1) press = -1;
    // The ball bounces three times to invite a scroll, then it rests.
    const isBouncing = shown < 0.1 && bounce * 1.9 < Math.PI * 5;
    if (isBouncing) bounce += dt;
    const isMoving =
      shown !== before ||
      shown !== wanted ||
      hop >= 0 ||
      press >= 0 ||
      isBouncing ||
      Math.abs(pointer.toX - pointer.x) + Math.abs(pointer.toY - pointer.y) > 0.002;
    if (isMoving || isDirty) {
      isDirty = false;
      pose(shown);
      renderer.render(scene, camera);
    }
    if (!isMoving) {
      last = 0;
      return;
    }
    last = now;
    // A slow device gets a less sharp picture.
    slow = passed > 24 && passed < 200 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 20 && sharpness > ROUGHEST) {
      sharpness = Math.max(ROUGHEST, sharpness - 0.25);
      slow = 0;
      resize();
      isDirty = true;
    }
    wake();
  }

  /* ---- the ball and the big button react to a click ---- */
  const ray = new T.Raycaster();
  const target = new T.Vector2();
  const onClick = (event: MouseEvent) => {
    if (isHidden || !isReady || (event.target as Element).closest("a, button, summary")) return;
    ray.setFromCamera(target.set((event.clientX / width) * 2 - 1, 1 - (event.clientY / height) * 2), camera);
    if (ray.intersectObject(ball).length) {
      if (hop < 0) hop = 0;
    } else if (Math.abs(shown - 4) < 0.25 && ray.intersectObject(button, true).length) {
      if (press < 0) press = 0;
    }
    wake();
  };

  const remove = () => {
    isReady = false;
    cancelAnimationFrame(request);
    scene.traverse((object) => {
      if (!(object instanceof T.Mesh)) return;
      object.geometry.dispose();
      for (const used of [object.material].flat() as T.Material[]) used.dispose();
    });
    city.dispose();
    for (const texture of textures) texture.dispose();
    renderer.dispose();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
  };

  /* ---- prepare everything before the visitor sees it, so that nothing stops the scrolling later ---- */
  try {
    stage.append(canvas);
    resize();
    pose(0);
    await renderer.compileAsync(scene, camera);
    for (const texture of textures) {
      renderer.initTexture(texture);
      if (textures.indexOf(texture) % 6 === 5) await pause();
    }
    const pixel = new Uint8Array(4);
    let quickest = Number.POSITIVE_INFINITY;
    for (let place = 0; place <= 5; place += 0.5) {
      if (signal.aborted) break;
      pose(place);
      const start = performance.now();
      renderer.render(scene, camera);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // Waits until the picture is really drawn.
      quickest = Math.min(quickest, performance.now() - start);
      await nextFrame();
    }
    if (quickest > 45) throw new Error("this device draws too slowly");
    if (quickest > 14) sharpness = 1;
  } catch (error) {
    remove();
    throw error;
  }

  const redraw = () => {
    isDirty = true;
    wake();
  };
  const onResize = () => {
    resize();
    redraw();
  };
  addEventListener("resize", onResize, { signal });
  document.addEventListener("visibilitychange", redraw, { signal });
  addEventListener("click", onClick, { signal });
  canvas.addEventListener("webglcontextlost", () => isReady && onLost(), { signal });
  if (matchMedia("(hover: hover)").matches) {
    addEventListener(
      "pointermove",
      (event) => {
        if (isHidden) return;
        pointer.toX = (event.clientX / width) * 2 - 1;
        pointer.toY = (event.clientY / height) * 2 - 1;
        wake();
      },
      { passive: true, signal },
    );
  }

  return {
    goTo(place, hidden) {
      wanted = place;
      isHidden = hidden;
      wake();
    },
    show() {
      shown = wanted;
      isReady = true;
      resize();
      pose(shown);
      renderer.render(scene, camera);
      canvas.classList.add("on");
      wake();
    },
    remove,
  };
}
