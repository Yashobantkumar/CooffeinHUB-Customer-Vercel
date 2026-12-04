import { Coffee } from 'lucide-react';
export default function EmptyState({ title = 'Something good is brewing', children, action }) { return <div className="empty-state"><Coffee size={32} strokeWidth={1.2} /><h2>{title}</h2><p>{children || 'Check back soon for the latest from our bakehouse.'}</p>{action}</div>; }
