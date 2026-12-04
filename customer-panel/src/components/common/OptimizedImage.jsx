import { useState } from 'react';
import { imageUrl, imageSrcSet } from '../../utils/imageOptimizer.js';
import { Coffee } from 'lucide-react';
import { useCafe } from '../../context/CafeContext.jsx';

export default function OptimizedImage({ image, className = '', eager = false, sizes = '(max-width: 640px) 100vw, 50vw' }) {
  const { cafe } = useCafe();
  const [failedSrc, setFailedSrc] = useState('');
  const options = { cloudName: cafe?.cloudName || import.meta.env.VITE_CLOUDINARY_CLOUD_NAME };
  const localSrc = typeof image?.url === 'string' && image.url.startsWith('/') && !image.url.startsWith('//');
  const src = localSrc ? image.url : imageUrl(image, { ...options, width: 960 });
  if (!src || failedSrc === src) return <div className={`image-placeholder ${className}`} role="img" aria-label={image?.alt || 'Café photograph coming soon'}><Coffee size={32} strokeWidth={1} /><span>Fresh from our bakehouse</span></div>;
  return <img className={className} src={src} srcSet={localSrc ? undefined : imageSrcSet(image, options) || undefined} sizes={sizes} alt={image?.alt || ''} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" onError={() => setFailedSrc(src)} />;
}
