import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, MessageCircleHeart, Star } from 'lucide-react';
import PageHeading from '../components/common/PageHeading.jsx';
import Button from '../components/common/Button.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import SEOHead from '../components/seo/SEOHead.jsx';
import { getPublicReviews } from '../services/workflows.js';

function dateLabel(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

export function RatingCard({ review }) {
  return <article className="customer-review-card">
    <div className="review-customer"><span className="review-avatar" aria-hidden="true">{review.name.slice(0, 1).toUpperCase()}</span><div><h3>{review.name}</h3><span>Customer</span></div></div>
    <div className="review-stars" aria-label={`${review.rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map((star) => <Star key={star} size={14} fill={star <= review.rating ? 'currentColor' : 'none'} />)}</div>
    <p className="review-message">{review.feedback || 'Shared a customer rating.'}</p>
    <div className="review-card-footer"><time>{dateLabel(review.createdAt)}</time><span title={`Reference: ${review.reference}`}>✓ Verified · {review.reference}</span></div>
  </article>;
}

export default function ReviewsPage() {
  const allRatings = useLocation().pathname.endsWith('/all');
  const [data, setData] = useState({ reviews: [], total: 0, average: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getPublicReviews().then((result) => { if (active) setData(result); })
      .catch(() => { if (active) setError('Customer ratings are unavailable right now. Please try again soon.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const rating = data.average;
  const total = data.total;

  return <div className="container reviews-page">
    <SEOHead title={allRatings ? 'All customer ratings' : 'Customer ratings'} description="Read customer ratings accepted by our café team." />
    <PageHeading eyebrow="KIND WORDS FROM OUR CORNER" title={allRatings ? 'A little love from our customers.' : 'A little love goes a long way.'}>{allRatings ? 'Every published rating is shared with care by our café team.' : 'We’re grateful for every visit, every kind word, and every shared moment.'}</PageHeading>
    <section className="rating-overview">
      <div className="rating-overview-copy"><div className="eyebrow">CUSTOMER REVIEWS</div><h2>Kind words, shared with us.</h2><p>Ratings and notes accepted by the café team.</p></div>
      <div className="rating-overview-score"><strong>{rating > 0 ? rating.toFixed(1) : '—'}</strong><div className="review-stars" aria-label={`${rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map((star) => <Star key={star} size={17} fill={star <= Math.round(rating) ? 'currentColor' : 'none'} />)}</div><small>Based on {total} {total === 1 ? 'rating' : 'ratings'}</small></div>
      <Button to="/reviews/write"><Star size={15} />Write a review</Button>
    </section>
    {error && <p className="rating-load-error" role="status">{error}</p>}
    {loading ? <p className="rating-loading" role="status">Loading accepted ratings…</p> : data.reviews.length ? <>
      <div className="customer-reviews-grid">{(allRatings ? data.reviews : data.reviews.slice(0, 3)).map((review) => <RatingCard key={review.reference} review={review} />)}</div>
      {!allRatings && data.reviews.length > 0 && <Link to="/reviews/all" className="show-all-reviews"><ArrowRight size={18} /><strong>Show all ratings</strong><span>Read what everyone is saying about us</span></Link>}
    </> : <EmptyState title="We’re saving a little space for your kind words">Once the café team accepts customer ratings, they’ll appear here.</EmptyState>}
    {allRatings && <Link className="text-link rating-back-link" to="/reviews">Back to customer ratings</Link>}
    <section className="review-invite"><MessageCircleHeart /><div><h2>Would you share a little note?</h2><p>Your feedback is reviewed by the café team before it appears here. Your email stays private.</p></div><Button to="/reviews/write">Leave a customer rating</Button></section>
    <p className="muted">Only ratings accepted by the café team are shown. Reference numbers are included to identify each accepted submission.</p>
  </div>;
}
