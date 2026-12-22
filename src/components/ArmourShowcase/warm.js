// Getting a model ready to draw without freezing the page. Left to the first
// frame, decoding its images, uploading them and compiling its shaders all
// happen at once, in the middle of a scroll (about a second on an integrated
// GPU). Here the decoding and compiling happen off the main thread where the
// browser can, and the uploads are spread out, one image at a time.

const pause = () => new Promise((resolve) => setTimeout(resolve, 24));

const texturesOf = (root) => {
  const found = new Set();
  root.traverse((node) => {
    if (!node.isMesh) return;
    for (const value of Object.values(node.material)) if (value?.isTexture) found.add(value);
  });
  return found;
};

// Decode a loaded model's images in the background. Call before the first
// draw. The options keep the pixels exactly as they are in the file.
export async function decodeImages(root) {
  if (typeof createImageBitmap !== 'function') return;
  const sources = new Set([...texturesOf(root)].filter((texture) => !texture.flipY).map((texture) => texture.source));
  await Promise.all(
    [...sources].map(async (source) => {
      if (!(source.data instanceof HTMLImageElement)) return;
      try {
        source.data = await createImageBitmap(source.data, {
          premultiplyAlpha: 'none',
          colorSpaceConversion: 'none',
        });
      } catch {
        // Keep the image: it only means it is decoded at the first draw.
      }
    })
  );
}

// Upload the images and compile the shaders. `stopped` says whether the scene
// has been thrown away in the meantime. Resolves true when it is safe to draw.
export async function warmUp(renderer, scene, camera, stopped) {
  for (const texture of texturesOf(scene)) {
    if (stopped()) return false;
    renderer.initTexture(texture);
    await pause();
  }
  if (stopped()) return false;
  await renderer.compileAsync(scene, camera);
  return !stopped();
}
