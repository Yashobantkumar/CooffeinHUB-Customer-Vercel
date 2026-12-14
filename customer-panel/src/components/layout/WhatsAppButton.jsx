import { useCafe } from '../../context/CafeContext.jsx';

const DEFAULT_WHATSAPP_NUMBER = '+91 78490 03258';

function whatsappNumber(cafe) {
  const configured = cafe?.whatsappPhone || cafe?.phone || DEFAULT_WHATSAPP_NUMBER;
  return String(configured).replace(/\D/g, '');
}

export default function WhatsAppButton() {
  const { cafe } = useCafe();
  const number = whatsappNumber(cafe);

  return (
    <a
      className="whatsapp-button"
      href={`https://wa.me/${number}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with CoffeineHub on WhatsApp"
      title="Chat with us on WhatsApp"
    >
      <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <path fill="none" stroke="currentColor" strokeWidth="2.1" d="M16 3.5a12.2 12.2 0 0 0-10.4 18.6l-1.2 5.1 5.2-1.3A12.2 12.2 0 1 0 16 3.5Z" />
        <path fill="currentColor" d="M12.1 9.3c-.3-.7-.7-.7-1-.7h-.8c-.3 0-.7.1-1.1.5-.4.4-1.4 1.4-1.4 3.3s1.4 3.8 1.6 4.1c.2.3 2.7 4.3 6.6 5.8 3.2 1.2 3.9 1 4.6.9.7-.1 2.2-.9 2.5-1.8.3-.9.3-1.6.2-1.8-.1-.2-.4-.3-.8-.5l-2.4-1.2c-.3-.1-.6-.2-.8.2-.2.4-1 1.2-1.2 1.5-.2.2-.4.3-.8.1-.4-.2-1.7-.6-3.2-2-1.2-1.1-2-2.4-2.2-2.8-.2-.4 0-.6.2-.8.2-.2.4-.4.6-.7.2-.2.2-.4.4-.7.1-.3.1-.5 0-.7l-1-2.4Z" />
      </svg>
    </a>
  );
}
