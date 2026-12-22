// The WebGL half of the armour display on the last featured row: the Ivory
// Dragon helmet and the Ivory Scale Cuirass, standing free and lit like a
// museum piece. This module, three.js and the two models are downloaded only
// as the row gets near, and only for visitors who get the live scene.
//
// One scene unit is the display's full height, the origin is its centre and
// z is toward the reader (see featured3d.js).
import {
  Box3,
  CanvasTexture,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { decodeImages, warmUp } from './warm.js';
import { CAMERA_DISTANCE, FORWARD, KATANA, PIECES, SHEATH } from './armour.js';

const NAMES = ['helmet', 'cuirass'];

// The lighting, per page theme. Most of the light is the room: a neutral
// studio that shows the ivory, the paint in the recesses and the indigo cords
// as they are. On top of it a soft warm key from the upper left gives the
// face and the plates their shape, and a pale cool light from behind lifts
// the horns and the shoulders off the page. On the light page the room is
// turned down and the key up, so the ivory keeps its shading against a pale
// background.
//   room   how bright the studio is
//   key    the warm light from the upper left, with the soft shadow
//   edge   the cool light from behind
//   pool   how dark the contact shadow under the display is
const LOOK = {
  dark: { room: 0.42, key: 2.9, edge: 3.2, exposure: 1.1, pool: 0.55 },
  light: { room: 0.42, key: 2.1, edge: 0.4, exposure: 0.94, pool: 0.34 },
};

// The two models were painted separately: on its own the helmet is a greyer
// ivory and the chest piece a yellower one. A slight tint on each brings them
// to the same pale, warm ivory, so they read as one suit. Each is a multiplier
// on the model's own base colour, red, green, blue.
const TINT = {
  helmet: [1.02, 0.99, 0.93],
  cuirass: [0.97, 0.975, 1.07],
};

// Edges are drawn at up to twice the screen's own resolution, never more, and
// never more than this many pixels in all: a large canvas on a slow GPU gets
// a little less than 2x instead of dropped frames.
const MAX_PIXEL_RATIO = 2;
const MAX_PIXELS = 3.6e6;

// Download both models. No canvas or WebGL is needed yet, so this can finish
// before anything on the page changes.
//   urls  { helmet, cuirass }
export async function loadAssets(urls) {
  // By default GLTFLoader decodes embedded textures with fetch() on blob: URLs,
  // which the site's Content-Security-Policy (connect-src) blocks. Decoding
  // them as images instead is allowed (img-src blob:) and needs no CSP change.
  // The models use no Draco or other compression that needs a decoder.
  const loader = new GLTFLoader().register((parser) => {
    parser.textureLoader = new TextureLoader(parser.options.manager);
    return { name: 'portfolio_image_textures' };
  });
  const [helmet, cuirass, katana] = await Promise.all([...NAMES, 'katana'].map((name) => loader.loadAsync(urls[name])));
  await Promise.all([decodeImages(helmet.scene), decodeImages(cuirass.scene), decodeImages(katana.scene)]);
  return { helmet: helmet.scene, cuirass: cuirass.scene, katana: katana.scene };
}

// A soft round shadow, drawn once: dark in the middle, gone at the edge.
function shadowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
  gradient.addColorStop(0.45, 'rgba(0, 0, 0, 0.45)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  return new CanvasTexture(canvas);
}

export function mountScene(canvas, assets, { onLost } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  // The neutral curve keeps the models' own colours: the ivory stays ivory
  // and the cords stay indigo. (The filmic curve turned them tan and black.)
  renderer.toneMapping = NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  pmrem.dispose();

  // The key is in front of the display, up and to the left, so its shadows
  // are short and soft: under the brow, the crest and the helmet's rim, and
  // from the helmet onto the collar. Its shadow covers the finished display
  // only; while the pieces are still far back they are simply lit.
  const key = new DirectionalLight(0xfff1df, 1);
  key.position.set(-1.5, 1.7, 2.3 + FORWARD);
  key.target.position.set(0, 0, FORWARD);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -0.85;
  key.shadow.camera.right = 0.85;
  key.shadow.camera.top = 0.66;
  key.shadow.camera.bottom = -0.66;
  key.shadow.camera.near = 2.2;
  key.shadow.camera.far = 4.4;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.006;
  key.shadow.radius = 5;
  const edge = new DirectionalLight(0xd5e4ff, 1);
  edge.position.set(1.9, 1.4, -2.1);
  edge.target.position.set(0, 0, FORWARD);
  scene.add(key, key.target, edge, edge.target);

  const camera = new PerspectiveCamera(30, 1, 0.2, 12);
  camera.position.set(0, 0, CAMERA_DISTANCE);

  // Each model in a holder that puts its centre at the origin and scales it to
  // its share of the display. `mover` places and turns it.
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const pieces = {};
  for (const name of NAMES) {
    const model = assets[name];
    model.position.set(0, 0, 0);
    model.rotation.set(0, 0, 0);
    model.scale.setScalar(1);
    model.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model);
    const size = box.getSize(new Vector3());
    const centre = box.getCenter(new Vector3());
    const fit = new Group();
    fit.scale.setScalar(PIECES[name].height / size.y);
    model.position.set(-centre.x, -centre.y, -centre.z);
    fit.add(model);
    model.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
      node.material.color.setRGB(...TINT[name]);
      // Fine painted detail stays clear on surfaces seen at a slant.
      for (const value of Object.values(node.material)) if (value?.isTexture) value.anisotropy = sharp;
    });
    const mover = new Group();
    mover.add(fit);
    scene.add(mover);
    pieces[name] = { model, fit, mover, half: size.multiplyScalar(PIECES[name].height / size.y / 2) };
  }

  // The katana: centred, its length along x scaled to KATANA.length. `mover`
  // places it; its turns are roll (on its length), yaw, then tilt. It fades in
  // by dithering (alphaHash), which needs no sorting and no shader change.
  const blade = assets.katana;
  blade.position.set(0, 0, 0);
  blade.rotation.set(0, 0, 0);
  blade.scale.setScalar(1);
  blade.updateMatrixWorld(true);
  const bladeBox = new Box3().setFromObject(blade);
  const bladeSize = bladeBox.getSize(new Vector3());
  const bladeCentre = bladeBox.getCenter(new Vector3());
  const bladeFit = new Group();
  bladeFit.scale.setScalar(KATANA.length / bladeSize.x);
  blade.position.set(-bladeCentre.x, -bladeCentre.y, -bladeCentre.z);
  bladeFit.add(blade);
  const bladeMaterials = [];
  blade.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    node.material.alphaHash = true;
    bladeMaterials.push(node.material);
    for (const value of Object.values(node.material)) if (value?.isTexture) value.anisotropy = sharp;
  });
  const katanaMover = new Group();
  katanaMover.rotation.order = 'ZYX';
  katanaMover.add(bladeFit);
  // For the sheathed ending the katana is placed in the chest piece's own
  // space: this frame follows the chest piece.
  const katanaFrame = new Group();
  katanaFrame.add(katanaMover);
  scene.add(katanaFrame);
  // The sheath (saya) for that ending: black lacquer, slung across the back.
  const saya = new Mesh(
    new CylinderGeometry(0.019, 0.025, SHEATH.length, 20, 1),
    new MeshStandardMaterial({ color: 0x14100e, roughness: 0.32, metalness: 0.1 })
  );
  saya.castShadow = true;
  saya.visible = false;
  katanaFrame.add(saya);

  // The contact shadow: a soft pool under the chest piece, as if the display
  // stood on the page. It tightens and darkens as the pieces come forward.
  const pool = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: shadowTexture(), color: 0x000000, transparent: true, opacity: 0, depthWrite: false })
  );
  pool.renderOrder = -1;
  scene.add(pool);
  // A small one where the katana's point meets the ground.
  const tipPool = new Mesh(pool.geometry, pool.material.clone());
  tipPool.renderOrder = -1;
  scene.add(tipPool);

  let sized = '';
  let buffered = '';
  let frames = 0;
  let disposed = false;
  const corner = new Vector3();

  const lost = (event) => {
    event.preventDefault();
    onLost?.();
  };
  canvas.addEventListener('webglcontextlost', lost);

  return {
    // Resolves true once the scene can be drawn without a stall.
    warm: () => warmUp(renderer, scene, camera, () => disposed),
    get frames() {
      return frames;
    },
    // The size of the drawing in real pixels: [width, height].
    get drawn() {
      return [canvas.width, canvas.height];
    },
    // Draw one frame.
    //   view   the canvas in CSS pixels: { width, height }, the display's
    //          centre in it { x, y } (y down), and the display's height, size
    //   pose   from armourPose()
    //   light  true on the light page theme
    render({ view, pose, light = false }) {
      const { width, height } = view;
      // Resizing the drawing buffer is costly (it is thrown away and made
      // again), so it happens only when the canvas's size really changes, not
      // when the display only moves inside it.
      const bufferKey = `${width}x${height}:${window.devicePixelRatio}`;
      if (buffered !== bufferKey) {
        buffered = bufferKey;
        // Two drawn pixels a CSS pixel on every screen, 1x ones included, so
        // thin edges (cords, scales, the crest) are smooth there too.
        renderer.setPixelRatio(Math.max(1, Math.min(MAX_PIXEL_RATIO, Math.sqrt(MAX_PIXELS / (width * height)))));
        renderer.setSize(width, height, false);
      }
      const sizeKey = `${bufferKey}:${view.x}:${view.y}:${view.size}`;
      if (sized !== sizeKey) {
        sized = sizeKey;
        // The camera looks straight at the display's centre, wherever that is
        // in the canvas: the canvas is a window cut out of a larger, centred
        // view.
        const fullWidth = 2 * Math.max(view.x, width - view.x);
        const fullHeight = 2 * Math.max(view.y, height - view.y);
        camera.aspect = fullWidth / fullHeight;
        camera.fov = (2 * Math.atan(fullHeight / view.size / 2 / CAMERA_DISTANCE) * 180) / Math.PI;
        camera.setViewOffset(fullWidth, fullHeight, fullWidth / 2 - view.x, fullHeight / 2 - view.y, width, height);
        camera.updateProjectionMatrix();
      }
      for (const name of NAMES) {
        const placed = pose[name];
        pieces[name].mover.position.set(placed.x, placed.y, placed.z);
        pieces[name].mover.rotation.y = placed.yaw;
      }
      const look = light ? LOOK.light : LOOK.dark;
      renderer.toneMappingExposure = look.exposure;
      scene.environmentIntensity = look.room;
      key.intensity = look.key;
      edge.intensity = look.edge;
      const body = pose.cuirass;
      pool.position.set(body.x, body.y - PIECES.cuirass.height / 2 - 0.012, body.z - 0.05);
      pool.scale.set(0.74, 0.085, 1);
      pool.material.opacity = look.pool * pose.assembled;
      const sword = pose.katana;
      if (sword.frame) {
        katanaFrame.position.set(body.x, body.y, body.z);
        katanaFrame.rotation.y = body.yaw;
        // The sheath lies along the katana's resting line, around its blade.
        const ax = Math.cos(sword.tilt);
        const ay = Math.sin(sword.tilt);
        const turn = ax >= 0 ? 1 : -1;
        saya.visible = true;
        saya.position.set(SHEATH.x * turn + ax * SHEATH.offset, SHEATH.y + ay * SHEATH.offset, SHEATH.z);
        saya.rotation.set(0, 0, sword.tilt - Math.PI / 2);
      } else {
        katanaFrame.position.set(0, 0, 0);
        katanaFrame.rotation.y = 0;
        saya.visible = false;
      }
      katanaMover.visible = sword.show > 0;
      katanaMover.position.set(sword.x, sword.y, sword.z);
      katanaMover.rotation.set(sword.roll, sword.yaw, sword.tilt);
      for (const material of bladeMaterials) material.opacity = sword.show;
      tipPool.position.set(sword.x, -0.5 - 0.012, sword.z - 0.02);
      tipPool.scale.set(0.2, 0.045, 1);
      tipPool.material.opacity = sword.frame ? 0 : look.pool * 0.8 * sword.landed;
      renderer.render(scene, camera);
      frames += 1;
    },
    // Where each piece is on the canvas right now, in CSS pixels from the
    // canvas's top left corner: { helmet, cuirass }, each { left, top, right,
    // bottom }. For the clearance checks.
    boxes(view) {
      const result = {};
      for (const name of NAMES) {
        const { mover, half } = pieces[name];
        mover.updateMatrixWorld(true);
        const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
        for (let index = 0; index < 8; index += 1) {
          corner.set(index & 1 ? half.x : -half.x, index & 2 ? half.y : -half.y, index & 4 ? half.z : -half.z);
          corner.applyMatrix4(mover.matrixWorld).project(camera);
          const x = ((corner.x + 1) / 2) * view.width;
          const y = ((1 - corner.y) / 2) * view.height;
          box.left = Math.min(box.left, x);
          box.right = Math.max(box.right, x);
          box.top = Math.min(box.top, y);
          box.bottom = Math.max(box.bottom, y);
        }
        result[name] = box;
      }
      return result;
    },
    dispose() {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', lost);
      // The models belong to the loaded assets, which may be mounted again.
      for (const name of NAMES) pieces[name].fit.remove(pieces[name].model);
      bladeFit.remove(blade);
      tipPool.material.dispose();
      saya.geometry.dispose();
      saya.material.dispose();
      pool.geometry.dispose();
      pool.material.map.dispose();
      pool.material.dispose();
      environment.dispose();
      key.shadow.map?.dispose();
      renderer.dispose();
    },
  };
}

// Free what loadAssets() fetched (the models' buffers and textures).
export function disposeAssets(assets) {
  for (const name of [...NAMES, 'katana']) {
    assets[name].traverse((node) => {
      if (!node.isMesh) return;
      node.geometry.dispose();
      for (const value of Object.values(node.material)) if (value?.isTexture) value.dispose();
      node.material.dispose();
    });
  }
}
