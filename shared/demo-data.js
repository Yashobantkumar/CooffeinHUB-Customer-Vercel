import { cafePinUrl } from './cafe-map.js';

// Illustrative content for local development and explicit design previews only.
// Never publish this dataset as real café information, photography, or reviews.
const photo = (id, alt) => ({ url: `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=85`, alt });
const images = {
  coffee: photo('photo-1509042239860-f550ce710b93', 'Illustrative latte with delicate foam art'),
  chai: photo('photo-1544787219-7f47ccb76574', 'Illustrative freshly brewed tea'),
  croissant: photo('photo-1555507036-ab1f4038808a', 'Illustrative golden, flaky butter croissants'),
  matcha: photo('photo-1515823064-d6e0c04616a7', 'Illustrative green matcha latte'),
  avocado: photo('photo-1525351484163-7529414344d8', 'Illustrative breakfast toast with fresh greens'),
  chocolate: photo('photo-1578985545062-69928b1d9587', 'Illustrative chocolate celebration cake'),
  pistachio: photo('photo-1488477181946-6428a0291777', 'Illustrative layered patisserie dessert'),
  berry: photo('photo-1464305795204-6f5bbfc7fb81', 'Illustrative berry celebration cake'),
  cafe: photo('photo-1554118811-1e0d58224f24', 'Illustrative warm café interior with wooden tables'),
  space: photo('photo-1559925393-8be0ec4767c8', 'Illustrative cozy café space filled with warm light'),
  story: photo('photo-1442512595331-e89e73853f31', 'Illustrative freshly prepared artisan coffee'),
  celebration: photo('photo-1511795409834-ef04bbd61622', 'Illustrative intimate celebration table'),
};

const variant = (id, label, weightKg, flavour, pricePaise, eggless = true) => ({ id, label, weightKg, flavour, eggless, pricePaise, available: true });

export const demoData = {
  cafe: {
    published: true,
    name: 'CoffeineHub',
    tagline: 'Artisan café & bakehouse',
    description: 'Good coffee, fresh bakes & warm moments.',
    heroTitle: 'A little pause.\nA lot of heart.',
    heroSubtitle: 'Slow mornings, thoughtfully brewed coffee, and something fresh from the oven. Your cozy corner is waiting.',
    address: 'Coffeinehub, Madanpur, in front of Sanatan Harichandan Degree College',
    locality: 'Bhubaneswar', region: 'Odisha', postalCode: '752054', country: 'IN',
    phone: '', email: 'hello@example.com',
    mapsUrl: cafePinUrl,
    socials: {},
    cloudName: '',
    heroImage: images.coffee,
    storyImage: images.story,
    celebrationImage: images.celebration,
    spaceImage: images.cafe,
    storyTitle: 'Good things take a little time.',
    storyText: 'A familiar corner. The comforting sound of a coffee grinder. The first warm bite of something made by hand. This is our idea of a good day — and the feeling we hope you take home.',
    storyEyebrow: 'Our little story',
    heroEyebrow: 'Freshly brewed. Lovingly baked.',
    footerTagline: 'Warm bread & slow brewed coffees.',
    established: 2021,
    amenities: ['Freshly baked daily', 'A cozy corner', 'Made with care'],
    demoNotice: 'Design preview: sample café information, prices, ratings, and illustrative stock photography.',
  },
  categories: [
    { id: 'drinks', slug: 'drinks', name: 'Drinks', description: 'Slow sips, warm conversations.', published: true, displayOrder: 1, image: images.coffee },
    { id: 'bakes-food', slug: 'bakes-food', name: 'Bakes & Food', description: 'A little comfort, fresh from the oven.', published: true, displayOrder: 2, image: images.croissant },
    { id: 'cakes', slug: 'cakes', name: 'Cakes', description: 'Make the everyday a little sweeter.', published: true, displayOrder: 3, image: images.berry },
  ],
  menuItems: [
    { id: 'caffeinhub-latte', slug: 'caffeinhub-latte', name: 'CoffeineHub Latte', description: 'Fresh double espresso with silky steamed milk.', longDescription: 'Our comforting house latte pairs a full-bodied espresso with a smooth layer of steamed milk. Take a moment and make yourself at home.', categoryId: 'drinks', image: images.coffee, pricePaise: 18000, tags: ['House blend', 'Hot / Iced'], dietary: ['Vegetarian'], featured: true, available: true, published: true, displayOrder: 1 },
    { id: 'masala-chai', slug: 'masala-chai', name: 'Masala Chai', description: 'Warm slow-brewed tea infused with cardamom and spices.', categoryId: 'drinks', image: images.chai, pricePaise: 12000, tags: ['Whole spices', 'Spiced'], dietary: ['Vegetarian'], featured: true, available: true, published: true, displayOrder: 2 },
    { id: 'matcha-latte', slug: 'matcha-latte', name: 'Matcha Latte', description: 'Whisked ceremonial-grade Japanese tea with oat milk.', categoryId: 'drinks', image: images.matcha, pricePaise: 23000, tags: ['Single origin', 'Pure leaf'], dietary: ['Vegan'], featured: false, available: true, published: true, displayOrder: 3 },
    { id: 'butter-croissant', slug: 'butter-croissant', name: 'Butter Croissant', description: 'Golden flaky French butter morning pastry.', categoryId: 'bakes-food', image: images.croissant, pricePaise: 19000, tags: ['Baked fresh', 'Artisan'], dietary: ['Vegetarian'], featured: true, available: true, published: true, displayOrder: 4 },
    { id: 'avocado-toast', slug: 'avocado-toast', name: 'Avocado Toast', description: 'Hand-sliced avocado, whipped feta & seeds on country toast.', categoryId: 'bakes-food', image: images.avocado, pricePaise: 26000, tags: ['Sourdough', 'Savory'], dietary: ['Vegetarian'], featured: true, available: true, published: true, displayOrder: 5 },
    { id: 'dark-chocolate', slug: 'dark-chocolate', name: 'Dark Chocolate', description: 'Decadent Belgian ganache layer slice.', categoryId: 'cakes', image: images.chocolate, pricePaise: 22000, tags: ['70% cocoa', 'Per slice'], dietary: ['Eggless'], featured: false, available: true, published: true, displayOrder: 6 },
    { id: 'pistachio-rose', slug: 'pistachio-rose', name: 'Pistachio Rose', description: 'French pistachio mousse with delicate floral jelly.', categoryId: 'cakes', image: images.pistachio, pricePaise: 25000, tags: ['Popular', 'Special'], dietary: ['Vegetarian'], featured: false, available: false, published: true, displayOrder: 7 },
    { id: 'fresh-berry-cake', slug: 'fresh-berry-cake', name: 'Fresh Berry Cake', description: 'Feather-light vanilla sponge loaded with fresh berries.', categoryId: 'cakes', image: images.berry, pricePaise: 120000, tags: ['Whole cake', 'Serves 6'], dietary: ['Eggless'], featured: false, available: true, published: true, displayOrder: 8 },
  ],
  cakes: [
    { id: 'berry-naked-cake', slug: 'berry-naked-cake', name: 'Handcrafted Berry Naked Cake', description: 'Fluffy sponge layered with vanilla whipped cream & garden-fresh forest berries.', image: images.berry, badge: 'Bestseller', flavour: 'Vanilla & wild berry', preparationHours: 24, featured: true, available: true, published: true, displayOrder: 1, variants: [variant('berry-1kg-eggless', '1.0 kg', 1, 'Madagascar vanilla & berry', 120000), variant('berry-1-5kg-eggless', '1.5 kg', 1.5, 'Madagascar vanilla & berry', 180000), variant('berry-2kg-standard', '2.0 kg', 2, 'Madagascar vanilla & berry', 240000, false)] },
    { id: 'belgian-chocolate-ganache', slug: 'belgian-chocolate-ganache', name: 'Belgian Dark Chocolate Ganache', description: 'Velvety 70% dark Belgian cocoa ganache infused with roasted espresso bean scent.', image: images.chocolate, badge: 'Chocolate lovers', flavour: '70% cocoa', preparationHours: 24, featured: true, available: true, published: true, displayOrder: 2, variants: [variant('chocolate-1kg-eggless', '1.0 kg', 1, 'Belgian dark chocolate', 140000), variant('chocolate-1-5kg-standard', '1.5 kg', 1.5, 'Belgian dark chocolate', 210000, false), variant('chocolate-2kg-eggless', '2.0 kg', 2, 'Belgian dark chocolate', 280000)] },
    { id: 'botanical-celebration', slug: 'botanical-celebration', name: 'Botanical Celebration Tier Cake', description: 'Handcrafted two-tier centrepiece with palette-knife buttercream & seasonal blooms.', image: images.berry, badge: 'Special events', flavour: 'Floral / celebration', preparationHours: 48, featured: true, available: true, published: true, displayOrder: 3, variants: [variant('botanical-2kg-eggless', '2.0 kg · 2 tiers', 2, 'Vanilla bean', 250000), variant('botanical-3kg-standard', '3.0 kg · 2 tiers', 3, 'Vanilla bean', 370000, false)] },
  ],
  gallery: [
    { id: 'the-cozy-corner', title: 'Your cozy corner', category: 'The space', image: images.cafe, published: true, displayOrder: 1 },
    { id: 'fresh-from-oven', title: 'Fresh from the oven', category: 'The bakehouse', image: images.croissant, published: true, displayOrder: 2 },
    { id: 'slow-mornings', title: 'Made for slow mornings', category: 'Coffee moments', image: images.coffee, published: true, displayOrder: 3 },
    { id: 'little-celebrations', title: 'Little celebrations', category: 'Celebrations', image: images.celebration, published: true, displayOrder: 4 },
    { id: 'something-sweet', title: 'Something sweet', category: 'The bakehouse', image: images.berry, published: true, displayOrder: 5 },
    { id: 'stay-a-while', title: 'Stay a little while', category: 'The space', image: images.space, published: true, displayOrder: 6 },
  ],
  announcements: [{ id: 'fresh-bakes', title: 'Fresh from the hearth', message: 'Freshly baked batches come out of the oven at 8:30 AM & 3:30 PM daily.', published: true, displayOrder: 1 }],
  booking: {
    published: true, enabled: true, leadHours: 24, maxGuests: 25, blockedDates: [], advanceDays: 90,
    title: 'A little space for your big moments.',
    description: 'Birthdays, catch-ups, and everything worth celebrating. We bring the fresh bakes, warm coffee, and thoughtful little details.',
    amenities: ['Private cozy corner', 'Fresh cake available', 'Up to 25 guests', 'Thoughtful little details'],
    slots: [
      { id: 'brunch', label: 'Brunch · 11 AM – 1 PM', start: '11:00', end: '13:00', capacity: 25 },
      { id: 'afternoon', label: 'Afternoon · 2 PM – 5 PM', start: '14:00', end: '17:00', capacity: 25 },
      { id: 'high-tea', label: 'High tea · 6 PM – 8 PM', start: '18:00', end: '20:00', capacity: 25 },
    ],
    faqs: [
      { question: 'Can we bring our own décor or music?', answer: 'Tell us what you have in mind in your booking request. Our team will discuss the available options before confirming your celebration.' },
      { question: 'How many days in advance should we book?', answer: 'A little planning makes room for lovely details. Request your preferred date at least 24 hours ahead; larger celebrations may need more preparation.' },
    ],
  },
  ratingSummary: { published: true, enabled: true, rating: 4.9, average: 4.9, count: 42, label: 'Selected customer rating', description: 'Illustrative rating for the design preview only.' },
  policies: {
    published: true,
    privacy: { title: 'Privacy policy', updatedAt: '09-12-2026', body: 'CaffeineHub respects your privacy. This policy explains how information submitted through our website is handled.\n\nWhen you send a contact enquiry, cake order request, celebration booking request, or customer review, we collect the details you provide, which may include your name, email address, phone number, request details, and message.\n\nWe use these details to respond to enquiries, discuss and manage order or booking requests, review feedback, and operate and improve our services. A request is not confirmed until the café team contacts you and accepts it.\n\nForm submissions are processed by our form service provider, Formspree, and relevant request information is made available to the café team. We do not sell your personal information. Reviews are published only after the café team accepts them; your email address is not displayed with a public review.\n\nPlease do not include payment card details or other sensitive personal information in a form. Information is retained as needed to handle your request, maintain business records, and meet applicable requirements. You can ask us to correct or delete information you submitted, subject to any recordkeeping obligations.\n\nFor privacy questions or requests, contact CaffeineHub at +91 78490 03258.' },
    terms: { title: 'Terms & conditions', updatedAt: '09-12-2026', body: 'By using the CaffeineHub website, you agree to these terms. Website content, menu items, prices, images, and availability may change. Please confirm current details with the café.\n\nCake orders and celebration bookings submitted through this website are requests only. They are not accepted orders or confirmed reservations until the café team contacts you and confirms availability, details, price, and any applicable payment or deposit requirements.\n\nNo payment is collected through this website. Any payment or deposit arrangements will be communicated directly by the café when confirming a request. Please tell the café directly about allergies or dietary requirements so the team can discuss ingredients and suitability.\n\nWhen submitting a customer review, you confirm that it reflects your own experience and does not contain unlawful content or another person’s private information. Reviews may be reviewed before publication, and only reviews accepted by the café team will appear publicly.\n\nDo not use the website to submit false, unlawful, harmful, or misleading content, disrupt the service, or attempt unauthorized access. Third-party services linked from or used by the website are subject to their own terms. For questions, contact CaffeineHub at +91 78490 03258.' },
    cancellation: { title: 'Cancellation policy', updatedAt: '09-12-2026', body: 'A cake order or celebration booking request is not confirmed until the café team contacts you and confirms the details.\n\nTo change or cancel a confirmed cake order or booking, contact CaffeineHub as soon as possible at +91 78490 03258. Include your name and any order, booking, or reference details provided.\n\nWhether a change or cancellation can be accepted depends on availability, timing, and preparation already completed. The café team will explain any applicable deposit, refund, or cancellation conditions when confirming your request. Custom or already-prepared items may not be cancellable or refundable.\n\nA cancellation message is a request; it does not take effect until the café confirms it. No payment is collected through this website.' },
  },
};

export default demoData;

