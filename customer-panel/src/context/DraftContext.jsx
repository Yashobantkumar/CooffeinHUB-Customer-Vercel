import { createContext, useContext, useMemo, useState } from 'react';

const DraftContext = createContext(null);

// Personal form information lives only in memory and is cleared on refresh.
export function DraftProvider({ children }) {
  const [orderDraft, setOrderDraft] = useState(null);
  const [bookingDraft, setBookingDraft] = useState(null);
  const [lastSubmission, setLastSubmission] = useState(null);
  const value = useMemo(() => ({
    orderDraft, setOrderDraft, bookingDraft, setBookingDraft, lastSubmission, setLastSubmission,
    clearDrafts() { setOrderDraft(null); setBookingDraft(null); },
  }), [orderDraft, bookingDraft, lastSubmission]);
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useDraft() {
  const value = useContext(DraftContext);
  if (!value) throw new Error('useDraft must be used within DraftProvider.');
  return value;
}

export const useWorkflow = useDraft;
