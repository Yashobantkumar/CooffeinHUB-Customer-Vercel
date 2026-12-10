// Public policy copy shown when the seller has not published policy documents
// in Firestore. Live seller-published policies continue to take precedence.
export const DEFAULT_POLICIES = {
  privacy: {
    title: 'Privacy policy',
    updatedAt: '09-12-2026',
    body: `CaffeineHub respects your privacy. This policy explains how information submitted through our website is handled.

When you send a contact enquiry, cake order request, celebration booking request, or customer review, we collect the details you provide, which may include your name, email address, phone number, request details, and message.

We use these details to respond to enquiries, discuss and manage order or booking requests, review feedback, and operate and improve our services. A request is not confirmed until the café team contacts you and accepts it.

Form submissions are processed by our form service provider, Formspree, and relevant request information is made available to the café team. We do not sell your personal information. Reviews are published only after the café team accepts them; your email address is not displayed with a public review.

Please do not include payment card details or other sensitive personal information in a form. Information is retained as needed to handle your request, maintain business records, and meet applicable requirements. You can ask us to correct or delete information you submitted, subject to any recordkeeping obligations.

For privacy questions or requests, contact CaffeineHub at +91 78490 03258.`
  },
  terms: {
    title: 'Terms & conditions',
    updatedAt: '09-12-2026',
    body: `By using the CaffeineHub website, you agree to these terms. Website content, menu items, prices, images, and availability may change. Please confirm current details with the café.

Cake orders and celebration bookings submitted through this website are requests only. They are not accepted orders or confirmed reservations until the café team contacts you and confirms availability, details, price, and any applicable payment or deposit requirements.

No payment is collected through this website. Any payment or deposit arrangements will be communicated directly by the café when confirming a request. Please tell the café directly about allergies or dietary requirements so the team can discuss ingredients and suitability.

When submitting a customer review, you confirm that it reflects your own experience and does not contain unlawful content or another person’s private information. Reviews may be reviewed before publication, and only reviews accepted by the café team will appear publicly.

Do not use the website to submit false, unlawful, harmful, or misleading content, disrupt the service, or attempt unauthorized access. Third-party services linked from or used by the website are subject to their own terms. For questions, contact CaffeineHub at +91 78490 03258.`
  },
  cancellation: {
    title: 'Cancellation policy',
    updatedAt: '09-12-2026',
    body: `A cake order or celebration booking request is not confirmed until the café team contacts you and confirms the details.

To change or cancel a confirmed cake order or booking, contact CaffeineHub as soon as possible at +91 78490 03258. Include your name and any order, booking, or reference details provided.

Whether a change or cancellation can be accepted depends on availability, timing, and preparation already completed. The café team will explain any applicable deposit, refund, or cancellation conditions when confirming your request. Custom or already-prepared items may not be cancellable or refundable.

A cancellation message is a request; it does not take effect until the café confirms it. No payment is collected through this website.`
  }
};
