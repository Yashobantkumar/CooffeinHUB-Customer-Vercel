# CaffeinHub customer panel

Responsive café and bakehouse website with Firestore-managed menu, cakes, gallery, café information and policies. The public menu reads the seller's Firestore collections directly; checkout uses Firebase callables. Additional workflows include customer cake reservation requests, celebration bookings, reviews, and contact enquiries through a standalone Node API with queued email notifications on Firebase Spark. Firebase Cloud Functions v2 remain an optional Blaze deployment. Set `VITE_API_ORIGIN` to the external API HTTPS origin to enable enquiries; see the Spark email launch checklist in the deployment guide.

## Start locally

```sh
npm install
npm run dev
```

The storefront reads the seller's live `products`, `cakes`, `categories`, and `announcements` from Firebase. Use the local emulators for sample data.

See [docs/deployment.md](docs/deployment.md) for Firebase Emulator Suite, Vercel, App Check, Cloudinary and Resend setup. See [docs/backend-contract.md](docs/backend-contract.md) for the shared customer/seller data model and callable endpoints.

Run `npm run lint`, `npm test`, `npm run test:rules`, `npm run test:integration`, `npm run test:checkout`, and `npm run build` before deployment. All local data and emulator tests use the `demo-caffeinhub` project.
