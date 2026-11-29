// The WebGL half of the 3D featured-work rows: one solid panel per project
// image, and the Ivory Katana for the last row. One canvas and one WebGL
// context serve every row. This module, three.js and the model are downloaded
// only as the section gets near, and only for visitors who get the live scene.
//
// Scene units are CSS pixels, with the origin at the centre of the canvas and
// z toward the reader, so a panel sits exactly where its image is in the page.
import {
  ACESFilmicToneMapping,
  Box3,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Scene,
  ShadowMaterial,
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

const STEEL = 0x39424f;
const CARD_ASPECT = 16 / 9;
const THICKNESS = 0.03;

// Download the model and the project images. No canvas or WebGL is needed
// yet, so this can finish before anything on the page changes.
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
// image set into its face behind a thin steel border. Its back is at z = 0.
function buildCard(map, steel) {
  const width = 1;
  const height = 1 / CARD_ASPECT;
  const bevel = 0.006;
  const slab = new ExtrudeGeometry(roundedRect(width - bevel * 2, height - bevel * 2, 0.028), {
    depth: THICKNESS - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  slab.translate(0, 0, bevel);
  const body = new Mesh(slab, steel);

  const border = 0.01;
  const faceWidth = width - border * 2;
  const faceHeight = height - border * 2;
  const face = new ShapeGeometry(roundedRect(faceWidth, faceHeight, 0.02), 10);
  // The whole image on the face: same 16:9 shape, so nothing is stretched or
  // cropped.
  const position = face.attributes.position;
  const uv = face.attributes.uv;
  for (let index = 0; index < position.count; index += 1) {
    uv.setXY(index, position.getX(index) / faceWidth + 0.5, position.getY(index) / faceHeight + 0.5);
  }
  face.translate(0, 0, THICKNESS + 0.0012);
  const print = new MeshStandardMaterial({
    map,
    roughness: 0.5,
    metalness: 0,
    envMapIntensity: 0.2,
    // Part of the image glows on its own, so it stays readable in shadow.
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: 0.4,
  });
  const picture = new Mesh(face, print);

  const card = new Group();
  card.rotation.order = 'YXZ';
  card.add(body, picture);
  for (const mesh of [body, picture]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  return { card, print, geometries: [slab, face] };
}

export function mountScene(canvas, assets, { onLost } = {}) {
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

  // A warm key from the upper left and in front, so each panel drops a soft
  // shadow down and to the right onto the page, and the katana's shadow falls
  // across its card. A cool fill and a rim light from behind, both in the
  // site's cyan, keep the shadow side blue, not black.
  const key = new DirectionalLight(0xfff1dc, 3.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 3;
  key.shadow.radius = 6;
  const fill = new DirectionalLight(0x38bdf8, 1.1);
  fill.position.set(3.5, -1.5, 2.5);
  const rim = new DirectionalLight(0x7dd3fc, 2.4);
  rim.position.set(2.2, 1.6, -3.5);
  // The last row's forge light: warm, close to the blade, off until then.
  const forge = new PointLight(0xff9a3c, 0, 0, 0);
  scene.add(key, key.target, fill, rim, forge);

  const camera = new PerspectiveCamera(30, 1, 10, 10000);

  // The page itself: an invisible sheet that only shows the shadows cast on it.
  const sheet = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ opacity: 0.42, depthWrite: false }));
  sheet.receiveShadow = true;
  scene.add(sheet);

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
  model.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
  });
  const upright = new Group();
  upright.rotation.z = -Math.PI / 2;
  upright.add(model);
  const spin = new Group();
  spin.add(upright);
  const pivot = new Group();
  pivot.rotation.order = 'ZXY';
  pivot.add(spin);
  pivot.visible = false;
  scene.add(pivot);

  const steel = new MeshStandardMaterial({ color: STEEL, metalness: 0.9, roughness: 0.36 });
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const cards = assets.maps.map((map) => {
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = anisotropy;
    const built = buildCard(map, steel);
    scene.add(built.card);
    return built;
  });

  let width = 0;
  let height = 0;
  let frames = 0;

  const resize = (nextWidth, nextHeight) => {
    if (nextWidth === width && nextHeight === height) return;
    width = nextWidth;
    height = nextHeight;
    // Phones get a lower ceiling: the canvas covers the whole screen.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 700 ? 1.75 : 2));
    renderer.setSize(width, height, false);
    // Far enough back for a natural perspective: a panel 200px off the page
    // grows by about a seventh.
    const distance = Math.max(width, height) * 1.15;
    camera.position.set(0, 0, distance);
    camera.aspect = width / Math.max(1, height);
    camera.fov = (2 * Math.atan(height / 2 / distance) * 180) / Math.PI;
    camera.near = distance / 50;
    camera.far = distance * 4;
    camera.updateProjectionMatrix();
    const reach = Math.max(width, height) * 0.85;
    key.position.set(-0.42 * reach * 2, 0.62 * reach * 2, reach * 2);
    key.shadow.camera.left = -reach;
    key.shadow.camera.right = reach;
    key.shadow.camera.top = reach;
    key.shadow.camera.bottom = -reach;
    key.shadow.camera.near = reach * 0.5;
    key.shadow.camera.far = reach * 5;
    key.shadow.camera.updateProjectionMatrix();
    sheet.scale.set(width * 1.5, height * 1.5, 1);
  };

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
    //   size    the canvas, in CSS pixels
    //   rows    one per card: { x, y, width, yaw, pitch, roll, lift, rest },
    //           x and y from the centre of the canvas (y up), or null to hide
    //   katana  null, or its pose in pixels: { x, y, z, halfLength, tilt,
    //           lean, spin, forge }
    render({ size, rows, katana }) {
      resize(size.width, size.height);
      rows.forEach((row, index) => {
        const { card, print } = cards[index];
        card.visible = Boolean(row);
        if (!row) return;
        card.position.set(row.x, row.y, row.lift);
        card.rotation.set(row.pitch, row.yaw, row.roll);
        card.scale.setScalar(row.width);
        // Turned away, the image dims a little; flat, it is at full strength.
        const light = 0.72 + 0.28 * row.rest;
        print.color.setScalar(light);
        print.emissiveIntensity = 0.4 * light;
      });
      pivot.visible = Boolean(katana);
      forge.intensity = katana ? 3.2 * katana.forge : 0;
      if (katana) {
        pivot.position.set(katana.x, katana.y, katana.z);
        pivot.rotation.set(katana.tilt, 0, katana.lean);
        pivot.scale.setScalar(katana.halfLength / halfLength);
        spin.rotation.y = katana.spin;
        forge.position.set(katana.x - katana.halfLength * 0.5, katana.y + katana.halfLength * 0.3, katana.z + katana.halfLength);
      }
      renderer.render(scene, camera);
      frames += 1;
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost);
      // The model belongs to the loaded assets, which may be mounted again.
      upright.remove(model);
      for (const { print, geometries } of cards) {
        print.dispose();
        for (const geometry of geometries) geometry.dispose();
      }
      steel.dispose();
      sheet.geometry.dispose();
      sheet.material.dispose();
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
