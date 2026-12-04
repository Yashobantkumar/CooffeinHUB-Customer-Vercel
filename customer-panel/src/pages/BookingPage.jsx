import BookingForm from '../components/bookings/BookingForm.jsx';

import { getCafeMap } from '../../../shared/cafe-map.js';

import { Link } from 'react-router-dom';

import { CalendarDays, CakeSlice, Clock3, Coffee, Heart, MapPin, Users, UtensilsCrossed } from 'lucide-react';

import { useCafe } from '../context/CafeContext.jsx';

import OptimizedImage from '../components/common/OptimizedImage.jsx';

import Button from '../components/common/Button.jsx';

import PageHeading from '../components/common/PageHeading.jsx';

import SEOHead from '../components/seo/SEOHead.jsx';
import { celebrationImage } from '../utils/cafeImages.js';

export default function BookingPage() { const { cafe, booking } = useCafe(); if (!booking?.enabled) return <div className="container booking-page"><SEOHead title="Celebrations" /><PageHeading eyebrow="CELEBRATE WITH US" title="Plan a little celebration.">Tell us what you have in mind and the café team will reply by email.</PageHeading><section className="section-block" id="celebration-request"><BookingForm embedded /></section></div>; return <div className="container booking-page"><SEOHead title="Birthday & Party Bookings" description="Make a little room for a big celebration with fresh cakes and thoughtful coffee." /><PageHeading eyebrow="CELEBRATE WITH US" title="A little space for your big moments.">{booking.description}</PageHeading><div className="event-tabs"><Link to="/bookings/birthday" className="event-tab selected"><Heart size={16} />Birthday celebration</Link><Link to="/bookings/party" className="event-tab"><Users size={16} />Gather with your people</Link><a href={getCafeMap(cafe).directions} className="event-tab"><MapPin size={16} />Our space</a></div><section className="booking-feature"><div className="booking-hero-image"><OptimizedImage image={celebrationImage} eager /><span className="photo-label">A COZY CORNER FOR YOUR PEOPLE</span></div><div className="booking-feature-copy"><div className="eyebrow">SOME THINGS ARE WORTH CELEBRATING</div><h2>Birthdays, togetherness, and sweet things in between.</h2><p>Let the details feel easy. We'll share the fresh bakes, pour something lovely, and help you make the room your own.</p><Button to="/bookings/birthday"><CalendarDays size={16} />Plan a birthday</Button></div></section><section className="section-block" id="celebration-request"><BookingForm embedded /></section><div className="amenity-grid">{(booking.amenities || ['A cozy corner', 'Fresh cake available', 'Room for your people', 'Thoughtful touches']).map((amenity, i) => { const Icon = [MapPin, CakeSlice, Users, Heart][i % 4]; return <div key={amenity}><Icon size={18} /><span>{amenity}</span></div>; })}</div><section className="booking-start section-block"><div><div className="eyebrow">YOUR LITTLE GATHERING</div><h2>Make it yours.</h2><p>Tell us what you’re celebrating and when. Our team will get back to you with the details.</p><div className="booking-callouts"><span><Clock3 />Requests are reviewed personally</span><span><Coffee />Fresh coffee, made with care</span></div></div><div className="booking-start-options"><Link to="/bookings/birthday"><Heart /><strong>Birthday</strong><span>Make their day a little sweeter.</span><span className="text-link">Plan your birthday <span>↗</span></span></Link><Link to="/bookings/party"><UtensilsCrossed /><strong>Party & gathering</strong><span>A cozy corner for your favourite people.</span><span className="text-link">Find a little space <span>↗</span></span></Link></div></section><section className="faq-section"><div className="eyebrow">A FEW LITTLE QUESTIONS</div><h2>Before your celebration.</h2>{booking.faqs?.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</section></div>; }

