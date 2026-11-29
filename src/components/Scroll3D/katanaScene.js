// The WebGL half of the scroll-driven 3D section. This module and three.js are
// only downloaded once a capable visitor scrolls near the section, so neither
// adds to the home page's first load.
import {
  ACESFilmicToneMapping,
  Box3,
  Group,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import modelUrl from '../../assets/3d/ivory-katana-web.glb?url';
import { poseAt } from './scroll3d.js';

// Katana length in scene units, and the width the camera must always show: the
// largest pose (poseAt scales up to 1.08) plus 18% for perspective and margin.
const FIT = 2.3;
const FRAME_WIDTH = FIT * 1.08 * 1.18;

export async function mountKatana(canvas, { progress = 0, onLost } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  pmrem.dispose();

  const camera = new PerspectiveCamera(26, 1, 0.1, 50);
  camera.position.set(0, 0, 4.6);

  // By default GLTFLoader decodes embedded textures with fetch() on blob: URLs,
  // which the site's Content-Security-Policy (connect-src) blocks. Decoding
  // them as images instead is allowed (img-src blob:) and needs no CSP change.
  const loader = new GLTFLoader().register((parser) => {
    parser.textureLoader = new TextureLoader(parser.options.manager);
    return { name: 'portfolio_image_textures' };
  });
  const gltf = await loader.loadAsync(modelUrl);
  const model = gltf.scene;
  // Centre the model so it turns about its middle, and size it to the frame.
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  model.position.sub(box.getCenter(new Vector3()));
  const pivot = new Group();
  pivot.add(model);
  pivot.scale.setScalar(FIT / Math.max(size.x, size.y, size.z));
  scene.add(pivot);

  let target = progress;
  let shown = progress;
  let frame = 0;
  let width = 0;
  let height = 0;
  let disposed = false;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === width && rect.height === height) return;
    width = rect.width;
    height = rect.height;
    const ratio = Math.min(window.devicePixelRatio || 1, width < 700 ? 1.5 : 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    // Back off until the whole katana fits the stage's width, whatever its shape.
    const halfAngle = (camera.fov * Math.PI) / 360;
    camera.position.z = Math.max(4.6, FRAME_WIDTH / (2 * Math.tan(halfAngle) * camera.aspect));
    camera.updateProjectionMatrix();
  };

  const draw = () => {
    frame = 0;
    if (disposed) return;
    // Ease toward the scroll position so wheel steps read as one smooth move.
    shown += (target - shown) * 0.18;
    if (Math.abs(target - shown) < 0.0005) shown = target;
    const pose = poseAt(shown);
    pivot.rotation.set(pose.rotX, pose.rotY, pose.rotZ);
    pivot.scale.setScalar((FIT / Math.max(size.x, size.y, size.z)) * pose.scale);
    renderer.render(scene, camera);
    if (shown !== target) frame = requestAnimationFrame(draw);
  };

  const schedule = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(draw);
  };

  const lost = (event) => {
    event.preventDefault();
    onLost?.();
  };
  canvas.addEventListener('webglcontextlost', lost);

  resize();
  draw();

  return {
    setProgress(progress) {
      target = progress;
      schedule();
    },
    resize() {
      resize();
      schedule();
    },
    dispose() {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', lost);
      model.traverse((node) => {
        if (!node.isMesh) return;
        node.geometry.dispose();
        for (const material of [].concat(node.material)) {
          for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
          material.dispose();
        }
      });
      environment.dispose();
      renderer.dispose();
    },
  };
}
