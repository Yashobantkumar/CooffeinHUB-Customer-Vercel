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

Set the Firebase web configuration, site origin, App Check site key, and Cloudinary cloud name in Vercel project environment variables for the customer panel. Firebase browser configuration and the Cloudinary delivery cloud name are public identifiers. Never put Cloudinary API secrets, Resend API keys, admin credentials, or test addresses in a `VITE_` variable.

### Optional Blaze deployment: Firebase Cloud Functions v2

For Blaze only, set `VITE_FIREBASE_PLAN=blaze` and leave `VITE_API_ORIGIN` empty to use named Firebase callables in `asia-south1`. Spark defaults to the external API and reports that online enquiries are unavailable until its origin is configured. A static frontend has no `/api` handlers; deploying only the frontend cannot enable submissions.

The configured entry point `functions/src/storefront.js` exports the request callables plus `processEmailJob` and `retryEmailJobs`. Deploy those functions with the existing storefront functions using the Firebase project deployment process (Cloud Functions deployment requires a billing-enabled project). Production calls require the registered App Check site key and allowed frontend domain.

Before deploying email workers, configure Firebase secrets `RESEND_API_KEY`, `OWNER_EMAIL`, and `SENDER_EMAIL`. Set the Functions parameter `EMAIL_MODE=live` and use a Resend-verified sender for real delivery. For controlled verification use `EMAIL_MODE=test` and `TEST_RECIPIENT`; default `local` mode records jobs without sending email. Never expose these settings in `VITE_` variables. Contact and booking requests queue an owner notification and customer acknowledgement; ratings queue an owner notification. Bookings stay pending until seller acceptance.

Publish `settings/booking` with `published: true`, `enabled: true`, valid time slots, capacities, lead hours and advance days, together with accurate `settings/cafe` hours. The Celebrations page subscribes to these seller settings and shows the form only when bookings are enabled. Do not insert sample settings in production.

For emulator tests, copy `functions/.env.example` to `functions/.env.local` with `EMAIL_MODE=local` and `functions/.secret.example` to `functions/.secret.local` using dummy values only. This avoids interactive parameter prompts and production secret lookups. Use `npm run emulators:checkout` for the default client transport; both Firestore and Functions are required. Local email jobs never send mail. The standalone API below is the Spark submission service selected by `VITE_API_ORIGIN`.

### Run the API on Spark

The following setup applies to the separate booking, review, and contact API. Keep the production rules under the seller project?s existing deployment process. The API lives on a separate always-running Node 22 host. Configure an HTTPS origin, install dependencies with `npm ci` at the repository root, and run `npm run start:api` under the host's process supervisor. It listens on `PORT` (default 8080). The static Vercel build alone serves only the frontend.

On the API host set `GOOGLE_CLOUD_PROJECT` to the same project as the browser. Supply Google Application Default Credentials through workload identity or a secret-mounted service account file referenced by `GOOGLE_APPLICATION_CREDENTIALS`. Grant the runtime service account Firestore data access (roles/datastore.user). Keep credentials outside the checkout and frontend environment. Terminate TLS at the host's ingress. Set `TRUST_PROXY` to the trusted ingress IP or CIDR if the ingress supplies client IP addresses.

Set `VITE_API_ORIGIN` in the customer build to the API's HTTPS origin, and rebuild the frontend. On Spark, leaving this variable empty disables submission with a clear unavailable message; it never falls back to Firebase Functions. Register the frontend domain for App Check and enable Firestore App Check enforcement. Production callable routes verify App Check tokens and seller-only routes verify Firebase Auth seller claims.

Set `EMAIL_MODE=live`, `RESEND_API_KEY`, `OWNER_EMAIL` and a verified `SENDER_EMAIL` on the API host for delivery. Use `EMAIL_MODE=test` with a controlled `TEST_RECIPIENT` for testing. Production startup requires explicit test or live mode and all email settings; local mode is restricted to the emulator API. The running API processes queued jobs at startup and every five minutes and removes expired rate counters in bounded batches. Monitor Firestore's Spark quotas and the API host's separate availability and pricing.

The seller panel must publish documents to the collections and settings in [the shared backend contract](backend-contract.md). Public content queries require `published == true`, a limit no higher than 100, and display order. Public settings are restricted to café, booking availability, the selected rating summary, and published policy content. Customer submissions are private server records and cannot be read or written directly from browsers.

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

The rules and integration suites launch Firebase emulators and use only the `demo-caffeinhub` project. Before launch, the business owner must publish accurate contact information, hours, pricing, booking settings, privacy terms, and cancellation terms. Configure real Cloudinary delivery references and the production App Check keys. No live Firestore writes, real customer email sends, or hosting deployment were performed during local development.

Submission-fix verification: lint, unit tests, production build, Firestore rules and backend/callable emulator tests were exercised with demo data. The emulator used the host Node 24 runtime instead of the configured deployment runtime Node 22. Real email delivery, production App Check, and the scheduled retry trigger require deployment verification; local email processing does not contact Resend.
The browser-style JSDOM checkout/form suite was attempted but failed because its Firestore listener connections timed out; UI end-to-end verification remains outstanding. Direct callable submission and private email-worker processing passed in the Functions emulator.


### Seller gallery and listed cake compatibility

The seller gallery preview publishes `gallery` documents with `published: true`, `imageUrl` (or legacy `url`), title and category. The customer normalizes these URL fields into its image component format and keeps the published-only query. Legacy photos without `published: true` must be explicitly published in the seller panel; no private documents are exposed as a fallback. Gallery permission and connection errors are now shown on Our space.

`publicMenu` rules require each seller projection to include a name, price and nonnegative integer quantity (or `stockQuantity`). The customer uses the published quantity for stock-gated cake-category ordering. Listed cakes can use the listed price without invented weight or egg options when no variants are supplied. Submission still reads the original product/cake and rechecks current price and stock before saving a pending request. Existing preparation-time and opening-hour requirements still apply.

The Celebrations page renders the enquiry form even without enabled booking settings. This path queues a contact enquiry containing the occasion, preferred date, guest count and notes. It does not reserve a slot or confirm availability.

The Functions build copies the shared cake contract into `functions/shared` because Firebase packages only the functions directory. The production build, unit-test prehook, and Firebase predeploy hook perform this copy.


### Spark email launch checklist

Both Visit us and Celebrations use the shared request transport. A frontend-only deployment cannot receive these requests or send email. Firebase Functions and the Trigger Email extension require Blaze; use the existing standalone Node API while retaining Spark Firestore.

1. Provision a continuously running external Node 22 process with HTTPS. Build with `npm ci` and `npm run build --workspace @caffeinhub/functions`; start with `npm run start:api`. Sleeping/serverless hosts do not reliably run the five-minute email retry loop. Hosting and email provider quotas/pricing are separate from Firebase Spark.
2. Set host environment values from `functions/.env.spark.example` (the process does not automatically load that file). Mount credentials privately, configure App Check for the frontend domain, and configure trusted proxy addresses. `/healthz` checks process availability only, not Firestore access or delivery.
3. Set `VITE_FIREBASE_PLAN=spark`, `VITE_API_ORIGIN=https://your-api-host`, and `VITE_APP_CHECK_SITE_KEY` in the frontend build environment, then rebuild. Do not add `/api` to the origin.
4. Keep existing seller rules and merge required private collections/indexes through the seller deployment process. Browsers must not read or write contact messages, bookings, emailJobs, or emailLogs. The server validates, rate-limits and stores requests and email jobs transactionally, using request IDs to prevent duplicate submissions.
5. Start in `EMAIL_MODE=test` with a controlled inbox and synthetic submissions. Confirm the private request and both owner/customer email jobs. The worker checks at startup and every five minutes; provider failures retry with backoff. Test mode redirects every email to `TEST_RECIPIENT`.
6. After verifying the sender domain with Resend, set `EMAIL_MODE=live` and restart. Never put provider or service-account secrets in frontend variables. Monitor failed jobs, host uptime, provider limits and Spark Firestore usage. A successful form means the request was saved; email delivery is asynchronous. Celebration requests remain pending until seller acceptance.

This setup covers the enquiry/booking/review/cake-request transport. The separate guest checkout service still uses Firebase functions and is not made Spark-compatible by these settings. No production deployment, real email delivery, or production App Check verification is implied by local tests.

Spark transport change verification: lint, 17 root unit tests, 5 customer unit tests, and the production build passed. Rules, backend integration, and checkout emulator commands were attempted with demo-caffeinhub, but could not start because port 8080 was occupied (after redirecting the CLI config to the workspace to avoid a local permission error). These emulator checks remain unverified for this change. No live submissions or email sends were performed.

Cake-category navigation update: menu products whose category resolves to Cake/Cakes, plus cake listings with no category metadata, open cake details under /cakes/:id. Their Order action opens /cakes/:id/order and requires positive stock and availability. The public listing must include a safe numeric stock field for that control to activate. Production Firestore denies direct public reads from the seller's `products` and `cakes` collections, so do not broaden those rules to expose full seller documents; update the seller-owned public projection instead. Submission still uses the existing guest-order backend and is not enabled on Spark by this UI change.
