import { supabase } from './supabase.js';

export const MAX_PRODUCT_IMAGE_SIZE = 5 * 1024 * 1024;
export const PRODUCT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const BUCKET = 'product-images';

export function productImageUrl(path) {
  if (!path || !supabase) return null;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function uploadProductImage(file) {
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
  if (!extension || file.size > MAX_PRODUCT_IMAGE_SIZE) {
    throw new Error('Choose a JPG, PNG, or WebP image up to 5 MB.');
  }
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
