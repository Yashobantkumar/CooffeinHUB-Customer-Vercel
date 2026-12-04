import { Clock3 } from 'lucide-react';
import { useCafe } from '../../context/CafeContext.jsx';
export default function AnnouncementBar() {
  const { announcements } = useCafe();
  const item = announcements?.[0];
  if (!item) return null;
  const title = item.title?.trim();
  const message = (item.message || item.body || item.text || (title ? '' : item.description) || '').trim();
  if (!title && !message) return null;
  return <div className="announcement"><Clock3 size={17} /><span>{title && <strong>{title}</strong>}{message && <span>{message}</span>}</span></div>;
}
