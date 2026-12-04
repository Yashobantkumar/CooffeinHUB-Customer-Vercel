import { useEffect, useState } from 'react';

import { useNavigate, Link } from 'react-router-dom';

import { CalendarDays, Clock3, Heart, Users, ArrowLeft, ChevronRight, Check } from 'lucide-react';

import { useCafe } from '../../context/CafeContext.jsx';

import { useDraft } from '../../context/DraftContext.jsx';

import { useToast } from '../../context/ToastContext.jsx';

import { createRequestId, getBookingAvailability, submitContactMessage } from '../../services/workflows.js';

import { validateBooking, validateContact } from '../../utils/validation.js';

import { businessDate, addDays, formatBusinessDate } from '../../utils/dateTime.js';

import Input from '../common/Input.jsx';

import Select from '../common/Select.jsx';

import FormFeedback from '../common/FormFeedback.jsx';

import SEOHead from '../seo/SEOHead.jsx';

export default function BookingForm({ eventType: initialEventType = 'birthday', embedded = false }) {

  const { cafe, booking } = useCafe(); const { setBookingDraft, setLastSubmission } = useDraft(); const { notify } = useToast(); const navigate = useNavigate();

  const [eventType, setEventType] = useState(initialEventType);

  const [values, setValues] = useState({ name: '', email: '', phone: '', date: '', timeSlot: '', guests: '4', requirements: '' });

  const [errors, setErrors] = useState({}); const [slots, setSlots] = useState(booking?.slots || []); const [checking, setChecking] = useState(false); const [busy, setBusy] = useState(false); const [issue, setIssue] = useState('');

  useEffect(() => { let active = true; if (!values.date || booking?.enabled !== true) return () => { active = false; }; setChecking(true); getBookingAvailability(values.date).then(result => { if (active) setSlots(result.slots || []); }).catch(() => { if (active) setIssue('We could not check availability. Please try another date shortly.'); }).finally(() => { if (active) setChecking(false); }); return () => { active = false; }; }, [values.date, booking?.enabled]);

  function update(e) { setValues(previous => ({ ...previous, [e.target.name]: e.target.value })); setErrors(previous => ({ ...previous, [e.target.name]: '' })); setIssue(''); }

  async function next(e) {

    e.preventDefault();

    if (booking?.enabled !== true) {

      const message = [

        `Celebration enquiry: ${eventType === 'birthday' ? 'Birthday celebration' : 'Party & gathering'}`,

        values.date && `Preferred date: ${values.date}`,

        `Guests: ${values.guests}`,

        values.requirements && `Notes: ${values.requirements}`,

      ].filter(Boolean).join('\n');

      const current = validateContact({ ...values, message });

      if (!values.date) current.date = 'Please choose your preferred date.';

      if (!Number.isInteger(Number(values.guests)) || Number(values.guests) < 1 || Number(values.guests) > 500) current.guests = 'Please choose between 1 and 500 guests.';

      setErrors(current);

      if (Object.keys(current).length) { notify('Please check the highlighted details.', 'error'); return; }

      setBusy(true); setIssue('');

      try {

        const result = await submitContactMessage({ requestId: createRequestId(), name: values.name, email: values.email, phone: values.phone, message });

        setBookingDraft(null);

        setLastSubmission({ kind: 'booking', ...result, name: values.name, email: values.email, eventLabel: eventType === 'birthday' ? 'Birthday celebration' : 'Party & gathering' });

        navigate('/booking/success');

      } catch (error) { setIssue(error.message || 'We could not send your celebration enquiry. Please try again.'); }

      finally { setBusy(false); }

      return;

    }

    const current = validateBooking({ ...values, eventType }, booking, cafe);

    const slot = slots.find(item => item.id === values.timeSlot);

    if (values.date && values.timeSlot && slot?.available === false) current.timeSlot = 'This time is no longer available. Please choose another.';

    setErrors(current);

    if (Object.keys(current).length) { notify('Please check the highlighted details.', 'error'); return; }

    setBusy(true);

    try { setBookingDraft({ ...values, guests: Number(values.guests), eventType, eventLabel: eventType === 'birthday' ? 'Birthday celebration' : 'Party & gathering', dateLabel: formatBusinessDate(values.date), slot: { ...slot } }); navigate('/booking/summary'); }

    catch { setIssue('We could not save your request. Please try again.'); }

    finally { setBusy(false); }

  }

  const title = eventType === 'birthday' ? 'A birthday, made yours.' : 'A cozy corner for your people.';

  return <div className={embedded ? "booking-form-page" : "container form-page booking-form-page"}>{!embedded && <><SEOHead title={title} noindex /><Link to="/bookings" className="back-link"><ArrowLeft size={16} />Back to celebrations</Link></>}<div className="eyebrow">YOUR CELEBRATION · STEP 1 OF 2</div>{embedded ? <h2>{title}</h2> : <h1>{title}</h1>}<p className="page-intro">A few details help us prepare a thoughtful response for your celebration.</p><form className="form-card" onSubmit={next} noValidate><div className="form-section"><h2><CalendarDays />A day for the memory</h2><Input label="Preferred date" name="date" type="date" min={addDays(businessDate(), Math.ceil((booking?.leadHours || 24) / 24))} max={addDays(businessDate(), booking?.advanceDays || 90)} required value={values.date} onChange={e => { update(e); setValues(prev => ({ ...prev, date: e.target.value, timeSlot: '' })); }} error={errors.date} hint={`Please request at least ${booking?.leadHours || 24} hours ahead.`} />{booking?.enabled === true ? <fieldset className="slot-fieldset"><legend><Clock3 size={15} /> A time to gather</legend><div className="slot-options">{slots.map(slot => <label key={slot.id} className={`slot-option ${values.timeSlot === slot.id ? 'selected' : ''} ${slot.available === false ? 'disabled' : ''}`}><input type="radio" name="timeSlot" value={slot.id} checked={values.timeSlot === slot.id} disabled={slot.available === false || checking} onChange={update} /><span>{slot.label}</span>{slot.remaining != null && <small>{slot.available ? 'A few spaces left' : 'Full'}</small>}</label>)}</div>{checking && <p className="field-hint">Checking this date with our team…</p>}{errors.timeSlot && <small className="field-error">{errors.timeSlot}</small>}</fieldset> : <p className="field-hint">The café team will confirm availability when they reply.</p>}</div><div className="form-section"><h2><Users />Your lovely people</h2><div className="form-row"><Input label="Number of guests" name="guests" type="number" min="1" max={booking?.maxGuests || 25} required value={values.guests} onChange={update} error={errors.guests} hint={booking?.enabled ? `Up to ${booking?.maxGuests || 25} guests` : 'The café will confirm the final guest count'}/><Select label="Occasion" name="eventType" value={eventType} onChange={e => setEventType(e.target.value)}><option value="birthday">Birthday celebration</option><option value="party">Party & gathering</option></Select></div><Input as="textarea" label="Cake or celebration notes (optional)" name="requirements" maxLength="2000" rows="3" placeholder="A little about the occasion, your cake preferences, or anything that would make it special…" value={values.requirements} onChange={update} error={errors.requirements} /></div><div className="form-section"><h2><Heart />Who's celebrating?</h2><div className="form-row"><Input label="Your name" name="name" autoComplete="name" required maxLength="100" value={values.name} onChange={update} error={errors.name} /><Input label="Mobile number" name="phone" type="tel" autoComplete="tel" required maxLength="24" placeholder="+91 98765 43210" value={values.phone} onChange={update} error={errors.phone} /></div><Input label="Email for our reply" name="email" type="email" autoComplete="email" required maxLength="254" placeholder="you@example.com" value={values.email} onChange={update} error={errors.email} /></div><FormFeedback error={issue} /><button className="button button-primary button-wide" type="submit" disabled={busy || checking}>{booking?.enabled === true ? 'Review your celebration request' : 'Send celebration enquiry'} <ChevronRight size={17} /></button><p className="form-assurance"><Check size={15} />{booking?.enabled === true ? 'Your date is a request until our team confirms it with you.' : 'Your preferred date is an enquiry until the café team confirms it with you.'}</p></form></div>;

}

