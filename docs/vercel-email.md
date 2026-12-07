# Formspree notifications on Vercel (Firebase Spark)

Customer submissions continue to be validated and stored in private Firestore collections by the Vercel serverless API. The API uses Firebase Admin credentials only on the server, verifies Firebase App Check, applies the existing request validation, idempotency and rate limits, then posts one seller notification to Formspree. Firestore remains the source of truth; notification failure never changes a successful submission response.

## Vercel configuration

Keep the existing project settings: project `cooffein-hub-customer`, framework Vite, root directory `customer-panel`, production branch `main`, and output directory `dist`. `customer-panel/vercel.json` maps same-origin `/api/*` routes to the Node function. The build copies the shared server modules and builds the frontend.

Set these server-side Production and Preview environment variables in Vercel (never use a `VITE_` prefix):

| Variable | Purpose |
| --- | --- |
| `GOOGLE_CLOUD_PROJECT` | Firebase project ID |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Dedicated service account client email |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Service account private key; store as a protected multiline value |
| `FORMSPREE_ENDPOINT` | `https://formspree.io/f/xvkrozbj` |
| `OWNER_EMAIL` | Verified seller email; used as Formspree's required email/reply-to value when a guest cake order has no customer email |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Keep only if existing seller image routes use them |

Retain the existing public `VITE_FIREBASE_*`, `VITE_APP_CHECK_SITE_KEY`, and site/SEO variables. No `VITE_API_ORIGIN` is required because the API is same-origin. Do not configure Firebase Functions for this Spark deployment. Firestore Admin access does not require upgrading Firebase to Blaze.

Create a dedicated least-privilege Firebase service account with Firestore access required by the API. Store its credentials only in Vercel's protected environment settings. Do not commit downloaded JSON credentials or put Admin values in browser variables. Verify Vercel includes source files outside the configured root directory, as the API imports the shared `functions` modules.

## Notification behavior

The API creates one private notification job atomically alongside each supported request, then sends a single standard JSON POST to Formspree. Subjects are fixed by submission type. The validated customer email is passed in Formspree's supported `email` field for reply-to handling. Guest cake-only checkouts do not collect email, so `OWNER_EMAIL` supplies Formspree's required email field for those notifications. The receiver is selected in the Formspree dashboard and is never configured in application code. Only supported non-empty fields are sent.

Contact enquiries, bookings, cake orders and reviews each use the same endpoint. Cake-only checkout requests notify the seller even when the customer did not provide an email. Booking requests remain pending until seller acceptance. The existing on-page success acknowledgement remains available. Formspree's free plan does not support the previous automatic customer acknowledgement or booking-confirmation messages; these outbound messages are disabled. A seller confirmation updates Firestore only.

A Formspree rejection, quota response, timeout or network uncertainty is recorded separately in the private `emailJobs` record and does not discard the Firestore submission. No automatic retry is performed: a timeout can mean Formspree accepted the request, so retrying can create duplicate notifications and consume quota. An uncertain job requires operator review before any manual repeat send. Existing historical email records are retained and never replayed automatically.

The free plan provides 50 shared monthly submissions across all notification types. Quota exhaustion does not disable submissions or seller dashboard access. Formspree keeps its own submission archive; review that archive and its privacy/retention settings as part of the business's privacy practices. Basic owner notifications use Formspree's default workflow and templates; no paid HTTP API, autoresponder, custom sender domain, or plugin is required.

## Change the notification receiver

1. Open Formspree → Account → Linked Emails.
2. Remove the old receiver if needed to fit the free-plan limit.
3. Add and verify the new email address.
4. Open Forms → CaffeinHub Customer Notifications → Workflow.
5. Click the settings icon beside the Email action.
6. Select the newly verified address and save.
7. Submit one controlled synthetic test notification and verify delivery.

The endpoint stays `https://formspree.io/f/xvkrozbj`; changing the receiver does not require a code change or redeployment.

## Local verification

Use only `demo-caffeinhub` and Firebase emulators. Configure `FORMSPREE_ENDPOINT` to the example endpoint only for a mocked/injected fetch test; ordinary emulator tests must not contact Formspree. Automated tests should inject a fake `fetch` implementation. For real delivery, submit clearly synthetic data from a controlled non-production deployment and account for one free-plan submission. Never use production customer records as test data.

Run `npm run lint`, `npm test`, `npm run build`, `npm run test:rules`, `npm run test:integration`, and `npm run test:checkout`. Emulator availability, App Check, Firebase Admin IAM, Vercel routing and actual inbox delivery need separate verification; report only checks actually completed.

## Deployment and plan constraints

Push a reviewed migration branch to the configured GitHub repository and allow Vercel Preview CI to build it. Test all four synthetic workflows and inspect private Firestore records before merging through the repository's required review/branch protection process. Production deploys only after the verified merge to `main` and occur through Vercel CI/CD.

The current Vercel Hobby plan is restricted to personal, non-commercial use. This café's commercial production use requires an eligible Vercel plan independently of Firebase Spark. Resolve that hosting restriction before commercial production release. No Firebase billing upgrade is required or part of this migration.
