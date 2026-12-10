import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Clock3, X } from 'lucide-react';
import { useCafe } from '../../context/CafeContext.jsx';
import { countUnreadNotifications, loadReadNotificationIds, saveReadNotificationIds, sortAnnouncements } from '../../services/notifications.js';

const EXIT_MS = 240;

export default function NotificationCenter() {
  const { announcements = [] } = useCafe();
  const items = useMemo(() => sortAnnouncements(announcements), [announcements]);
  const [readIds, setReadIds] = useState(loadReadNotificationIds);
  const [open, setOpen] = useState(false);
  const [popups, setPopups] = useState([]);
  const enteringKey = popups.filter(popup => popup.phase === 'entering').map(popup => popup.id).join('|');
  const knownIds = useRef(new Set());
  const popupRef = useRef([]);
  const itemsRef = useRef(items);
  const exitTimers = useRef(new Map());

  itemsRef.current = items;
  popupRef.current = popups;

  useEffect(() => {
    const liveIds = new Set(items.map(item => item.id));
    const newlyPublished = items.filter(item => !knownIds.current.has(item.id));
    knownIds.current = liveIds;
    setPopups(current => [
      ...current.filter(popup => liveIds.has(popup.id)),
      ...newlyPublished.map(item => ({ id: item.id, phase: 'entering' }))
    ]);
    for (const [id, timer] of exitTimers.current) {
      if (!liveIds.has(id)) {
        clearTimeout(timer);
        exitTimers.current.delete(id);
      }
    }
  }, [items]);

  useEffect(() => {
    if (!enteringKey) return undefined;
    const frame = requestAnimationFrame(() => {
      setPopups(current => current.map(popup => popup.phase === 'entering' ? { ...popup, phase: 'visible' } : popup));
    });
    return () => cancelAnimationFrame(frame);
  }, [enteringKey]);

  const dismiss = useCallback((id) => {
    if (exitTimers.current.has(id)) return;
    setPopups(current => current.map(popup => popup.id === id ? { ...popup, phase: 'exiting' } : popup));
    const timer = setTimeout(() => {
      setPopups(current => current.filter(popup => popup.id !== id));
      exitTimers.current.delete(id);
    }, EXIT_MS);
    exitTimers.current.set(id, timer);
  }, []);

  // This clock never restarts when a customer closes an individual popup.
  useEffect(() => {
    const interval = setInterval(() => {
      const active = new Set(popupRef.current.filter(popup => popup.phase !== 'exiting').map(popup => popup.id));
      const oldest = [...itemsRef.current].reverse().find(item => active.has(item.id));
      if (oldest) dismiss(oldest.id);
    }, 5000);
    return () => clearInterval(interval);
  }, [dismiss]);

  useEffect(() => () => {
    for (const timer of exitTimers.current.values()) clearTimeout(timer);
    exitTimers.current.clear();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = event => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const unread = countUnreadNotifications(items, readIds);
  function togglePanel() {
    if (!open) {
      const nextReadIds = [...new Set([...readIds, ...items.map(item => item.id)])];
      setReadIds(nextReadIds);
      saveReadNotificationIds(nextReadIds);
    }
    setOpen(value => !value);
  }

  return <>
    <div className="notification-center">
      <button className="icon-button notification-bell" type="button" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} aria-expanded={open} aria-controls="notification-panel" onClick={togglePanel}>
        <Bell size={21} />
        {unread > 0 && <span className="notification-badge" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && <section className="notification-panel" id="notification-panel" aria-label="Notifications">
        <div className="notification-panel-heading"><strong>Notifications</strong><button type="button" className="notification-panel-close" aria-label="Close notifications" onClick={() => setOpen(false)}><X size={17} /></button></div>
        {items.length ? <div className="notification-list">{items.map(item => <article className="announcement" key={item.id}><Clock3 size={17} /><span>{item.title && <strong>{item.title}</strong>}{item.message && <span>{item.message}</span>}</span></article>)}</div> : <p className="notification-empty">No announcements yet.</p>}
      </section>}
    </div>
    {popups.length > 0 && <aside className="notification-popups" aria-label="New announcements" aria-live="polite">
      {popups.map(popup => {
        const item = items.find(current => current.id === popup.id);
        if (!item) return null;
        return <article className={`announcement announcement-popup${popup.phase === 'visible' ? ' is-visible' : ''}${popup.phase === 'exiting' ? ' is-exiting' : ''}`} key={popup.id}>
          <Clock3 size={17} /><span>{item.title && <strong>{item.title}</strong>}{item.message && <span>{item.message}</span>}</span>
          <button className="announcement-dismiss" type="button" aria-label="Dismiss announcement" onClick={() => dismiss(popup.id)}><X size={16} /></button>
        </article>;
      })}
    </aside>}
  </>;
}
