import { createContext, useContext, useState } from 'react';
import Button from '../components/common/Button.jsx';
import { useToast } from './ToastContext.jsx';

const Cart = createContext(null);
const storageKey = 'caffeinhub.guest-cart.v1';
const fresh = lines => ({ lines, requestId: crypto.randomUUID() });

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(storageKey));
      if (Array.isArray(stored?.lines) && stored.requestId) return stored;
    } catch { /* Storage may be disabled. */ }
    return fresh([]);
  });
  function save(next) {
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep the cart in memory. */ }
    setCart(next);
  }
  function quantity(item, value) {
    const lines = cart.lines.filter(line => !(line.id === item.id && line.type === item.type));
    if (value > 0) lines.push({ id: item.id, type: item.type, name: item.name, pricePaise: item.pricePaise, quantity: Math.min(20, value) });
    save(fresh(lines));
  }
  return <Cart.Provider value={{ cart, save, quantity, fresh }}>{children}</Cart.Provider>;
}
export const useCart = () => useContext(Cart);

export function AddToCart({ item }) {
  const { cart, quantity } = useCart();
  const { notify } = useToast();
  const count = cart.lines.find(line => line.type === item.type && line.id === item.id)?.quantity || 0;
  return <Button disabled={!item.available || count >= 20} onClick={() => {
    quantity(item, count + 1);
    notify(item.name + ' added to cart');
  }}>Add to cart</Button>;
}
