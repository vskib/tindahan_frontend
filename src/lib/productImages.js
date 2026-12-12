import { DEMO, DEMO_MESSAGE } from '../demo/mode.js';
import { supabase } from './supabase.js';

export const MAX_PRODUCT_IMAGE_SIZE = 25 * 1024 * 1024;   // what a phone camera can make; it is shrunk before uploading
const MAX_UPLOAD = 5 * 1024 * 1024;                       // the limit set in Supabase
const MAX_SIDE = 800;
export const PRODUCT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const BUCKET = 'product-images';

export function productImageUrl(path) {
  if (!path || !supabase) return null;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

const toBlob = (canvas, type) => new Promise((resolve) => { canvas.toBlob(resolve, type, 0.82); });

/** A small copy that loads fast on mobile data. Gives back the original when the browser cannot make one. */
export async function shrinkImage(file) {
  try {
    const picture = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const pen = canvas.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    let small = await toBlob(canvas, 'image/webp');
    if (small?.type !== 'image/webp') {   // Safari cannot write WebP. JPEG has no see-through parts, so put white behind.
      pen.globalCompositeOperation = 'destination-over';
      pen.fillStyle = '#fff';
      pen.fillRect(0, 0, canvas.width, canvas.height);
      small = await toBlob(canvas, 'image/jpeg');
    }
    picture.close?.();
    return small && small.size < file.size ? small : file;
  } catch { return file; }
}

export async function uploadProductImage(original) {
  if (DEMO) throw new Error(DEMO_MESSAGE);
  const file = PRODUCT_IMAGE_TYPES.includes(original.type) ? await shrinkImage(original) : original;
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
  if (!extension) throw new Error('Choose a JPG, PNG, or WebP photo.');
  if (file.size > MAX_UPLOAD) throw new Error('This photo is too big for this phone to make smaller. Choose another photo.');
  if (!supabase) throw new Error('Photos cannot be saved right now. Save the product without a photo.');

  const path = `products/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: '3600',
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error('The photo was not uploaded. Check your internet and try again, or save the product without a photo.');
  return path;
}

export async function removeProductImage(path) {
  if (!path || !supabase) return;
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) console.warn('An unused product photo was left in storage.', error);   // nothing the owner can do about it
}
