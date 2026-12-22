// The WebGL half of the katana behind the featured rows. Downloaded only for
// visitors who get the live scene, as the rows get near.
import {
  Box3,
  DirectionalLight,
  Group,
  NeutralToneMapping,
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
import { CAMERA, LENGTH } from './backdrop.js';

export async function mountBackdrop(canvas, { onLost } = {}) {
  // GLTFLoader's default texture decoding uses fetch() on blob: URLs, which
  // the site's CSP blocks; decoding them as images is allowed.
  const loader = new GLTFLoader().register((parser) => {
    parser.textureLoader = new TextureLoader(parser.options.manager);
    return { name: 'portfolio_image_textures' };
  });
  const gltf = await loader.loadAsync(modelUrl);
  const model = gltf.scene;

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  const key = new DirectionalLight(0xfff1dc, 2.4);
  key.position.set(-3, 3.5, 3);
  const fill = new DirectionalLight(0x38bdf8, 1.2);
  fill.position.set(3.5, -2, 1.5);
  scene.add(key, fill);

  const camera = new PerspectiveCamera(CAMERA.fov, 1, 0.1, 50);
  camera.position.set(0, 0, CAMERA.distance);

  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  const centre = box.getCenter(new Vector3());
  model.position.set(-centre.x, -centre.y, -centre.z);
  const fit = new Group();
  fit.scale.setScalar(LENGTH / size.x);
  fit.add(model);
  const mover = new Group();
  mover.rotation.order = 'ZYX';
  mover.add(fit);
  scene.add(mover);

  let width = 0;
  let height = 0;
  const lost = (event) => {
    event.preventDefault();
    onLost?.();
  };
  canvas.addEventListener('webglcontextlost', lost);

  return {
    get aspect() {
      return camera.aspect;
    },
    render(pose) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width !== width || rect.height !== height) {
        width = rect.width;
        height = rect.height;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 700 ? 1.5 : 2));
        renderer.setSize(width, height, false);
        camera.aspect = width / Math.max(1, height);
        camera.updateProjectionMatrix();
      }
      mover.position.set(pose.x, pose.y, pose.z);
      mover.rotation.set(pose.roll, pose.yaw, pose.tilt);
      renderer.render(scene, camera);
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost);
      model.traverse((node) => {
        if (!node.isMesh) return;
        node.geometry.dispose();
        for (const value of Object.values(node.material)) if (value?.isTexture) value.dispose();
        node.material.dispose();
      });
      environment.dispose();
      renderer.dispose();
    },
  };
}
