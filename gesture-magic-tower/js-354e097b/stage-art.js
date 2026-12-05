import { STAGE_SCENERY } from './stage-scenery.js';

// Keep one request per image, shared between WebGL and the compatible renderer.
const requests = new Map();
export function loadDecodedImage(url, { width, height, timeout = 16000 } = {}) {
  return new Promise((resolve) => {
    const image = new Image();
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      clearTimeout(deadline);
      image.onload = image.onerror = null;
      if (!value) image.removeAttribute?.('src');
      resolve(value);
    };
    const deadline = setTimeout(() => finish(null), timeout);
    image.decoding = 'async';
    image.onerror = () => finish(null);
    image.onload = async () => {
      if (!image.naturalWidth || !image.naturalHeight || (width && image.naturalWidth !== width) ||
          (height && image.naturalHeight !== height)) { finish(null); return; }
      try {
        await image.decode?.();
        finish(image);
      } catch { finish(null); }
    };
    image.src = url;
  });
}
export function loadStageImage(file) {
  let promise = requests.get(file);
  if (!promise) {
    promise = loadDecodedImage(new URL('../art/' + file, import.meta.url).href)
      .catch(() => null)
      .then(image => {
        if (!image && requests.get(file) === promise) requests.delete(file);
        return image;
      });
    requests.set(file,promise);
  }
  return promise;
}
export function loadStagePanorama(stage) {
  const theme = STAGE_SCENERY[stage - 1];
  return theme ? loadStageImage(theme.picture) : Promise.resolve(null);
}
