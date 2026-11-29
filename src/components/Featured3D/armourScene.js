// The WebGL half of the armour display on the last featured row: the Ivory
// Dragon helmet and the Ivory Scale Cuirass, standing free and lit like a
// museum piece. This module, three.js and the two models are downloaded only
// as the row gets near, and only for visitors who get the live scene.
//
// One scene unit is the display's full height, the origin is its centre and
// z is toward the reader (see featured3d.js).
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  Box3,
  CanvasTexture,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CAMERA_DISTANCE, PIECES } from './featured3d.js';

const NAMES = ['helmet', 'cuirass'];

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
  const [helmet, cuirass] = await Promise.all(NAMES.map((name) => loader.loadAsync(urls[name])));
  return { helmet: helmet.scene, cuirass: cuirass.scene };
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
  // The filmic curve gives deep shadows and takes the yellow out of the
  // ivory's highlights.
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  // Kept very low: any more and it fills every shadow and the piece goes flat.
  scene.environmentIntensity = 0.03;
  pmrem.dispose();

  // A warm key from high on the left, well to the side: it models the face,
  // rakes across the plates and drops the helmet's shadow onto the chest. Two
  // cool lights from behind pick out the horns, the crest and the shoulders.
  // A very low fill keeps the face readable on the shadow side, and the forge
  // glows from below as the pieces meet.
  const key = new DirectionalLight(0xffe9cf, 4.4);
  key.position.set(-2.3, 1.5, 1.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -0.75;
  key.shadow.camera.right = 0.75;
  key.shadow.camera.top = 0.75;
  key.shadow.camera.bottom = -0.75;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 6;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.004;
  key.shadow.radius = 5;
  const rim = new DirectionalLight(0x6fd0ff, 7);
  rim.position.set(1.8, 1.2, -2.6);
  const rimLeft = new DirectionalLight(0x4f7dff, 4);
  rimLeft.position.set(-2.0, 0.8, -2.4);
  const fill = new DirectionalLight(0xa9c4f2, 0.1);
  fill.position.set(1.6, -0.2, 2.4);
  const ambient = new AmbientLight(0x8fa3c8, 0.02);
  const forge = new PointLight(0xff8a3c, 0, 3, 1.6);
  forge.position.set(-0.9, -0.75, 0.35);
  scene.add(key, key.target, rim, rim.target, rimLeft, rimLeft.target, fill, fill.target, ambient, forge);

  const camera = new PerspectiveCamera(30, 1, 0.2, 12);
  camera.position.set(0, 0, CAMERA_DISTANCE);

  // Each model in a holder that puts its centre at the origin and scales it to
  // its share of the display. `spin` turns it; `mover` places it.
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
      // Ivory, lacquer and cord are not metals: lit as metal they only mirror
      // the room and the lights do nothing.
      node.material.metalness = 0;
    });
    const mover = new Group();
    mover.add(fit);
    scene.add(mover);
    pieces[name] = { model, fit, mover, half: size.multiplyScalar(PIECES[name].height / size.y / 2) };
  }

  // The contact shadow: a soft pool under the chest piece, as if the display
  // stood on the page. It tightens and darkens as the pieces come forward.
  const pool = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: shadowTexture(), color: 0x000000, transparent: true, opacity: 0, depthWrite: false })
  );
  pool.renderOrder = -1;
  // A faint cool light on the wall behind, so the silhouette separates from a
  // dark page. Off on a light page.
  const glow = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: pool.material.map, color: 0x1d5fae, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending })
  );
  glow.renderOrder = -2;
  glow.position.set(0, 0.12, -0.5);
  glow.scale.set(0.95, 1.35, 1);
  scene.add(pool, glow);

  let sized = '';
  let frames = 0;
  const corner = new Vector3();

  const lost = (event) => {
    event.preventDefault();
    onLost?.();
  };
  canvas.addEventListener('webglcontextlost', lost);

  return {
    get frames() {
      return frames;
    },
    // Draw one frame.
    //   view  the canvas in CSS pixels: { width, height }, the display's
    //         centre in it { x, y } (y down), and the display's height, size
    //   pose  from armourPose()
    //   shadow  0 to 1: how dark the pool under the display is
    //   backlight  0 on a light page, 1 on a dark one: the glow behind it
    render({ view, pose, shadow = 0.5, backlight = 0 }) {
      const { width, height } = view;
      const key2 = `${width}x${height}:${view.x}:${view.y}:${view.size}`;
      if (sized !== key2) {
        sized = key2;
        // Crisp edges on dense screens, without drawing more than 2x.
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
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
      forge.intensity = 0.4 * pose.forge;
      const body = pose.cuirass;
      pool.position.set(body.x, body.y - PIECES.cuirass.height / 2 - 0.012, body.z - 0.05);
      pool.scale.set(0.74, 0.085, 1);
      pool.material.opacity = shadow * pose.assembled;
      glow.material.opacity = backlight * pose.assembled;
      // On a dark page the shadow side can fall away into the dark. On a
      // light page it would be a black hole, so it gets more fill.
      fill.intensity = 0.1 + 0.3 * (1 - backlight);
      scene.environmentIntensity = 0.03 + 0.04 * (1 - backlight);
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
      canvas.removeEventListener('webglcontextlost', lost);
      // The models belong to the loaded assets, which may be mounted again.
      for (const name of NAMES) pieces[name].fit.remove(pieces[name].model);
      glow.geometry.dispose();
      glow.material.dispose();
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
  for (const name of NAMES) {
    assets[name].traverse((node) => {
      if (!node.isMesh) return;
      node.geometry.dispose();
      for (const value of Object.values(node.material)) if (value?.isTexture) value.dispose();
      node.material.dispose();
    });
  }
}
