import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Coffee, Wheat, Heart, MapPin, CakeSlice, Star } from 'lucide-react';
import { useCafe } from '../context/CafeContext.jsx';
import OptimizedImage from '../components/common/OptimizedImage.jsx';
import Button from '../components/common/Button.jsx';
import FeaturedItems from '../components/home/FeaturedItems.jsx';
import SEOHead from '../components/seo/SEOHead.jsx';
import StructuredData from '../components/seo/StructuredData.jsx';
import { celebrationImage, storyImage, spaceImage } from '../utils/cafeImages.js';
import { getPublicReviews } from '../services/workflows.js';
import { RatingCard } from './ReviewsPage.jsx';

export default function HomePage() {
  const { cafe, categories, ratingSummary } = useCafe();
  const publishedRating = ratingSummary?.enabled === true && ratingSummary?.published === true && Number(ratingSummary.rating ?? ratingSummary.average) > 0;
  const ratingValue = Number(ratingSummary?.rating ?? ratingSummary?.average);
  const [reviewSummary, setReviewSummary] = useState({ reviews: [], total: 0, average: 0 });
  const [reviewsError, setReviewsError] = useState(false);
  useEffect(() => {
    let active = true;
    getPublicReviews().then((summary) => { if (active) setReviewSummary(summary); })
      .catch(() => { if (active) setReviewsError(true); });
    return () => { active = false; };
  }, []);
  const displayedRating = reviewSummary.total ? reviewSummary.average : (publishedRating ? ratingValue : 0);
  const displayedCount = reviewSummary.total || (publishedRating ? Number(ratingSummary?.count || 0) : 0);
  const title = cafe.heroTitle || 'Welcome to CoffeineHub';
  const heroImage = { url: '/images/caffeinhub-hero.webp', alt: 'CoffeineHub café and tea stall illuminated at night' };
  return <><SEOHead title="Good coffee, fresh bakes & warm moments" description={cafe.description} /><StructuredData cafe={cafe} /><div className="container home-page"><section className="hero"><div className="hero-copy"><div className="eyebrow"><span className="tiny-line" />{cafe.heroEyebrow || cafe.tagline || 'ARTISAN CAFÉ & BAKEHOUSE'}</div><h1>{title.split('\n').map((line, i) => <span key={line} className={i === 1 ? 'serif-italic' : ''}>{line}</span>)}</h1><p>{cafe.heroSubtitle || cafe.description}</p><div className="hero-actions"><Button to="/menu"><Coffee size={17} />Explore our menu</Button><Button to="/contact" variant="outline"><MapPin size={16} />Plan a visit</Button></div></div><div className="hero-image"><OptimizedImage image={heroImage} eager /><div className="hero-image-note"><Wheat size={22} strokeWidth={1.2} /><span>Made by hand.<br /><strong>Served with heart.</strong></span></div><span className="image-corner-label">YOUR DAILY DOSE OF HAPPY</span></div></section><div className="values-strip"><span><Coffee size={18} />Thoughtfully brewed</span><span><Wheat size={18} />Fresh from the oven</span><span><Heart size={18} />A little more heart</span></div><FeaturedItems /><section className="celebration-feature"><div className="celebration-photo"><OptimizedImage image={celebrationImage} /><span className="photo-label">BIG DAYS. LITTLE DETAILS.</span></div><div className="celebration-copy"><div className="eyebrow"><CakeSlice size={16} /> MADE FOR YOUR MOMENTS</div><h2>Every celebration<br />deserves a little sweet.</h2><p>Handcrafted cakes, fresh from our bakehouse. Find something special for the people who make your world a little brighter.</p><Button to="/cakes">Find your celebration cake</Button><Link to="/bookings" className="text-link">Make memories at our café <span aria-hidden="true">↗</span></Link></div></section><section className="story-section section-block"><div className="story-copy"><div className="eyebrow">{cafe.storyEyebrow || 'OUR STORY'}</div><h2>{cafe.storyTitle || 'A place to feel at home.'}</h2><p>{cafe.storyText || cafe.description}</p><Link className="text-link" to="/about">A little more about us <span aria-hidden="true">↗</span></Link><div className="handwritten">Coffee. Comfort. Community.</div></div><OptimizedImage image={storyImage} /></section><section className="space-section section-block"><div className="section-title-row"><div><div className="eyebrow">STAY A LITTLE LONGER</div><h2>A cozy corner, just for you.</h2></div><Button to="/gallery" variant="outline">Take a look inside</Button></div><div className="space-photo"><OptimizedImage image={spaceImage} /><div className="space-overlay"><span>Find your favourite seat.</span><Link to="/contact"><MapPin size={17} />Come on over</Link></div></div></section>{categories.length > 0 && <nav className="category-links" aria-label="Menu categories">{categories.map(category => <Link key={category.id} to={`/menu/category/${category.slug || category.id}`}>{category.name}<span>↗</span></Link>)}</nav>}<section className="home-rating"><div className="eyebrow">LITTLE MOMENTS, KIND WORDS</div><h2>Enjoyed your visit?</h2>{displayedRating > 0 ? <><div className="rating-stars" aria-label={`Average customer rating ${displayedRating} out of 5`}><Star fill="currentColor" /> <strong>{displayedRating.toFixed(1)}</strong><span>/ 5</span></div><p>{displayedCount} accepted {displayedCount === 1 ? 'rating' : 'ratings'}</p></> : <p>We’d love to hear what you thought. Share a rating and a few words with our team.</p>}{reviewsError && <p className="rating-load-error" role="status">Customer ratings are temporarily unavailable. Please try again shortly.</p>}{reviewSummary.reviews.length > 0 && <div className="home-review-grid">{reviewSummary.reviews.slice(0, 3).map(review => <RatingCard key={review.reference} review={review} />)}</div>}{reviewSummary.reviews.length > 0 && <Link to="/reviews/all" className="home-show-all">Show all ratings <span aria-hidden="true">↗</span></Link>}<Link className="button button-primary home-rating-cta" to="/reviews/write"><Star size={16} />Give a rating</Link><p className="home-rating-note">Customer ratings appear here after the café team accepts them. Your email stays private.</p></section></div></>;
}

