import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { lazy } from 'react';
import PageLayout from '../components/layout/PageLayout.jsx';
const CheckoutPage = lazy(() => import('../pages/CheckoutPage.jsx'));
const HomePage = lazy(() => import('../pages/HomePage.jsx'));
const MenuPage = lazy(() => import('../pages/MenuPage.jsx'));
const ItemDetailsPage = lazy(() => import('../pages/ItemDetailsPage.jsx'));
const CategoryCakeOrderPage = lazy(() => import('../pages/CategoryCakeOrderPage.jsx'));
const CakesPage = lazy(() => import('../pages/CakesPage.jsx'));
const CakeDetailsPage = lazy(() => import('../pages/CakeDetailsPage.jsx'));
const CakeOrderPage = lazy(() => import('../pages/CakeOrderPage.jsx'));
const CakeOrderSummaryPage = lazy(() => import('../pages/CakeOrderSummaryPage.jsx'));
const CakeOrderSuccessPage = lazy(() => import('../pages/CakeOrderSuccessPage.jsx'));
const BookingPage = lazy(() => import('../pages/BookingPage.jsx'));
const BirthdayBookingPage = lazy(() => import('../pages/BirthdayBookingPage.jsx'));
const PartyBookingPage = lazy(() => import('../pages/PartyBookingPage.jsx'));
const BookingSummaryPage = lazy(() => import('../pages/BookingSummaryPage.jsx'));
const BookingSuccessPage = lazy(() => import('../pages/BookingSuccessPage.jsx'));
const GalleryPage = lazy(() => import('../pages/GalleryPage.jsx'));
const ReviewsPage = lazy(() => import('../pages/ReviewsPage.jsx'));
const WriteReviewPage = lazy(() => import('../pages/WriteReviewPage.jsx'));
const ReviewSuccessPage = lazy(() => import('../pages/ReviewSuccessPage.jsx'));
const ContactPage = lazy(() => import('../pages/ContactPage.jsx'));
const AboutPage = lazy(() => import('../pages/AboutPage.jsx'));
const SearchPage = lazy(() => import('../pages/SearchPage.jsx'));
const PolicyPage = lazy(() => import('../pages/PolicyPage.jsx'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage.jsx'));

const router = createBrowserRouter([{ element: <PageLayout />, children: [
  { path: '/checkout', element: <CheckoutPage /> }, { path: '/', element: <HomePage /> }, { path: '/menu', element: <MenuPage /> },
  { path: '/menu/category/:slug', element: <MenuPage /> }, { path: '/menu/:slug/order', element: <CategoryCakeOrderPage /> }, { path: '/menu/:slug', element: <ItemDetailsPage /> },
  { path: '/cakes', element: <CakesPage /> }, { path: '/cakes/:slug/order', element: <CakeOrderPage /> },
  { path: '/cakes/:slug', element: <CakeDetailsPage /> }, { path: '/cake-order/summary', element: <CakeOrderSummaryPage /> },
  { path: '/cake-order/success', element: <CakeOrderSuccessPage /> }, { path: '/bookings', element: <BookingPage /> },
  { path: '/bookings/birthday', element: <BirthdayBookingPage /> }, { path: '/bookings/party', element: <PartyBookingPage /> },
  { path: '/booking/summary', element: <BookingSummaryPage /> }, { path: '/booking/success', element: <BookingSuccessPage /> },
  { path: '/gallery', element: <GalleryPage /> }, { path: '/reviews', element: <ReviewsPage /> },
  { path: '/reviews/all', element: <ReviewsPage /> },
  { path: '/reviews/write', element: <WriteReviewPage /> }, { path: '/reviews/success', element: <ReviewSuccessPage /> },
  { path: '/contact', element: <ContactPage /> }, { path: '/about', element: <AboutPage /> },
  { path: '/search', element: <SearchPage /> }, { path: '/privacy', element: <PolicyPage /> },
  { path: '/terms', element: <PolicyPage /> }, { path: '/cancellation', element: <PolicyPage /> },
  { path: '*', element: <NotFoundPage /> },
]}]);

export default function AppRoutes() { return <RouterProvider router={router} />; }
