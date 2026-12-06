# Local setup and deployment

The customer site is a Vite React app in `customer-panel/`. The Firebase Cloud Functions v2 source (in functions/), Firestore rules, and indexes live at the repository root. Use the root npm workspaces so the shared demo data stays in one place.

## Spark plan: connect and inspect the menu without deploying

The customer site listens to seller-maintained `publicMenu` projection documents, `categories`, and published `announcements`. Each `publicMenu` record carries its source listing ID, product name, price and quantity, plus safe display fields. The Firestore rules in this repository let sellers publish/update/delete validated menu projections and let visitors read them with bounded collection queries. Keep supplier details, credentials, customer submissions and other seller-only fields in separate private documents/collections; Firestore returns every field in a readable document. Deploy these rules to the same Firebase project used by both apps to make the rule change permanent. Review existing rules before deployment and preserve unrelated seller-owned access policies.

1. In Firebase Console, verify the seller app and customer app use project `cafe-website-8507d`, then deploy the reviewed `firestore.rules` from this repository. Ensure the seller app writes menu projections to `publicMenu` with `source`, `itemId`, `name`, `price` or `pricePaise`, and integer `quantity` (or `stockQuantity`). Keep seller-only fields in separate private documents because public Firestore reads return every field.
2. Register the `Cafe-website` app with App Check if enforcement is enabled. Set the customer site's `VITE_APP_CHECK_SITE_KEY` to its public site key. Keep the existing `Cafe-website` app ID; the seller app uses its own web app registration.
3. Run the customer site locally and open `/menu` and `/cakes`. If rules deny public reads, the live subscription reports a load error; validate locally using the emulator rules and demo data.

On Spark, this step checks the public menu only. Checkout and other v2 callable workflows require their functions to be available; they are not deployed as part of this connection check. This procedure makes no production changes and does not require a plan upgrade.

### Exercise checkout locally

Start `npm run emulators:checkout`. In another PowerShell terminal at the repository root run:

```powershell
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
npm run seed
$env:VITE_USE_EMULATORS = "true"
$env:VITE_FIREBASE_PROJECT_ID = "demo-caffeinhub"
npm run dev
```

Visit `/menu`, add a product and a cake, and submit from `/checkout`. Functions use port 5002, leaving port 5001 available for the standalone local API. Stop the emulators before running `npm run test:checkout`, which starts a fresh instance for its fixtures.

## Local preview

Install Node.js 22.12 or later and Java for the Firebase Emulator Suite. At the repository root:

```sh
npm install
npm run dev
```

To exercise Firebase callable functions, start the local emulators in one terminal and seed them in another:

```sh
npm run emulators:checkout
# In a second terminal (PowerShell)
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
npm run seed
```

Copy `customer-panel/.env.example` to `customer-panel/.env.local`, set the matching public Firebase web configuration, set `VITE_USE_EMULATORS=true`, and use a `demo-*` project id. The client connects only to loopback emulator ports. The seed script refuses any configuration that is not a running local emulator under a `demo-*` project.

## Public content and private secrets

Set the Firebase web configuration, site origin, App Check site key, and Cloudinary cloud name in Vercel project environment variables for the customer panel. Firebase browser configuration and the Cloudinary delivery cloud name are public identifiers. Never put Cloudinary API secrets, Firebase Admin credentials, or private values in a `VITE_` variable.

### Formspree notifications on Vercel with Firebase Spark

Use [the Formspree deployment guide](vercel-email.md). Keep the existing customer-panel Vercel root and use same-origin `/api/*` routes. Configure server-only Firebase Admin credentials and `FORMSPREE_ENDPOINT=https://formspree.io/f/xvkrozbj` in Vercel. Do not deploy Firebase Cloud Functions or upgrade Firebase to Blaze. Customer submissions are saved to Firestore before a notification is attempted; failed or uncertain notifications do not lose submissions and are not retried automatically. The free plan allows 50 shared submissions per month and does not provide the prior customer acknowledgement or booking-confirmation emails. Bookings remain pending until seller acceptance.

For local emulator tests, use the `demo-caffeinhub` project. Formspree calls must be mocked in automated tests. See the guide for receiver changes, notification limits, Vercel setup, and manual production verification.
## Seller image upload setup

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` in the API host's secret environment. The seller app passes the API origin to the shared helper. Use a dedicated test Cloudinary environment for local upload tests.

## Vercel build and SEO output

Import the customer repository in Vercel and set the root directory to `customer-panel/`. The included Vercel configuration runs `npm run build` and publishes `customer-panel/dist`. The build creates static per-route HTML for café routes and seller menu/cake records, metadata, sitemap, robots file, and safe structured data. Configured storefront builds may fetch public menu data at build time; use only customer-safe Firestore fields and App Check configuration.

Set `VITE_SITE_URL` to the verified production origin. When Firestore App Check is enforced at build time, configure a narrowly scoped debug token in Firebase App Check and store it only in the build environment as `SEO_APP_CHECK_DEBUG_TOKEN`. It is exchanged for a short-lived token during prerendering and is never included in browser assets. Do not use a service account key for static content generation.

Preview and unconfigured builds are marked `noindex`. The generated `seo-report.json` states the content source and lists the generated routes. Review it before production deployment. Fix any missing settings or unpublished data in the seller panel and rebuild. Reloading the menu fetches current seller data; regenerate the static HTML at the next deployment to refresh search-engine snapshots.

For private Vercel previews, keep `VITE_NOINDEX=true` and confirm the preview access controls before sharing. Submit the production `sitemap.xml` in Search Console after the verified domain is ready. Analytics is disabled until a visitor opts in and a `VITE_GA_MEASUREMENT_ID` is supplied.

## Checks

```sh
npm run lint
npm test
npm run test:rules
npm run test:integration
npm run test:checkout
npm run build
```

The rules and integration suites use only the `demo-caffeinhub` project. Before launch, the business owner must publish accurate contact information, hours, pricing, booking settings, privacy terms, and cancellation terms. Configure real Cloudinary delivery references and production App Check keys. Never use production customer records for local verification.


### Seller gallery and listed cake compatibility

The seller gallery preview publishes `gallery` documents with `published: true`, `imageUrl` (or legacy `url`), title and category. The customer normalizes these URL fields into its image component format and keeps the published-only query. Legacy photos without `published: true` must be explicitly published in the seller panel; no private documents are exposed as a fallback. Gallery permission and connection errors are now shown on Our space.

`publicMenu` rules require each seller projection to include a name, price and nonnegative integer quantity (or `stockQuantity`). The customer uses the published quantity for stock-gated cake-category ordering. Listed cakes can use the listed price without invented weight or egg options when no variants are supplied. Submission still reads the original product/cake and rechecks current price and stock before saving a pending request. Existing preparation-time and opening-hour requirements still apply.

The Celebrations page renders the enquiry form even without enabled booking settings. This path stores a contact enquiry containing the occasion, preferred date, guest count and notes. It does not reserve a slot or confirm availability.

The Functions build copies the shared cake contract into `functions/shared` because Firebase packages only the functions directory. The production build, unit-test prehook, and Firebase predeploy hook perform this copy.




### Cake-category navigation

Menu products whose seller category resolves to Cake/Cakes, plus cake listings without category metadata, open cake details under `/cakes/:id`. Their Order action opens `/cakes/:id/order` and requires positive stock and availability. The public listing must include a safe numeric stock field for that control to activate. Production Firestore denies direct public reads from the seller's `products` and `cakes` collections, so keep using seller-owned public projections. Cake submissions recheck seller stock and pricing on the server.

### Formspree launch checklist

Follow [the Formspree deployment guide](vercel-email.md) for environment variables, safe synthetic verification, receiver changes, and free-plan limitations. Deploy through the existing GitHub-to-Vercel CI/CD flow only after Preview verification. Automated tests should mock Formspree; live delivery checks use synthetic submissions only.
