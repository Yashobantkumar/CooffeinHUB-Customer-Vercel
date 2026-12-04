import { createHash } from 'node:crypto';
import { HttpsError } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';

const content = ['categories', 'menuItems', 'cakes', 'gallery', 'announcements'];
const branding = ['logo', 'logoImage', 'heroImage', 'storyImage', 'celebrationImage', 'spaceImage', 'banners'];
const maxBytes = 5 * 1024 * 1024;
const formats = 'jpg,jpeg,png,webp';

export async function uploadSellerImage(request, { db, config, send = fetch }) {
  if (request.auth?.token?.seller !== true) throw new HttpsError('permission-denied', 'Seller access required.');
  const { collection, id, field = 'image', alt = '', base64 } = request.data || {};
  const supported = collection === 'settings' && id === 'cafe' ? branding.includes(field)
    : content.includes(collection) && ['image', 'images'].includes(field);
  if (!supported || typeof id !== 'string' || !id || id.includes('/') || ['.', '..'].includes(id) || /^__.*__$/.test(id) || Buffer.byteLength(id) > 1500) {
    throw new HttpsError('invalid-argument', 'Choose an existing café or content document and a supported image field.');
  }
  if (typeof alt !== 'string' || alt.length > 300 || typeof base64 !== 'string' || !base64.length ||
      base64.length > 4 * Math.ceil(maxBytes / 3)) throw new HttpsError('invalid-argument', 'Choose an image up to 5 MiB and alt text up to 300 characters.');
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length > maxBytes || bytes.toString('base64') !== base64) throw new HttpsError('invalid-argument', 'Invalid image data.');

  const ref = db.collection(collection).doc(id);
  const before = await ref.get();
  if (!before.exists) throw new HttpsError('not-found', 'Save the content document before uploading its image.');
  const { cloud, key, secret } = config();
  if (!/^[\w-]+$/.test(cloud || '') || !key || !secret) throw new HttpsError('failed-precondition', 'Configure Cloudinary for seller uploads.');
  const publicId = 'caffeinhub/' + createHash('sha256').update(bytes).digest('hex');
  const timestamp = Math.floor(Date.now() / 1000);
  const signed = `allowed_formats=${formats}&overwrite=false&public_id=${publicId}&timestamp=${timestamp}`;
  const form = new FormData();
  for (const [name, value] of new URLSearchParams(signed)) form.set(name, value);
  form.set('signature', createHash('sha256').update(signed + secret).digest('hex'));
  form.set('api_key', key);
  form.set('file', new Blob([bytes]), 'photo');
  const response = await send(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
    method: 'POST', body: form, signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new HttpsError(response.status === 400 ? 'invalid-argument' : 'unavailable',
    response.status === 400 ? 'Cloudinary rejected this image. Choose a JPEG, PNG or WebP file.' : 'Cloudinary upload failed. Retry the file.');
  const asset = await response.json();
  const prefix = `https://res.cloudinary.com/${cloud}/image/upload/`;
  if (asset.public_id !== publicId || typeof asset.secure_url !== 'string' || !asset.secure_url.startsWith(prefix)) {
    throw new HttpsError('internal', 'Cloudinary returned an unexpected image reference.');
  }
  const image = { url: asset.secure_url, publicId, alt: alt.trim() };
  // Preserve concurrent edits. A retry reuses the same content-addressed asset.
  try {
    await ref.update({ [field]: ['images', 'banners'].includes(field) ? FieldValue.arrayUnion(image) : image }, { lastUpdateTime: before.updateTime });
  } catch (error) {
    if (error.code === 9 || error.code === 5) throw new HttpsError('aborted', 'The content changed during upload. Review it before retrying.');
    throw error;
  }
  return image;
}
