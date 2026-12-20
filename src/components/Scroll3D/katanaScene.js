// The WebGL half of the scroll-driven 3D section. This module and three.js are
// only downloaded once a capable visitor scrolls near the section, so neither
// adds to the home page's first load.
import {
  ACESFilmicToneMapping,
  Box3,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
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
import { CAMERA, fitScale, poseAt } from './scroll3d.js';

// How quickly the model catches up with the scroll position, in milliseconds.
// Short enough to feel attached to the wheel, long enough to hide its steps.
const FOLLOW_MS = 120;
const WIRE_COLOUR = 0x7dd3fc;

export async function mountKatana(canvas, { progress = 0, onLost } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();

  // A warm key from the upper left, and a cool fill from the lower right in
  // the site's accent colour, so the shadow side reads as blue, not black.
  const key = new DirectionalLight(0xfff1dc, 3.4);
  key.position.set(-3, 3.5, 3);
  const fill = new DirectionalLight(0x38bdf8, 1.5);
  fill.position.set(3.5, -2, 1.5);
  scene.add(key, fill);

  // The katana's half length is 1 scene unit; the camera never moves.
  const camera = new PerspectiveCamera(CAMERA.fov, 1, 0.1, 50);
  camera.position.set(0, 0, CAMERA.distance);

  // By default GLTFLoader decodes embedded textures with fetch() on blob: URLs,
  // which the site's Content-Security-Policy (connect-src) blocks. Decoding
  // them as images instead is allowed (img-src blob:) and needs no CSP change.
  const loader = new GLTFLoader().register((parser) => {
    parser.textureLoader = new TextureLoader(parser.options.manager);
    return { name: 'portfolio_image_textures' };
  });
  const gltf = await loader.loadAsync(modelUrl);
  const model = gltf.scene;
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  const centre = box.getCenter(new Vector3());
  const halfLength = Math.max(size.x, size.y, size.z) / 2;

  // The same triangles again as lines, for the "cut down for the web" beat.
  const wire = new MeshBasicMaterial({ color: WIRE_COLOUR, wireframe: true, transparent: true, opacity: 0, depthWrite: false });
  const meshes = [];
  model.traverse((node) => {
    if (node.isMesh) meshes.push(node);
  });
  const overlays = meshes.map((mesh) => {
    // Push the surface back a hair so the lines on top of it don't flicker.
    mesh.material.polygonOffset = true;
    mesh.material.polygonOffsetFactor = 1;
    mesh.material.polygonOffsetUnits = 1;
    const lines = new Mesh(mesh.geometry, wire);
    lines.visible = false;
    mesh.add(lines);
    return lines;
  });

  // pivot turns and sizes the katana; slide moves the point of interest along
  // its length to the pivot, which stays at the centre of the stage.
  const slide = new Group();
  slide.add(model);
  const pivot = new Group();
  pivot.rotation.order = 'ZYX';
  pivot.add(slide);
  scene.add(pivot);

  let target = progress;
  let shown = progress;
  let frame = 0;
  let last = 0;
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
    camera.updateProjectionMatrix();
  };

  const draw = (now) => {
    frame = 0;
    if (disposed) return;
    // Ease toward the scroll position so wheel steps read as one smooth move,
    // in both directions, at any frame rate.
    const elapsed = last && now ? Math.min(100, now - last) : 16;
    last = now || 0;
    shown += (target - shown) * (1 - Math.exp(-elapsed / FOLLOW_MS));
    if (Math.abs(target - shown) < 0.0004) shown = target;

    const pose = poseAt(shown, camera.aspect);
    const scale = (pose.zoom * fitScale(pose, camera.aspect)) / halfLength;
    pivot.rotation.set(pose.roll, pose.yaw, pose.tilt);
    pivot.scale.setScalar(scale);
    slide.position.set(-centre.x - pose.focus * halfLength, -centre.y, -centre.z);
    // Turning the reflections is what makes the light travel along the blade.
    scene.environmentRotation.y = pose.light;
    wire.opacity = pose.wire * 0.38;
    for (const mesh of meshes) mesh.material.color.setScalar(1 - pose.wire * 0.35);
    for (const lines of overlays) lines.visible = pose.wire > 0.01;
    renderer.render(scene, camera);
    if (shown !== target) frame = requestAnimationFrame(draw);
    else last = 0;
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
      const before = `${width}x${height}`;
      resize();
      if (before !== `${width}x${height}`) schedule();
    },
    dispose() {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', lost);
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        for (const value of Object.values(mesh.material)) if (value?.isTexture) value.dispose();
        mesh.material.dispose();
      }
      wire.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
