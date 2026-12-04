# CaffeinHub customer panel

Responsive café and bakehouse website with Firestore-managed menu, cakes, gallery, café information and policies. The public menu reads the seller's Firestore collections directly; checkout uses Firebase callables. Additional workflows include customer cake reservation requests, celebration bookings, reviews, and contact enquiries through Firebase Cloud Functions v2 with queued email notifications (or an explicitly configured standalone Node API).

## Start locally

```sh
npm install
npm run dev
```

The storefront reads the seller's live `products`, `cakes`, `categories`, and `announcements` from Firebase. Use the local emulators for sample data.

See [docs/deployment.md](docs/deployment.md) for Firebase Emulator Suite, Vercel, App Check, Cloudinary and Resend setup. See [docs/backend-contract.md](docs/backend-contract.md) for the shared customer/seller data model and callable endpoints.

Run `npm run lint`, `npm test`, `npm run test:rules`, `npm run test:integration`, `npm run test:checkout`, and `npm run build` before deployment. All local data and emulator tests use the `demo-caffeinhub` project.
