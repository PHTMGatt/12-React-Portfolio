// The WebGL half of the opening: the Ivory Dragon helmet, lit like the armour
// display at the end of the page, with its own soft shadow falling on the page
// behind it. Downloaded only for visitors who get the live version.
import {
  Box3,
  DirectionalLight,
  Group,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { decodeImages, warmUp } from '../Featured3D/warm.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// room: the neutral studio. key: warm, upper left, casts the shadow.
// edge: cool, from behind. wall: how dark the shadow on the page is.
const LOOK = {
  dark: { room: 0.42, key: 3.1, edge: 3.6, exposure: 1.1, wall: 0.42 },
  light: { room: 0.42, key: 2.1, edge: 0.6, exposure: 0.98, wall: 0.16 },
};
// Close to the armour display's ivory (armourScene.js), a touch paler against
// the blue.
const TINT = [1.03, 1.01, 0.97];

const DISTANCE = 6;
const FOV = 24;
const VIEW_HEIGHT = 2 * DISTANCE * Math.tan((FOV * Math.PI) / 360);
const MAX_PIXEL_RATIO = 2;
const MAX_PIXELS = 2.6e6;

export async function loadHelmet(url) {
  // Decode textures as images, not with fetch() on blob: URLs, which the
  // site's Content-Security-Policy blocks (see armourScene.js).
  const loader = new GLTFLoader().register((parser) => {
    parser.textureLoader = new TextureLoader(parser.options.manager);
    return { name: 'portfolio_image_textures' };
  });
  const { scene } = await loader.loadAsync(url);
  await decodeImages(scene);
  return scene;
}

export function mountOpening(canvas, model, { onLost } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  pmrem.dispose();

  const camera = new PerspectiveCamera(FOV, 1, 1, 14);
  camera.position.set(0, 0, DISTANCE);

  // The helmet, one unit tall and centred. `mover` places and turns it.
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  model.position.sub(box.getCenter(new Vector3()));
  const fit = new Group();
  fit.scale.setScalar(1 / size.y);
  fit.add(model);
  const mover = new Group();
  mover.rotation.order = 'YXZ';
  mover.add(fit);
  scene.add(mover);
  model.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    node.material.color.setRGB(...TINT);
    for (const value of Object.values(node.material)) if (value?.isTexture) value.anisotropy = sharp;
  });

  // The page itself, as a surface that only shows the helmet's shadow.
  const wall = new Mesh(new PlaneGeometry(16, 10), new ShadowMaterial({ opacity: 0 }));
  wall.position.z = -0.95;
  wall.receiveShadow = true;
  scene.add(wall);

  const key = new DirectionalLight(0xfff5e9, 1);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.35, right: 1.35, top: 1.35, bottom: -1.35, near: 0.5, far: 9 });
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.008;
  key.shadow.radius = 5;
  const edge = new DirectionalLight(0xbfe3ff, 1);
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
    // Draw one frame. `view` is the canvas in CSS pixels, `pose` comes from
    // openingPose(), and `look` turns the helmet toward the cursor (radians).
    // `quality` (up to 1) draws fewer pixels on a GPU that cannot keep up.
    render({ view: { width, height }, pose, look, light = false, quality = 1 }) {
      if (sized !== `${width}x${height}@${quality}`) {
        sized = `${width}x${height}@${quality}`;
        const ratio = Math.min(MAX_PIXEL_RATIO, Math.sqrt(MAX_PIXELS / (width * height)));
        renderer.setPixelRatio(Math.max(1, ratio * quality));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      const unit = VIEW_HEIGHT / height;
      const x = (pose.x - width / 2) * unit;
      const y = (height / 2 - pose.y) * unit;
      mover.position.set(x, y, 0);
      mover.scale.setScalar(pose.size * unit);
      // Off-centre objects are seen from the side. Turn the helmet by the same
      // angle, so a yaw of 0 faces the reader wherever it is on the screen.
      const aside = Math.atan2(x, DISTANCE);
      mover.rotation.set(pose.pitch + look.pitch, pose.yaw + look.yaw - aside, pose.roll);

      const values = LOOK[light ? 'light' : 'dark'];
      scene.environmentIntensity = values.room;
      renderer.toneMappingExposure = values.exposure;
      key.intensity = values.key;
      edge.intensity = values.edge;
      wall.material.opacity = values.wall * pose.shadow;
      wall.visible = pose.shadow > 0;
      // The lights travel with it, so the shading stays the same on the way.
      key.position.set(x - 1.5, y + 1.9, 2.6);
      key.target.position.set(x, y, 0);
      edge.position.set(x + 1.9, y + 1.4, -2.1);
      edge.target.position.set(x, y, 0);
      renderer.render(scene, camera);
    },
    dispose() {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', lost);
      scene.traverse((node) => {
        if (!node.isMesh) return;
        node.geometry.dispose();
        for (const value of Object.values(node.material)) if (value?.isTexture) value.dispose();
        node.material.dispose();
      });
      key.shadow.map?.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
