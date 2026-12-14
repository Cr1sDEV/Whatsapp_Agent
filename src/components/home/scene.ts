import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

type Point = [number, number, number];
const { sin, cos } = Math;

// A gently inflated shell. Separate exponents control the front silhouette and depth.
function shell(w: number, h: number, d: number, face = 2.9, depth = face) {
  const geometry = new T.SphereGeometry(1, 88, 56);
  const pos = geometry.attributes.position;
  const norm = (a: number, b: number, p: number) =>
    Math.pow(Math.abs(a) ** p + Math.abs(b) ** p, 1 / p);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = norm(norm(x, y, face), z, depth);
    pos.setXYZ(i, w * x / (2 * r), h * y / (2 * r), d * z / (2 * r));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function mesh(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material,
  x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geometry, material);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

function ceramic(color: string, roughness = 0.38, metalness = 0.025) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}

function pill(parent: T.Object3D, mat: T.Material, pos: Point, radius: number, length: number) {
  return mesh(parent, new T.CapsuleGeometry(radius, length, 10, 32), mat, ...pos);
}

function tube(parent: T.Object3D, mat: T.Material, radius: number, points: Point[]) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  mesh(parent, new T.TubeGeometry(path, 40, radius, 12, false), mat);
  for (const point of [points[0], points[points.length - 1]]) {
    mesh(parent, new T.SphereGeometry(radius, 18, 12), mat, ...point);
  }
}

function badge(parent: T.Object3D, mat: T.Material, path: T.Shape, bevel: number) {
  return mesh(parent, new T.ExtrudeGeometry(path, {
    depth: 0.028, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 24,
  }), mat);
}

// Soft studio panels reflected in the visor and polished edges.
function studioMap() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#253249";
  context.fillRect(0, 0, 1024, 512);
  context.filter = "blur(10px)";
  context.fillStyle = "#fff";
  context.fillRect(495, 90, 168, 121);
  context.fillRect(847, 58, 58, 198);
  context.fillRect(192, 70, 100, 175);
  context.fillStyle = "#b5fefa";
  context.fillRect(40, 278, 70, 76);
  context.fillRect(530, 340, 410, 32);
  const texture = new T.CanvasTexture(canvas);
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function makeRobot(parent: T.Object3D) {
  const white = ceramic("#f6fcff");
  const teal = ceramic("#02ca9a", 0.29, 0.1);
  const darkTeal = ceramic("#087f78", 0.27, 0.38);
  const trim = ceramic("#92b2bf", 0.34, 0.29);
  const visor = ceramic("#0d1c34", 0.26, 0.35);
  const light = new T.MeshBasicMaterial({ color: "#80ffe3" });
  const robot = group(parent);
  const head = group(robot, 0, 0.75);
  mesh(head, shell(3.58, 2.64, 2.36, 2.75, 2.65), white);
  mesh(head, shell(3.18, 2.13, 1.3, 2.72, 2.45), trim, 0, -0.056, 0.749);
  mesh(head, shell(3.067, 2.018, 1.31, 2.72, 2.45), visor, 0, -0.057, 0.854);

  const glow = document.createElement("canvas");
  glow.width = glow.height = 64;
  const ctx = glow.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, "#42ffe3");
  g.addColorStop(1, "#42ffe300");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const halo = new T.SpriteMaterial({ map: new T.CanvasTexture(glow), opacity: 0.24, blending: T.AdditiveBlending, depthWrite: false });
  const eyes = [-1, 1].map(s => {
    const eye = pill(head, light, [s * 0.626, 0.005, 1.479], 0.119, 0.293);
    eye.rotation.y = s * 0.15;
    eye.scale.z = 0.46;
    const bloom = new T.Sprite(halo);
    bloom.scale.set(0.63, 0.96, 1);
    bloom.position.z = 0.245;
    eye.add(bloom);
    const ear = group(head, s * 1.707, -0.04);
    ear.rotation.z = s * -0.045;
    mesh(ear, shell(0.43, 1.19, 1.13, 2.5), darkTeal);
    mesh(ear, shell(0.53, 1.19, 1.04, 2.55), teal, s * 0.08);
    mesh(ear, shell(0.35, 0.95, 0.82), white, s * 0.215);
    mesh(ear, shell(0.12, 0.51, 0.45), teal, s * 0.355);
    return eye;
  });
  tube(head, light, 0.054, [[-0.277,-0.312,1.495],[-0.192,-0.414,1.486],
    [0,-0.47,1.48],[0.192,-0.414,1.486],[0.277,-0.312,1.495]]);
  const antenna = group(head, 0.27, 1.255, -0.15);
  antenna.rotation.z = -0.25;
  mesh(antenna, shell(0.48, 0.26, 0.48), trim);
  pill(antenna, darkTeal, [0, 0.32, 0], 0.076, 0.56);
  mesh(antenna, new T.SphereGeometry(0.264, 40, 32), teal, 0, 0.73);

  const body = group(robot, 0, -1.44);
  body.rotation.z = 0.1;
  mesh(body, shell(1.36, 0.64, 1.3), darkTeal, 0, 0.86);
  mesh(body, shell(1.78, 0.39, 1.62), teal, 0, 0.684);
  const torso = shell(2.02, 1.88, 1.68, 2.39);
  const vertices = torso.attributes.position;
  const colors = [];
  for (let i = 0; i < vertices.count; i++) {
    const y = vertices.getY(i);
    vertices.setX(i, vertices.getX(i) * (1 + y * 0.2));
    const shade = 1 - 0.78 * Math.max(0, y + 0.15) ** 2;
    colors.push(shade, shade, 0.12 + 0.88 * shade);
  }
  torso.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  torso.computeVertexNormals();
  const suit = white.clone();
  suit.vertexColors = true;
  mesh(body, torso, suit);
  mesh(body, shell(0.98, 0.36, 0.95), darkTeal, 0, -0.807);
  mesh(body, shell(0.84, 0.21, 0.86), teal, 0, -0.925);

  const logo = group(body, 0, -0.04, 0.826);
  const bubble = new T.Shape();
  bubble.moveTo(-0.255, -0.308);
  bubble.lineTo(-0.211, -0.145);
  bubble.absarc(0, 0, 0.272, -2.536, -1.9, true);
  bubble.closePath();
  badge(logo, teal, bubble, 0.024);
  for (const side of [-1, 1]) {
    pill(logo, white, [0.099 * side, 0.008, 0.055], 0.038, 0.066);
  }

  const arm = group(body, -1.05, 0.23, 0);
  arm.rotation.z = -0.49;
  mesh(arm, shell(0.58, 0.72, 0.6), darkTeal);
  mesh(arm, shell(0.68, 1.36, 0.79, 2.26), white, 0, -0.44);
  const hand = group(body, 1.24, -0.11, 0.02);
  mesh(hand, shell(0.66, 0.63, 0.74), darkTeal);
  mesh(hand, shell(0.74, 1.34, 0.8, 2.2), white, 0, 0.23, 0.06);
  return { robot, head, eyes, hand, arm };
}

function makeWhatsApp(parent: T.Object3D) {
  const tile = group(parent);
  const white = new T.MeshBasicMaterial({color: "#ffffff"});
  mesh(tile, new RoundedBoxGeometry(1.41, 1.41, 0.54, 10, 0.268), ceramic("#18d96c", 0.32, 0.06));
  const mark = group(tile, 0, 0.005, 0.259);
  mark.scale.setScalar(1.12);
  const outline = new T.Shape();
  outline.moveTo(-0.431, -0.435);
  outline.lineTo(-0.371, -0.222);
  outline.absarc(0, 0, 0.43, -2.602, -2.10, true);
  outline.lineTo(-0.218, -0.372);
  outline.closePath();
  const cut = new T.Path();
  cut.moveTo(-0.345, -0.347);
  cut.lineTo(-0.303, -0.211);
  cut.absarc(0, 0, 0.37, -2.535, -2.16, true);
  cut.lineTo(-0.206, -0.307);
  cut.closePath();
  outline.holes.push(cut);
  badge(mark, white, outline, 0.009);
  const phone = new T.Shape();
  phone.moveTo(-0.13, 0.203);
  phone.bezierCurveTo(-0.177, 0.208, -0.232, 0.139, -0.188, 0.054);
  phone.bezierCurveTo(-0.124, -0.085, 0.049, -0.219, 0.145, -0.176);
  phone.quadraticCurveTo(0.21, -0.154, 0.204, -0.095);
  phone.lineTo(0.098, -0.043);
  phone.lineTo(0.046, -0.099);
  phone.quadraticCurveTo(-0.055, -0.049, -0.105, 0.055);
  phone.lineTo(-0.074, 0.097);
  phone.closePath();
  badge(mark, white, phone, 0.014);
  return tile;
}

function makeTypingBubble(parent: T.Object3D) {
  const bubble = group(parent);
  const white = ceramic("#ffffff", 0.23);
  mesh(bubble, shell(1.42, 1.04, 0.65, 2.95), white);
  const tail = new T.Shape();
  tail.moveTo(-0.445, -0.25);
  tail.quadraticCurveTo(-0.384, -0.461, -0.484, -0.571);
  tail.quadraticCurveTo(-0.24, -0.551, -0.108, -0.392);
  tail.closePath();
  badge(bubble, white, tail, 0.05);
  const teal = ceramic("#08c590");
  const dots = [-0.302, 0, 0.302].map(x =>
    mesh(bubble, new T.SphereGeometry(0.105, 28, 16), teal, x, 0, 0.31));
  return { bubble, dots };
}

export function createScene(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  const resolution = Math.min(40, Math.ceil(canvas.clientWidth * 2 / 32));
  renderer.setSize(32 * resolution, 27 * resolution, false);
  const scene = new T.Scene();
  const env = studioMap();
  scene.environment = env;
  scene.environmentIntensity = 0.89;
  const camera = new T.OrthographicCamera(-4, 4, 3.375, -3.375, 1, 40);
  camera.position.set(0, 1.48, 15);
  camera.lookAt(0, 0, 0);

  scene.add(new T.HemisphereLight(0xdff5ff, 0xb1e2f2, 1.24));
  const sun = new T.DirectionalLight(0xfff9f1, 1.87);
  sun.position.set(-4, 6, 4);
  const rim = new T.DirectionalLight(0xcffff9, 2.46);
  rim.position.set(4, 2, -3);
  scene.add(sun, rim);

  const { robot, head, eyes, hand, arm } = makeRobot(scene);
  const tile = makeWhatsApp(scene);
  const twinkle = new T.Shape();
  twinkle.moveTo(0, 0.3);
  twinkle.quadraticCurveTo(0.048, 0.059, 0.252, 0);
  twinkle.quadraticCurveTo(0.044, -0.054, 0, -0.3);
  twinkle.quadraticCurveTo(-0.044, -0.054, -0.252, 0);
  twinkle.quadraticCurveTo(-0.044, 0.054, 0, 0.3);
  const star = badge(scene, ceramic("#ffbe31", 0.32, 0.075), twinkle, 0.057);
  const pearl = mesh(scene, new T.SphereGeometry(0.196, 36, 28), ceramic("#30dcb4", 0.26));
  const { bubble, dots } = makeTypingBubble(scene);

  function draw(t: number, x = 0, y = 0) {
    robot.position.set(0.04, -0.07 + 0.106 * sin(t * 1.68), 0);
    robot.rotation.set(0.01, -0.28 + x * 0.13, 0.095 + 0.047 * sin(t * 1.3));
    head.rotation.set(-0.055 + y * 0.17 + 0.04 * sin(t * 1.5),
      -0.045 + x * 0.22 + 0.054 * sin(t * 0.99), 0.037 * cos(t * 1.54));
    const blink = Math.max(0, sin(t * 1.83 - 1)) ** 150;
    for (const eye of eyes) eye.scale.y = 1 - 0.89 * blink;
    hand.rotation.z = -1.36 + 0.21 * sin(t * 2.47);
    arm.rotation.z = -0.55 - 0.15 * sin(t * 1.7 + 0.5);
    tile.position.set(-2.74 + x * 0.12, 1.59 + sin(t * 1.36) * 0.154, 0.44);
    tile.rotation.set(-0.16 + y * 0.26, 0.39 + sin(t * 1.23) * 0.17, 0.238);
    bubble.position.set(2.94 - x * 0.115, -0.017 + 0.16 * sin(t * 1.42 + 1), 1);
    bubble.rotation.set(-0.01 - y * 0.24, -0.298 + 0.13 * cos(t * 1.5), -0.18);
    dots.forEach((dot, i) => { dot.position.y = 0.058 * Math.max(0, sin(4.2 * t - i)); });
    star.position.set(2.556, 1.9 + 0.094 * sin(t * 1.71), 0);
    star.rotation.set(0.1, -0.24 + 0.37 * sin(t), -0.22);
    pearl.position.set(-2.49 + 0.073 * cos(t), -1.29 + sin(t * 1.7) * 0.1, 0);
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse((obj) => {
      if (obj instanceof T.Sprite) {
        obj.material.map?.dispose();
        obj.material.dispose();
      }
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
    });
    env.dispose();
    renderer.dispose();
  }
  return { draw, dispose };
}
