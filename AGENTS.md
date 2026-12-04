# CaffeinHub customer application

Keep the React customer app in `customer-panel`, Firebase Cloud Functions v2 in root `functions`, and portable contracts in `shared`. Never put private credentials in client source. Business data is seller-managed public Firestore content; sample fixtures are development-only. Orders and bookings are requests pending seller acceptance, with no customer accounts, carts, payment, custom-cake design, or public tracking.

Run lint, unit tests, production build, and available Firebase emulator checks after changes. Never use production customer data for development testing. Keep private submissions unreadable by public clients. Document deployment setup and verification limits accurately.
