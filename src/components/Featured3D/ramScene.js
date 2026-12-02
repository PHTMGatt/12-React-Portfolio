// The WebGL half of the RAM above The Daily Bytes row. The cover is the real
// Witcher RAM heat spreader (base model by Bryen, final production model by
// Andre through CadCrowd). The memory stick under it is an illustration drawn
// here. Downloaded only as the row gets near, and only for the live version.
// Poses, sizes and units come from ram.js.
import {
  BoxGeometry,
  BufferAttribute,
  CanvasTexture,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  Shape,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { warmUp } from './warm.js';
import { CAMERA_DISTANCE, CHIP, CHIPS, CHIP_Y, COVER_Y, SIGNS, STICK, STICK_TOP, STICK_Y } from './ram.js';

// room: the neutral studio. key: warm, upper left, casts the shadows.
// edge: cool, from behind, lifts the metal off the page.
const LOOKS = {
  dark: { room: 0.75, key: 3.4, edge: 5, exposure: 1.15 },
  light: { room: 0.7, key: 2.6, edge: 1.2, exposure: 1 },
};

const MAX_PIXEL_RATIO = 2;
const MAX_PIXELS = 2.6e6;

export async function loadRam(url) {
  const { scene } = await new GLTFLoader().loadAsync(url);
  return scene;
}

// Fine copper lines and vias, drawn once, so the board is not a blank slab.
function boardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 484;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#16263a';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.strokeStyle = '#26425f';
  pen.lineWidth = 2;
  for (let i = 0; i < 150; i += 1) {
    const x = 50 + i * 13;
    // Each line leaves its contact, jogs at 45 degrees, and goes up to a chip.
    const jog = ((i * 37) % 5) * 9 - 18;
    const bend = 330 + ((i * 53) % 60);
    const top = 120 + ((i * 29) % 70);
    pen.beginPath();
    pen.moveTo(x, 430);
    pen.lineTo(x, bend);
    pen.lineTo(x + jog, bend - Math.abs(jog));
    pen.lineTo(x + jog, top);
    pen.stroke();
    if (i % 3 === 0) {
      pen.fillStyle = '#4b6c8c';
      pen.beginPath();
      pen.arc(x + jog, top, 3.5, 0, Math.PI * 2);
      pen.fill();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

// The board's outline: square top, and the DDR5 notch just off the middle.
function boardGeometry() {
  const { width, height, thick } = STICK;
  const notch = { x: 0.035, half: 0.012, up: 0.035 };
  const shape = new Shape();
  shape.moveTo(-width / 2, -height / 2);
  shape.lineTo(notch.x - notch.half, -height / 2);
  shape.lineTo(notch.x - notch.half, -height / 2 + notch.up);
  shape.lineTo(notch.x + notch.half, -height / 2 + notch.up);
  shape.lineTo(notch.x + notch.half, -height / 2);
  shape.lineTo(width / 2, -height / 2);
  shape.lineTo(width / 2, height / 2);
  shape.lineTo(-width / 2, height / 2);
  const geometry = new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
  geometry.translate(0, 0, -thick / 2);
  // Spread the drawing over the whole board.
  const { position, uv } = geometry.attributes;
  const spread = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i += 1) {
    spread[i * 2] = position.getX(i) / width + 0.5;
    spread[i * 2 + 1] = position.getY(i) / height + 0.5;
  }
  geometry.setAttribute('uv', new BufferAttribute(spread, 2));
  return { geometry, notch };
}

export function mountRam(canvas, model, { onLost } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environment = environment;
  pmrem.dispose();

  const camera = new PerspectiveCamera(30, 1, 0.5, 6);
  camera.position.set(0, 0, CAMERA_DISTANCE);

  const module = new Group();
  module.rotation.order = 'ZYX';
  scene.add(module);

  const add = (mesh, parent) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // The cover. Its recess shading is stored per vertex (COLOR_0).
  const cover = new Group();
  cover.rotation.order = 'ZYX';
  module.add(cover);
  cover.add(model);
  const steel = new MeshStandardMaterial({ color: 0x8b929c, metalness: 0.92, roughness: 0.36, vertexColors: true });
  model.traverse((node) => {
    if (!node.isMesh) return;
    node.material = steel;
    node.castShadow = true;
    node.receiveShadow = true;
  });
  // The light behind the signs: small flat panels inside the cover's walls,
  // seen only through the cut-outs.
  const panel = new PlaneGeometry(0.052, 0.052);
  const lights = SIGNS.map((x) => {
    const material = new MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    for (const side of [1, -1]) {
      const light = new Mesh(panel, material);
      light.position.set(x, 0.11, side * 0.064);
      if (side < 0) light.rotation.y = Math.PI;
      cover.add(light);
    }
    return material;
  });

  // The memory stick: board, contacts, chips and the small parts by them.
  const stick = new Group();
  module.add(stick);
  const { geometry: boardShape, notch } = boardGeometry();
  const board = add(
    new Mesh(boardShape, new MeshStandardMaterial({ map: boardTexture(), metalness: 0.15, roughness: 0.5 })),
    stick
  );
  board.position.y = STICK_Y;
  board.material.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const place = new Matrix4();
  const instances = (geometry, material, spots) => {
    const mesh = add(new InstancedMesh(geometry, material, spots.length), stick);
    spots.forEach((spot, i) => mesh.setMatrixAt(i, place.makeTranslation(...spot)));
    return mesh;
  };
  const face = STICK.thick / 2;
  const contacts = [];
  for (let x = -STICK.width / 2 + 0.02; x < STICK.width / 2 - 0.015; x += 0.0085) {
    if (Math.abs(x - notch.x) < notch.half + 0.006) continue;
    for (const side of [1, -1]) contacts.push([x, STICK_TOP - STICK.height + 0.016, side * face]);
  }
  const gold = new MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.28 });
  instances(new BoxGeometry(0.0058, 0.026, 0.001), gold, contacts);
  const bits = [];
  for (const x of CHIPS) {
    for (const dx of [-0.03, -0.01, 0.01, 0.03]) {
      for (const side of [1, -1]) bits.push([x + dx, CHIP_Y - 0.068, side * (face + 0.002)]);
    }
  }
  instances(
    new BoxGeometry(0.008, 0.005, 0.004),
    new MeshStandardMaterial({ color: 0xa08a6c, metalness: 0.1, roughness: 0.6 }),
    bits
  );
  const black = new MeshStandardMaterial({ color: 0x1b1e24, metalness: 0.1, roughness: 0.42 });
  const power = add(new Mesh(new RoundedBoxGeometry(0.062, 0.062, 0.009, 2, 0.002), black), stick);
  power.position.set(0, CHIP_Y, face + 0.0045);
  const chipShape = new RoundedBoxGeometry(CHIP.width, CHIP.height, CHIP.depth, 2, 0.0025);
  const chips = CHIPS.map((x) =>
    [1, -1].map((side) => {
      const chip = add(new Mesh(chipShape, black), stick);
      chip.position.set(x, CHIP_Y, 0);
      chip.userData.side = side;
      return chip;
    })
  );

  const key = new DirectionalLight(0xfff1df, 1);
  key.position.set(-1.1, 1.7, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -0.95, right: 0.95, top: 0.95, bottom: -0.95, near: 0.8, far: 5 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.004;
  key.shadow.radius = 4;
  const edge = new DirectionalLight(0xbfe3ff, 1);
  edge.position.set(1.4, 1.2, -1.8);
  scene.add(key, key.target, edge, edge.target);

  const lost = (event) => {
    event.preventDefault();
    onLost?.();
  };
  canvas.addEventListener('webglcontextlost', lost);

  let sized = '';
  let disposed = false;
  return {
    // Resolves true once the scene can be drawn without a stall.
    warm: () => warmUp(renderer, scene, camera, () => disposed),
    // Draw one frame. `layout` comes from ramLayout() and `pose` from
    // ramPose(); `look` turns the module toward the cursor (radians).
    render({ width, height, layout, pose, look, light = false, quality = 1 }) {
      const size = `${width}x${height}@${quality}`;
      if (sized !== size) {
        sized = size;
        const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio * 1.5, Math.sqrt(MAX_PIXELS / (width * height)));
        renderer.setPixelRatio(Math.max(1, ratio * quality));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.fov = (Math.atan(height / 2 / layout.focal) * 360) / Math.PI;
        // Puts the module's centre at layout.x, layout.y.
        camera.setViewOffset(width, height, width / 2 - layout.x, height / 2 - layout.y, width, height);
      }
      module.position.set(0, pose.module.y, pose.module.z);
      // The lights travel with it, so the shading stays the same on the way.
      key.position.set(-1.1, 1.7 + pose.module.y, 2.2 + pose.module.z);
      key.target.position.set(0, pose.module.y, pose.module.z);
      edge.position.set(1.4, 1.2 + pose.module.y, -1.8 + pose.module.z);
      edge.target.position.copy(key.target.position);
      module.rotation.set(pose.module.pitch + look.pitch, pose.module.yaw + look.yaw, pose.module.roll);
      cover.position.set(0, COVER_Y + pose.cover.y, pose.cover.z);
      cover.rotation.set(pose.cover.pitch, pose.cover.yaw, pose.cover.roll);
      chips.forEach((pair, i) => {
        for (const chip of pair) chip.position.z = chip.userData.side * (face + CHIP.depth / 2 + pose.chips[i]);
      });
      pose.signs.forEach((amount, i) => lights[i].color.setHex(0x38bdf8).multiplyScalar(0.015 + 0.985 * amount));

      const look3d = LOOKS[light ? 'light' : 'dark'];
      scene.environmentIntensity = look3d.room;
      renderer.toneMappingExposure = look3d.exposure;
      key.intensity = look3d.key;
      edge.intensity = look3d.edge;
      renderer.render(scene, camera);
    },
    dispose() {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', lost);
      scene.traverse((node) => {
        if (!node.isMesh) return;
        node.geometry.dispose();
        node.material.map?.dispose();
        node.material.dispose();
        if (node.isInstancedMesh) node.dispose();
      });
      key.shadow.map?.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
