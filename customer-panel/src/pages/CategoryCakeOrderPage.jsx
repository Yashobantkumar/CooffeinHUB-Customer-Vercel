import { useRef, useState } from 'react';
import { maxOrderableCakeQuantity } from '../../../shared/cake-category.js';
import { Navigate, Link, useParams } from 'react-router-dom';
import { ArrowLeft, CakeSlice, Check, Phone } from 'lucide-react';
import { useCafe } from '../context/CafeContext.jsx';
import { guestCall } from '../services/guestOrders.js';
import { formatPrice } from '../utils/currency.js';
import Input from '../components/common/Input.jsx';
import Select from '../components/common/Select.jsx';
import FormFeedback from '../components/common/FormFeedback.jsx';
import SEOHead from '../components/seo/SEOHead.jsx';
import { cafeOwnerPhone } from '../config/cafeContact.js';

export default function CategoryCakeOrderPage() {
  const { slug } = useParams();
  const { cakes, loading } = useCafe();
  const cake = cakes.find(item => item.itemKind === 'category-cake' && (item.slug === slug || item.id === slug));
  const request = useRef(null);
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [orderType, setOrderType] = useState('pickup');
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const [reference, setReference] = useState('');

  if (loading) return <div className="container form-page"><p role="status">Loading cake details…</p></div>;
  if (!cake) return <Navigate to="/cakes" replace />;
  const stock = cake.stockQuantity;
  if (!Number.isSafeInteger(stock) || stock < 1 || cake.available === false) {
    return <Navigate to={`/cakes/${encodeURIComponent(cake.slug || cake.id)}`} replace />;
  }

  const maxOrderQuantity = maxOrderableCakeQuantity(stock);
  const quantityNumber = Math.min(quantity, maxOrderQuantity);
  const total = cake.pricePaise * quantityNumber;
  async function submit(event) {
    event.preventDefault();
    setIssue('');
    if (!Number.isInteger(quantityNumber) || quantityNumber < 1 || quantityNumber > maxOrderQuantity) {
      setIssue(`Choose a quantity from 1 to ${maxOrderQuantity}.`);
      return;
    }
    setBusy(true);
    try {
      const payload = { customerName: name.trim(), email: email.trim(), phone: phone.trim(),
        orderType, ...(orderType === 'delivery' && { address: address.trim() }), expectedTotalPaise: total,
        items: [{ id: cake.id, type: 'product', quantity: quantityNumber, expectedUnitPaise: cake.pricePaise }],
      };
      const fingerprint = JSON.stringify(payload);
      if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, id: crypto.randomUUID() };
      const result = await guestCall('submitGuestOrder', { ...payload, requestId: request.current.id });
      setReference(result.reference);
    } catch (error) {
      setIssue(error.code === 'functions/failed-precondition' || error.code === 'functions/invalid-argument'
        ? error.message : 'We could not send your cake request. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (reference) return <div className="container form-page"><SEOHead title="Cake order request received" noindex /><div className="eyebrow">REQUEST RECEIVED</div><h1>Thank you, {name.trim()}.</h1><p className="page-intro">Your request for {cake.name} is pending until the seller confirms it.</p><p className="form-assurance"><Check size={16} />Request reference: {reference}</p><Link className="text-link" to="/menu">Back to the menu</Link></div>;

  return <div className="container form-page"><SEOHead title={`Order ${cake.name}`} noindex /><Link to={`/cakes/${encodeURIComponent(cake.slug || cake.id)}`} className="back-link"><ArrowLeft size={16} />Back to {cake.name}</Link><div className="eyebrow">CAKE ORDER REQUEST</div><h1>Order {cake.name}</h1><p className="page-intro">Send your request to the seller. Your order is pending until they confirm availability.</p><form className="form-card order-form" onSubmit={submit} noValidate><div className="order-form-contact"><a href={`tel:${cafeOwnerPhone.dial}`}><Phone size={18} /><span>Call the café<small>{cafeOwnerPhone.display}</small></span></a></div><section className="form-section"><h2><CakeSlice />Your cake</h2><div className="selected-cake-mini"><span>{cake.name}</span><span>{stock} available</span></div><div className="quantity-control"><span id="cake-quantity-label">Quantity</span><div className="quantity-stepper" role="group" aria-labelledby="cake-quantity-label"><button type="button" aria-label="Decrease quantity" disabled={busy || quantityNumber <= 1} onClick={() => setQuantity(value => Math.max(1, Math.min(value, maxOrderQuantity) - 1))}>−</button><output aria-live="polite" aria-atomic="true">{quantityNumber}</output><button type="button" aria-label="Increase quantity" disabled={busy || quantityNumber >= maxOrderQuantity} onClick={() => setQuantity(value => Math.min(maxOrderQuantity, value + 1))}>+</button></div><small className="field-hint">Choose up to {maxOrderQuantity} per order (stock: {stock}).</small></div><div className="price-preview"><span>Order total</span><strong>{Number.isSafeInteger(total) && total >= 0 ? formatPrice(total) : 'Enter a valid quantity'}</strong></div></section><section className="form-section"><h2>Your contact details</h2><Input label="Your name" name="customerName" autoComplete="name" maxLength="100" required value={name} onChange={event => setName(event.target.value)} /><Input label="Email address" name="email" type="email" autoComplete="email" maxLength="254" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /><Input label="Phone number" name="phone" type="tel" autoComplete="tel" maxLength="24" required value={phone} onChange={event => setPhone(event.target.value)} placeholder="+91 98765 43210" /><Select label="Fulfilment method" name="orderType" value={orderType} onChange={event => setOrderType(event.target.value)}><option value="pickup">Pickup at the café</option><option value="delivery">Delivery</option></Select>{orderType === 'delivery' ? <Input as="textarea" label="Delivery address" name="address" autoComplete="street-address" maxLength="500" rows="3" required value={address} onChange={event => setAddress(event.target.value)} placeholder="House/building, street, area, city, PIN code" hint="The seller will use this address to confirm delivery availability." /> : <p className="muted">Pickup at the café. The seller will contact you to confirm the order.</p>}</section><FormFeedback error={issue} /><button className="button button-primary button-wide" type="submit" disabled={busy || !Number.isSafeInteger(total) || total < 0}>{busy ? 'Sending request…' : 'Send cake order request'}</button></form></div>;
}
