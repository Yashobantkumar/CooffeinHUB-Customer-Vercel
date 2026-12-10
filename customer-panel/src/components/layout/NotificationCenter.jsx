import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Clock3, X } from 'lucide-react';
import { useCafe } from '../../context/CafeContext.jsx';
import { countUnreadNotifications, loadReadNotificationIds, saveReadNotificationIds, sortAnnouncements } from '../../services/notifications.js';

const HOLD_MS = 5000;
const VANISH_GAP_MS = 180;
const EXIT_MS = 130;

export default function NotificationCenter() {
  const { announcements = [] } = useCafe();
  const items = useMemo(() => sortAnnouncements(announcements), [announcements]);
  const [readIds, setReadIds] = useState(loadReadNotificationIds);
  const [open, setOpen] = useState(false);
  const [popups, setPopups] = useState([]);
  const enteringKey = popups.filter(popup => popup.phase === 'entering').map(popup => popup.id).join('|');
  const knownIds = useRef(new Set());
  const popupRef = useRef([]);
  const exitTimers = useRef(new Map());
  const notificationTimers = useRef(new Set());
  const dismissRef = useRef(() => {});

  popupRef.current = popups;

  const dismiss = useCallback((id) => {
    if (exitTimers.current.has(id)) return;
    setPopups(current => current.map(popup => popup.id === id ? { ...popup, phase: 'exiting' } : popup));
    const timer = setTimeout(() => {
      setPopups(current => current.filter(popup => popup.id !== id));
      exitTimers.current.delete(id);
    }, EXIT_MS);
    exitTimers.current.set(id, timer);
  }, []);
  dismissRef.current = dismiss;

  useEffect(() => {
    const liveIds = new Set(items.map(item => item.id));
    const newlyPublished = items.filter(item => !knownIds.current.has(item.id));
    knownIds.current = liveIds;
    setPopups(current => [
      ...current.filter(popup => liveIds.has(popup.id)),
      ...newlyPublished.map(item => ({ id: item.id, phase: 'entering' }))
    ]);
    if (newlyPublished.length) {
      const ids = newlyPublished.map(item => item.id).reverse();
      const holdTimer = setTimeout(() => {
        notificationTimers.current.delete(holdTimer);
        ids.forEach((id, index) => {
          const vanishTimer = setTimeout(() => {
            notificationTimers.current.delete(vanishTimer);
            const popup = popupRef.current.find(current => current.id === id);
            if (popup && popup.phase !== 'exiting') dismissRef.current(id);
          }, index * VANISH_GAP_MS);
          notificationTimers.current.add(vanishTimer);
        });
      }, HOLD_MS);
      notificationTimers.current.add(holdTimer);
    }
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

  useEffect(() => () => {
    for (const timer of exitTimers.current.values()) clearTimeout(timer);
    exitTimers.current.clear();
    for (const timer of notificationTimers.current) clearTimeout(timer);
    notificationTimers.current.clear();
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
