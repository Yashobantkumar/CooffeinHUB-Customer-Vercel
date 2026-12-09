import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { configurationError } from '../config/environment.js';
import { subscribePublicSetting, subscribePublished, subscribeSellerCatalog } from '../services/publicContent.service.js';

const CafeContext = createContext(null);
const emptyData = { cafe: {}, categories: [], menuItems: [], cakes: [], gallery: [], galleryError: null, announcements: [], booking: null, ratingSummary: null, policies: null };

export function CafeProvider({ children }) {
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(!configurationError);
  const [error, setError] = useState(configurationError);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (configurationError) return undefined;
    let alive = true;
    const unsubscribe = [];
    setLoading(true);
    setError(null);
    const fail = (firebaseError) => {
      if (!alive) return;
      if (firebaseError?.code === 'permission-denied') {
        const target = firebaseError.firebaseCollection ? ` from ${firebaseError.firebaseCollection}` : '';
        setError(`Firebase is blocking public reads${target}. The deployed Firestore rules or App Check settings must allow this customer site.`);
      } else if (firebaseError?.code === 'unavailable' || firebaseError?.code === 'deadline-exceeded') {
        setError('The live menu could not connect to Firebase. Check the network connection and try again.');
      } else {
        setError('We could not load the café right now. Please check your connection and try again.');
      }
      setLoading(false);
    };
    try {
      unsubscribe.push(subscribeSellerCatalog((catalog) => {
        if (!alive) return;
        setData((previous) => ({ ...previous, ...catalog }));
        setLoading(false);
        setError(null);
      }, fail));
      unsubscribe.push(subscribePublished('announcements', (announcements) => {
        if (!alive) return;
        setData((previous) => ({ ...previous, announcements }));
      }, (announcementError) => {
        if (alive) console.warn('Could not load public announcements from Firestore.', announcementError);
      }));
      unsubscribe.push(subscribePublished('gallery', (gallery) => {
        if (!alive) return;
        setData((previous) => ({ ...previous, gallery, galleryError: null }));
      }, (galleryError) => {
        if (alive) setData(previous => ({ ...previous, galleryError: galleryError.code === 'permission-denied' ? 'The gallery is not available to visitors yet. Please try again later.' : 'We could not load the photos. Please try again.' }));
      }));
      unsubscribe.push(subscribePublicSetting('booking', (booking) => {
        if (alive) setData((previous) => ({ ...previous, booking }));
      }, (settingError) => {
        if (alive) console.warn('Could not load public booking settings from Firestore.', settingError);
      }));
      unsubscribe.push(subscribePublicSetting('cafe', (cafe) => {
        if (!alive) return;
        setData((previous) => ({ ...previous, cafe: cafe || {} }));
      }, (settingError) => {
        if (alive) console.warn('Could not load public café settings from Firestore.', settingError);
      }));
      unsubscribe.push(subscribePublicSetting('ratingSummary', (ratingSummary) => {
        if (!alive) return;
        setData((previous) => ({ ...previous, ratingSummary }));
      }, (settingError) => {
        if (alive) console.warn('Could not load public customer ratings from Firestore.', settingError);
      }));
      unsubscribe.push(subscribePublicSetting('policies', (policies) => {
        if (!alive) return;
        setData((previous) => ({ ...previous, policies }));
      }, (settingError) => {
        if (alive) console.warn('Could not load published policies from Firestore.', settingError);
      }));
    } catch (error) {
      fail(error);
    }
    return () => {
      alive = false;
      unsubscribe.forEach((stop) => stop());
    };
  }, [attempt]);

  const value = useMemo(() => ({ ...data, loading, error, retry }), [data, loading, error, retry]);
  return <CafeContext.Provider value={value}>{children}</CafeContext.Provider>;
}

export function useCafe() {
  const value = useContext(CafeContext);
  if (!value) throw new Error('useCafe must be used within CafeProvider.');
  return value;
}
