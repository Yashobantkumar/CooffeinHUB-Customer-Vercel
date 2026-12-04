import { Navigate } from 'react-router-dom';
import { Check, Heart } from 'lucide-react';
import { useDraft } from '../context/DraftContext.jsx';
import Button from '../components/common/Button.jsx';
import SEOHead from '../components/seo/SEOHead.jsx';
export default function ReviewSuccessPage() { const { lastSubmission } = useDraft(); if (!lastSubmission || lastSubmission.kind !== 'review') return <Navigate to="/reviews" replace />; return <main className="container success-page"><SEOHead title="Thank you for your note" noindex /><span className="success-icon"><Check /></span><div className="eyebrow">A MOMENT WORTH KEEPING</div><h1>Thank you for sharing a little love.</h1><p>Thanks, {lastSubmission.name}. Your note is with our team for review. We appreciate you taking the time.</p><div className="success-notice"><Heart />Customer ratings are reviewed by the café team before any changes are made to the featured score.</div><Button to="/">Back to the café</Button></main>; }
