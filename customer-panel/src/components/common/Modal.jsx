import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
export default function Modal({ title, children, onClose }) {
  const dialog = useRef(null);
  useEffect(() => { const node = dialog.current; const previous = document.activeElement; node.showModal(); const onCancel = event => { event.preventDefault(); onClose(); }; node.addEventListener('cancel', onCancel); return () => { node.removeEventListener('cancel', onCancel); node.close(); previous?.focus(); }; }, [onClose]);
  return <dialog ref={dialog} className="modal" aria-label={title} onClick={e => { if (e.target === dialog.current) onClose(); }}><div className="modal-content"><button className="icon-button modal-close" onClick={onClose} aria-label="Close preview"><X /></button><h2 className="sr-only">{title}</h2>{children}</div></dialog>;
}
