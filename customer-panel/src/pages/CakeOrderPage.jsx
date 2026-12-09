import { cakeStock } from '../../../shared/cake-options.js';
import { availableCakeVariants, cakeOptionLabel } from '../utils/cakeOptions.js';
import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { CakeSlice, Check, ChevronRight, Leaf, CalendarDays, ArrowLeft, Phone } from 'lucide-react';
import { useDraft } from '../context/DraftContext.jsx';
import { useCafe } from '../context/CafeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatPrice } from '../utils/currency.js';
import { validateCakeOrder } from '../utils/validation.js';
import { validateCakeDate, businessDate, addDays } from '../utils/dateTime.js';
import Input from '../components/common/Input.jsx';
import Select from '../components/common/Select.jsx';
import FormFeedback from '../components/common/FormFeedback.jsx';
import SEOHead from '../components/seo/SEOHead.jsx';
import NotFoundPage from './NotFoundPage.jsx';
import CategoryCakeOrderPage from './CategoryCakeOrderPage.jsx';
import { cafeOwnerPhone } from '../config/cafeContact.js';
export default function CakeOrderPage() {
  const { slug } = useParams();
  const { cakes, loading } = useCafe();
  const cake = cakes.find(item => item.slug === slug || item.id === slug);
  if (loading) return <div className="container form-page"><p className="page-intro" role="status">Loading cake details…</p></div>;
  if (!cake) return <NotFoundPage />;
  if (cake.itemKind === 'category-cake') return <CategoryCakeOrderPage />;
  if (!availableCakeVariants(cake).length) return <Navigate to="/cakes" replace />;
  return <CakeOrderForm key={cake.id} cake={cake} />;
}

function CakeOrderForm({ cake }) {
  const { orderDraft, setOrderDraft } = useDraft();
  const { notify } = useToast();
  const navigate = useNavigate();
  const variants = availableCakeVariants(cake);
  const [values, setValues] = useState(() => orderDraft?.cakeId === cake.id ? orderDraft : { variantId: variants[0]?.id || '', quantity: '1', date: '', time: '', name: '', email: '', phone: '', message: '', instructions: '' });
  const [errors, setErrors] = useState({}); const [issue, setIssue] = useState(''); const [busy, setBusy] = useState(false);
  const variant = variants.find(item => item.id === values.variantId);
  const total = useMemo(() => Number(values.quantity) * (variant?.pricePaise || 0), [values.quantity, variant]);
  function update(e) { setValues(prev => ({ ...prev, [e.target.name]: e.target.value })); setErrors(prev => ({ ...prev, [e.target.name]: '' })); setIssue(''); }
  function next(e) { e.preventDefault(); const current = validateCakeOrder(values, cake); const dateError = validateCakeDate(values.date, values.time, cake.preparationHours); if (dateError) current.date = dateError; setErrors(current); if (Object.keys(current).length) { notify('Please check the highlighted details.', 'error'); return; } setBusy(true); try { setOrderDraft({ ...values, quantity: Number(values.quantity), cakeId: cake.id, cakeSlug: cake.slug || cake.id, cakeName: cake.name, cakeDescription: cake.description, cakeImage: cake.image, preparationHours: cake.preparationHours || 24, variant: { ...variant }, expectedTotalPaise: total }); navigate('/cake-order/summary'); } catch { setIssue('We could not save your details. Please try again.'); } finally { setBusy(false); } }
  return <div className="container form-page"><SEOHead title={`Reserve ${cake.name}`} noindex /><button className="back-link back-button" onClick={() => navigate('/cakes')}><ArrowLeft size={16} />Back to cakes</button><div className="eyebrow">CAKE RESERVATION · STEP 1 OF 2</div><h1>Order a cake</h1><p className="page-intro">Choose the details for your {cake.name}. Our team will be in touch to confirm.</p><form className="form-card order-form" onSubmit={next} noValidate><div className="order-form-contact"><a href={`tel:${cafeOwnerPhone.dial}`}><Phone size={18} /><span>Call the café<small>{cafeOwnerPhone.display}</small></span></a></div><section className="form-section"><h2><CakeSlice />Your cake</h2><div className="selected-cake-mini"><span>{cake.name}</span><span>Freshly baked with care</span></div><Select name="variantId" label="Cake weight, type and price" value={variant?.id || ''} onChange={update} required><option value="" disabled>{variants.length ? 'Select a cake option' : 'No options available'}</option>{variants.map(item => <option key={item.id} value={item.id}>{cakeOptionLabel(item)} · {formatPrice(item.pricePaise)}</option>)}</Select>{errors.variantId && <small className="field-error">{errors.variantId}</small>}<Input label="Quantity" name="quantity" type="number" min="1" max={Math.min(10, cakeStock(cake) ?? 10)} required value={values.quantity} onChange={update} error={errors.quantity} /><div className="price-preview"><span>Current total · {values.quantity} cake{values.quantity === '1' ? '' : 's'}</span><strong>{variant ? formatPrice(total) : 'Select an option'}</strong></div><p className="muted">Our team confirms your order and final price before anything is prepared.</p></section><section className="form-section"><h2><CalendarDays />When would you like it?</h2><div className="form-row"><Input label="Preferred delivery date" name="date" type="date" min={addDays(businessDate(), Math.ceil((cake.preparationHours || 24) / 24))} max={addDays(businessDate(), 60)} required value={values.date} onChange={update} error={errors.date} /><Input label="Preferred delivery time" name="time" type="time" required value={values.time} onChange={update} error={errors.time} /></div><Input label="Message on the cake" name="message" maxLength="100" placeholder="Happy birthday (Name)!" value={values.message} onChange={update} error={errors.message} hint="Optional · up to 100 characters" /><Input as="textarea" label="Anything else we should know?" name="instructions" maxLength="500" rows="3" placeholder="Add allergy information, delivery details or a note for the baker" value={values.instructions} onChange={update} error={errors.instructions} /></section><section className="form-section"><h2><Leaf />Your contact details</h2><div className="form-row"><Input label="Your name" name="name" autoComplete="name" maxLength="100" required value={values.name} onChange={update} error={errors.name} placeholder="Your name" /><Input label="Phone number" name="phone" type="tel" autoComplete="tel" maxLength="24" required value={values.phone} onChange={update} error={errors.phone} placeholder="+91 98765 43210" /></div><Input label="Email address" name="email" type="email" autoComplete="email" maxLength="254" required value={values.email} onChange={update} error={errors.email} placeholder="you@example.com" /></section><FormFeedback error={issue} /><button className="button button-primary button-wide" type="submit" disabled={busy || cake.available === false || !variant}>Review your cake reservation <ChevronRight size={17} /></button><p className="form-assurance"><Check size={15} />A reservation request is confirmed personally by our bakehouse.</p></form></div>;
}
