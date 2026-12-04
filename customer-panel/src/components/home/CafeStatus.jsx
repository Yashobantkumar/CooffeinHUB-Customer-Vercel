import { useEffect, useState } from 'react';
import { useCafe } from '../../context/CafeContext.jsx';
import { getCafeStatus } from '../../utils/dateTime.js';
export default function CafeStatus() { const { cafe } = useCafe(); const [now, setNow] = useState(Date.now()); useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []); const status = getCafeStatus(cafe, new Date(now)); return <span className={`cafe-status ${status.isOpen ? 'is-open' : ''}`}><span />{status.label || (status.isOpen ? 'Open · come on in' : 'See you soon')}</span>; }
