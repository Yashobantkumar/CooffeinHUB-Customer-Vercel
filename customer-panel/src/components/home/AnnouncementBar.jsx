import { Clock3 } from 'lucide-react';
import { useCafe } from '../../context/CafeContext.jsx';
export default function AnnouncementBar() {
  const { announcements } = useCafe();
  const items = (announcements || []).map((item) => {
    const title = (item.title || item.heading || item.name || '').trim();
    const message = (item.message || item.body || item.text || item.content || item.description || '').trim();
    return { id: item.id || `${title}-${message}`, title, message };
  }).filter((item) => item.title || item.message);
  if (!items.length) return null;
  return <aside className="announcement-list" aria-label="Café announcements" aria-live="polite">{items.map((item) => <div className="announcement" key={item.id}><Clock3 size={17} /><span>{item.title && <strong>{item.title}</strong>}{item.message && <span>{item.message}</span>}</span></div>)}</aside>;
}
