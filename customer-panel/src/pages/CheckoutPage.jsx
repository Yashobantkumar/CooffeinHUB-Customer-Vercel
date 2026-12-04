import { useRef, useState } from 'react';
import { useCart } from '../context/CartContext.jsx';
import { guestCall } from '../services/guestOrders.js';
import { formatPrice } from '../utils/currency.js';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import PageHeading from '../components/common/PageHeading.jsx';

export default function CheckoutPage() {
  const { cart, quantity, save, fresh } = useCart();
  const [reference, setReference] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [form, setForm] = useState({ customerName: '', phone: '', address: '', orderType: 'pickup' });
  const total = cart.lines.reduce((sum, line) => sum + line.pricePaise * line.quantity, 0);
  function field(key) {
    return { value: form[key], onChange: event => setForm({ ...form, [key]: event.target.value }) };
  }
  async function submit(event) {
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setMessage('');
    try {
      const { reference } = await guestCall('submitGuestOrder', {
        ...form, address: form.orderType === 'delivery' ? form.address : '', requestId: cart.requestId,
        expectedTotalPaise: total, items: cart.lines.map(({ id, type, quantity, pricePaise }) => ({ id, type, quantity, expectedUnitPaise: pricePaise })),
      });
      setReference(reference);
      save(fresh([]));
    } catch (error) {
      if (Array.isArray(error.details?.prices)) {
        save(fresh(cart.lines.map(line => {
          const price = error.details.prices.find(p => p.id === line.id && p.type === line.type);
          return { ...line, pricePaise: price.pricePaise };
        })));
        setMessage('Prices changed. Review the new total of ' + formatPrice(error.details.updatedTotalPaise) + ' and submit again to confirm.');
      } else {
        setMessage(error.code === 'functions/failed-precondition' || error.code === 'functions/invalid-argument' ? error.message : 'We could not confirm your order. Your cart is saved. Retry with the same details.');
      }
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return <div className="container detail-page">
    <PageHeading title={reference ? 'Order received' : 'Your cart'} />
    {reference ? <p role="status">Your order is pending seller acceptance. Reference <strong>{reference}</strong></p> :
      !cart.lines.length ? <p>Your cart is empty.</p> :
      <form className="form-card" onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend>Review your order</legend>
          {cart.lines.map(line => <div className="section-title-row" key={line.type + line.id}>
            <div><strong>{line.name}</strong><p>{formatPrice(line.pricePaise)} each</p></div>
            <div><Button variant="outline" aria-label={'Decrease ' + line.name} onClick={() => quantity(line, line.quantity - 1)}>−</Button>
              {' '}{line.quantity}{' '}<Button variant="outline" aria-label={'Increase ' + line.name} disabled={line.quantity >= 20} onClick={() => quantity(line, line.quantity + 1)}>+</Button></div>
          </div>)}
          <p><strong>Total {formatPrice(total)}</strong></p>
          <Input label="Name" required autoComplete="name" maxLength={100} {...field('customerName')} />
          <Input label="Mobile number" required type="tel" autoComplete="tel" {...field('phone')} />
          <Input label="Fulfilment" as="select" {...field('orderType')}><option value="pickup">Pickup at the café</option><option value="delivery">Delivery</option></Input>
          {form.orderType === 'delivery' && <Input label="Delivery address" required autoComplete="street-address" maxLength={500} {...field('address')} />}
          {message && <p role="alert">{message}</p>}
          <Button type="submit">{busy ? 'Submitting…' : 'Submit order request'}</Button>
        </fieldset>
      </form>}
    <Button to="/menu" variant="outline">Back to menu</Button>
  </div>;
}
