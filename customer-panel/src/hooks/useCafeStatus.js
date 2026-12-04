import { useEffect, useState } from 'react';
import { getCafeStatus } from '../utils/dateTime.js';

export function useCafeStatus(cafe) {
  const [now, setNow] = useState(() => new Date());
  const status = getCafeStatus(cafe, now);
  useEffect(() => {
    const delay = status.nextChangeAt ? Math.max(100, Math.min(60000, new Date(status.nextChangeAt).getTime() - Date.now() + 20)) : 60000;
    const timer = setTimeout(() => setNow(new Date()), delay);
    return () => clearTimeout(timer);
  }, [now, status.nextChangeAt]);
  return status;
}

export default useCafeStatus;
