// The WebGL half of the 3D featured-work stage: the Ivory Katana standing as
// the axis, and one solid panel per project turning around it. This module,
// three.js and the model are downloaded only as the section gets near, and
// only for visitors who get the live scene.
import {
  ACESFilmicToneMapping,
  Box3,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PointLight,
  PMREMGenerator,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import modelUrl from '../../assets/3d/ivory-katana-web.glb?url';
import { CAMERA_DISTANCE, CARD, layoutFor, sceneAt } from './featured3d.js';

// How quickly the scene catches up with the scroll position, in milliseconds.
const FOLLOW_MS = 130;
const STEEL = 0x39424f;
// The fill light leans toward each project's own colour while it is held:
// Zombies Hub blue, Fairway green, Daily Bytes red, and the forge's amber.
const TINTS = [0x4f8cff, 0x3fbf7f, 0xe0584f, 0xff9a3c].map((hex) => new Color(0x38bdf8).lerp(new Color(hex), 0.55));

// Download the model and the project images. No canvas or WebGL is needed
// yet, so this can finish before the stage replaces the flat cards.
export async function loadAssets(images) {
  // By default GLTFLoader decodes embedded textures with fetch() on blob: URLs,
  // which the site's Content-Security-Policy (connect-src) blocks. Decoding
  // them as images instead is allowed (img-src blob:) and needs no CSP change.
  const loader = new GLTFLoader().register((parser) => {
    parser.textureLoader = new TextureLoader(parser.options.manager);
    return { name: 'portfolio_image_textures' };
  });
  const textures = new TextureLoader();
  const [gltf, ...maps] = await Promise.all([loader.loadAsync(modelUrl), ...images.map((src) => textures.loadAsync(src))]);
  return { gltf, maps };
}

const roundedRect = (width, height, radius) => {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
};

// A panel 1 unit wide: a steel slab with a bevelled edge, and the project
// image set into its face behind a thin steel border.
function buildCard(map, steel) {
  const width = 1;
  const height = 1 / CARD.aspect;
  const depth = CARD.thickness;
  const bevel = 0.007;
  const slab = new ExtrudeGeometry(roundedRect(width - bevel * 2, height - bevel * 2, 0.028), {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  slab.translate(0, 0, -depth + bevel);
  const body = new Mesh(slab, steel);

  const border = 0.014;
  const faceWidth = width - border * 2;
  const faceHeight = height - border * 2;
  const face = new ShapeGeometry(roundedRect(faceWidth, faceHeight, 0.018), 10);
  // Map the whole image onto the face: same 16:9 shape, so nothing is
  // stretched or cropped.
  const position = face.attributes.position;
  const uv = face.attributes.uv;
  for (let index = 0; index < position.count; index += 1) {
    uv.setXY(index, position.getX(index) / faceWidth + 0.5, position.getY(index) / faceHeight + 0.5);
  }
  face.translate(0, 0, 0.0012);
  const print = new MeshStandardMaterial({
    map,
    roughness: 0.5,
    metalness: 0,
    envMapIntensity: 0.25,
    // Part of the image glows on its own, so it stays readable in shadow.
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: 0.42,
  });
  const picture = new Mesh(face, print);

  const card = new Group();
  card.add(body, picture);
  for (const mesh of [body, picture]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  return { card, print, geometries: [slab, face] };
}

export function mountScene(canvas, assets, { progress = 0, enter = 1, onLost, onFrame } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  // A warm key from the upper right and in front, so the katana's shadow
  // falls down and to the left across the cards. A cool fill and a rim light
  // from behind, both in the site's cyan, keep the shadow side blue, not
  // black, and draw the blade's edge against the dark page.
  const key = new DirectionalLight(0xfff1dc, 3.6);
  key.position.set(2.4, 3.4, 5.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 16;
  key.shadow.camera.left = -4.2;
  key.shadow.camera.right = 4.2;
  key.shadow.camera.top = 3.2;
  key.shadow.camera.bottom = -3.2;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 5;
  const fill = new DirectionalLight(0x38bdf8, 1.2);
  fill.position.set(-3.5, -1.5, 2.5);
  const rim = new DirectionalLight(0x7dd3fc, 2.6);
  rim.position.set(-2.2, 1.6, -3.5);
  // The finale's forge light: warm, close to the blade, off until then.
  const forge = new PointLight(0xff9a3c, 0, 6, 1.6);
  scene.add(key, fill, rim, forge);

  const camera = new PerspectiveCamera(30, 1, 0.1, 40);
  camera.position.set(0, 0, CAMERA_DISTANCE);

  // The katana: lying along its own X axis in the file, tip at -X. `upright`
  // stands it on its pommel, `spin` turns it about its length, `pivot` tilts
  // and leans it and sets its size.
  const model = assets.gltf.scene;
  model.position.set(0, 0, 0);
  model.updateMatrixWorld(true);
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  const centre = box.getCenter(new Vector3());
  const halfLength = Math.max(size.x, size.y, size.z) / 2;
  model.position.set(-centre.x, -centre.y, -centre.z);
  const katanaMaterials = new Set();
  model.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    katanaMaterials.add(node.material);
  });
  const upright = new Group();
  upright.rotation.z = -Math.PI / 2;
  upright.add(model);
  const spin = new Group();
  spin.add(upright);
  const pivot = new Group();
  pivot.rotation.order = 'ZXY';
  pivot.add(spin);
  scene.add(pivot);

  const steel = new MeshStandardMaterial({ color: STEEL, metalness: 0.9, roughness: 0.36 });
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const cards = assets.maps.map((map) => {
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = anisotropy;
    const built = buildCard(map, steel);
    built.card.rotation.order = 'YXZ';
    scene.add(built.card);
    return built;
  });

  let target = progress;
  let shown = progress;
  let enterTarget = enter;
  let enterShown = enter;
  let frame = 0;
  let last = 0;
  let width = 0;
  let height = 0;
  let aspect = 1;
  let layout = 'desktop';
  let disposed = false;
  let frames = 0;
  let measured = '';
  const corners = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const signature = `${rect.width}x${rect.height}`;
    if (signature === measured) return false;
    measured = signature;
    width = rect.width;
    height = rect.height;
    // Phones get a lower ceiling: the stage covers the whole screen.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 700 ? 1.75 : 2));
    renderer.setSize(width, height, false);
    aspect = width / Math.max(1, height);
    layout = layoutFor(window.innerWidth, window.innerHeight);
    // The stage is 2 units tall where the cards are held.
    camera.aspect = aspect;
    camera.fov = (2 * Math.atan(1 / CAMERA_DISTANCE) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    return true;
  };

  const place = (pose) => {
    const { katana } = pose;
    pivot.position.set(katana.x, katana.y, katana.z);
    pivot.rotation.set(katana.tilt, 0, katana.lean);
    pivot.scale.setScalar(katana.halfLength / halfLength);
    spin.rotation.y = katana.spin;
    forge.intensity = 5 * pose.forge;
    const tint = Math.min(TINTS.length - 1, Math.floor(pose.carousel));
    fill.color.lerpColors(TINTS[tint], TINTS[Math.min(TINTS.length - 1, tint + 1)], pose.carousel - tint);
    forge.position.set(katana.x + 0.5, katana.y + 0.3, katana.z + 1.1);
    pose.cards.forEach((at, index) => {
      const { card } = cards[index];
      card.position.set(at.x, at.y, at.z);
      card.rotation.set(at.pitch, at.yaw, at.roll);
      card.scale.setScalar(at.width);
      // Far cards are dimmer, so the held one is where the eye goes.
      cards[index].print.color.setScalar(at.light);
      cards[index].print.emissiveIntensity = (0.42 - 0.14 * at.pop) * at.light;
    });
  };

  // Where the held card is on screen, in CSS pixels inside the canvas, so the
  // page can lay a real link over it.
  const frontRect = (pose) => {
    const at = pose.cards[pose.active];
    if (!at || at.pop < 0.98) return null;
    const { card } = cards[pose.active];
    card.updateMatrixWorld();
    const h = 0.5 / CARD.aspect;
    corners[0].set(-0.5, -h, 0);
    corners[1].set(0.5, -h, 0);
    corners[2].set(0.5, h, 0);
    corners[3].set(-0.5, h, 0);
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    for (const point of corners) {
      point.applyMatrix4(card.matrixWorld).project(camera);
      const x = ((point.x + 1) / 2) * width;
      const y = ((1 - point.y) / 2) * height;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    return { left, top, width: right - left, height: bottom - top };
  };

  const draw = (now) => {
    frame = 0;
    if (disposed) return;
    // Ease toward the scroll position so wheel steps read as one smooth move,
    // in both directions, and settle on the exact pose.
    const elapsed = last && now ? Math.min(100, now - last) : 16;
    last = now || 0;
    shown += (target - shown) * (1 - Math.exp(-elapsed / FOLLOW_MS));
    if (Math.abs(target - shown) < 0.0003) shown = target;
    enterShown += (enterTarget - enterShown) * (1 - Math.exp(-elapsed / FOLLOW_MS));
    if (Math.abs(enterTarget - enterShown) < 0.002) enterShown = enterTarget;

    const pose = sceneAt(shown, { aspect, layout, count: cards.length, enter: enterShown });
    place(pose);
    renderer.render(scene, camera);
    frames += 1;
    onFrame?.({ rect: frontRect(pose), active: pose.active });
    if (shown !== target || enterShown !== enterTarget) frame = requestAnimationFrame(draw);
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
    get frames() {
      return frames;
    },
    get pending() {
      return Boolean(frame);
    },
    setProgress(value, entering = 1) {
      if (value === target && entering === enterTarget) return;
      target = value;
      enterTarget = entering;
      schedule();
    },
    // Jump straight to the exact pose (used when the page captures stills).
    settle(value = target, entering = enterTarget) {
      target = value;
      shown = value;
      enterTarget = entering;
      enterShown = entering;
      if (frame) cancelAnimationFrame(frame);
      draw();
    },
    resize() {
      if (resize()) schedule();
    },
    dispose() {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', lost);
      // The model belongs to the loaded assets, which may be mounted again.
      upright.remove(model);
      for (const { print, geometries } of cards) {
        print.dispose();
        for (const geometry of geometries) geometry.dispose();
      }
      steel.dispose();
      environment.dispose();
      key.shadow.map?.dispose();
      renderer.dispose();
    },
  };
}

// Free what loadAssets() fetched (the textures and the model's buffers).
export function disposeAssets(assets) {
  for (const map of assets.maps) map.dispose();
  assets.gltf.scene.traverse((node) => {
    if (!node.isMesh) return;
    node.geometry.dispose();
    for (const value of Object.values(node.material)) if (value?.isTexture) value.dispose();
    node.material.dispose();
  });
}
