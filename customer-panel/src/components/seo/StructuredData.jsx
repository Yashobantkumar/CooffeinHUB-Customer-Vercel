import { useEffect } from 'react';
import { useCafe } from '../../context/CafeContext';
import { cafeSchema, jsonForHtml } from './seo-data';

export default function StructuredData({ cafe: suppliedCafe, data, id = 'cafe-structured-data' }) {
  const { cafe } = useCafe();
  const schema = data || cafeSchema(suppliedCafe || cafe, import.meta.env.VITE_SITE_URL);
  const serialized = schema ? jsonForHtml(schema) : '';
  useEffect(() => {
    document.querySelectorAll('script[data-prerender-schema]').forEach(element => element.remove());
    let script = document.getElementById(id);
    if (!serialized) { script?.remove(); return; }
    if (!script) { script = document.createElement('script'); script.id = id; script.type = 'application/ld+json'; document.head.append(script); }
    script.textContent = serialized;
    return () => script.remove();
  }, [id, serialized]);
  return null;
}
