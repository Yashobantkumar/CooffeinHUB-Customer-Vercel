import { CartProvider } from './context/CartContext.jsx';
import { CafeProvider } from './context/CafeContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { DraftProvider } from './context/DraftContext.jsx';
import ErrorBoundary from './components/common/ErrorBoundary.jsx';
import AppRoutes from './routes/AppRoutes.jsx';

export default function App() { return <ErrorBoundary><CafeProvider><DraftProvider><ToastProvider><CartProvider><AppRoutes /></CartProvider></ToastProvider></DraftProvider></CafeProvider></ErrorBoundary>; }
