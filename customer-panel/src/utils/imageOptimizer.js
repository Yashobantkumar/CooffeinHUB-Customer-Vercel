const allowedWidth = (value) => Math.min(2400, Math.max(64, Math.round(Number(value) || 800)));

export function imageUrl(image, { width = 800, height, cloudName = '', isDemo = false } = {}) {
  if (!image) return '';
  const transforms = ['f_auto', 'q_auto', 'c_fill', `w_${allowedWidth(width)}`];
  if (height) transforms.push(`h_${allowedWidth(height)}`);
  if (typeof image.url === 'string' && /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/[\w/-][\w./%-]*$/.test(image.url)) {
    return image.url.replace('/image/upload/', `/image/upload/${transforms.join(',')}/`);
  }
  if (typeof image.publicId === 'string' && image.publicId && /^[a-zA-Z0-9_-]+$/.test(cloudName) && !image.publicId.includes('..') && !image.publicId.includes('://')) {
    const publicId = image.publicId.split('/').map(encodeURIComponent).join('/');
    return `https://res.cloudinary.com/${cloudName}/image/upload/${transforms.join(',')}/${publicId}`;
  }
  if (!isDemo && typeof image.url === 'string' && image.url.startsWith('https://')) return image.url;
  if (isDemo && image.url) {
    try {
      const url = new URL(image.url);
      if (url.protocol !== 'https:' || !['images.unsplash.com', 'res.cloudinary.com'].includes(url.hostname)) return '';
      if (url.hostname === 'images.unsplash.com') url.searchParams.set('w', String(allowedWidth(width)));
      return url.toString();
    } catch { return ''; }
  }
  return '';
}

export function imageSrcSet(image, options = {}) {
  return [320, 480, 640, 960, 1280, 1600].map((width) => {
    const url = imageUrl(image, { ...options, width });
    return url ? `${url} ${width}w` : '';
  }).filter(Boolean).join(', ');
}

export const getImageUrl = imageUrl;
export const getImageSrcSet = imageSrcSet;
