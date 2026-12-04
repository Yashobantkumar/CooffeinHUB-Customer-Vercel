// Accept the seller's URL fields and structured Cloudinary references.
export function publicImage(record) {
  for (const candidate of [record?.image, record?.imageUrl, record?.url, record?.secure_url]) {
    const image = typeof candidate === 'string' ? { url: candidate } : candidate;
    if (!image || typeof image !== 'object') continue;
    if ((typeof image.url === 'string' && image.url.startsWith('https://')) || typeof image.publicId === 'string') {
      return { ...image, alt: image.alt || record.alt || record.title || record.name || 'Cafe photograph' };
    }
  }
  if (typeof record?.publicId === 'string') return { publicId: record.publicId, alt: record.alt || record.title || 'Cafe photograph' };
  return null;
}
