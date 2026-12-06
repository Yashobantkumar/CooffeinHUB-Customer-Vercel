# CaffeinHub customer panel

Responsive café and bakehouse website with seller-managed public Firestore content. Customer contact enquiries, celebration bookings, cake orders and reviews are validated and stored in private Firestore collections through same-origin Vercel Functions, with seller notifications sent through Formspree. Firebase remains on the Spark plan; no customer accounts, online payment or public tracking are introduced.

## Start locally

```sh
npm install
npm run dev
```

Use only the `demo-caffeinhub` Firebase emulators for sample data and automated workflows. Do not test with production customer data. See [docs/deployment.md](docs/deployment.md) for Firebase, Vercel and local verification setup, [docs/vercel-email.md](docs/vercel-email.md) for Formspree configuration and limitations, and [docs/backend-contract.md](docs/backend-contract.md) for the shared data contract.

Run `npm run lint`, `npm test`, `npm run test:rules`, `npm run test:integration`, `npm run test:checkout`, and `npm run build` before deployment. Formspree tests must use mocked requests; only controlled synthetic submissions should be used for actual delivery checks.
