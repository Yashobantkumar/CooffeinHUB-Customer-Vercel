# Shared CaffeinHub backend contract

The customer and future seller applications use one Firebase project and Firestore database. The standalone Node API uses the callable protocol. Business dates and times are interpreted in `Asia/Kolkata` (UTC+05:30). Amounts are integer INR paise.

## Guest storefront contract

The customer storefront subscribes in real time to the seller-managed public projection in `publicMenu`, reads `categories`, and subscribes to published `announcements`. Each public menu document represents a seller listing and includes `source` (`products` or `cakes`), `itemId`, `name`, numeric `price` in INR or integer `pricePaise`, and integer `quantity` (or `stockQuantity`). Optional public display fields include description, category, image and cake options. Rules allow seller writes and bounded public reads while rejecting undeclared fields. Keep private seller data and customer submissions in separate documents/collections. Checkout requests still use the `submitGuestOrder` callable; showing the catalogue does not require that callable to be deployed.

The customer adapts seller fields as follows: product/cake `name`, optional `description`, `price` in INR (or `pricePaise`), `isAvailable`, `categoryId` (or `category`), and `imageUrl` (or `image`). A cake may also provide the customer cake-detail fields such as `slug`, `variants`, and `preparationHours`. Categories provide `name`. Announcements use `published == true` and `displayOrder` as in the public content model. Product and cake Firestore queries are bounded to 100 and filter by `isAvailable == true`.

Firestore rules apply to whole documents: a browser read receives every field in a matching document. Therefore, documents in publicly readable seller collections must contain only data safe for customers to see. Keep supplier costs, exact private inventory, seller notes, credentials, and customer submissions in separate seller-only documents/collections. The customer app ID is the `Cafe-website` Firebase web app; the seller app uses `Cafe-seller-panel`. Both apps can access the same project/database, subject to Firestore rules and App Check.

The checkout sends a request ID, name, phone, pickup/delivery choice, delivery address when applicable, quoted total in paise and item lines with type, ID, quantity and quoted unit price. The transaction reads the catalogue, checks stock, and computes prices. A changed quote returns fresh line prices and total for explicit confirmation. An accepted request atomically writes the order, decrements tracked stock and records the result in a private idempotency document. The reference is the saved document ID.

The current mapping puts a cake-only cart in `cakeOrders` and a product or mixed cart in `orders`. Each checkout creates one document. It contains `customerName`, `customerPhone`, `orderType` (pickup or delivery), optional `deliveryAddress`, `status: "pending"`, server `createdAt`, `totalAmount` in rupees and `items`. Each line contains `productId` or `cakeId`, name, quantity, and numeric `unitPrice` in rupees. This mapping was tested against the supplied schema. The actual seller reader, creation triggers, and existing order fixtures were unavailable. Verify field names, price units and collection routing with the seller source. If the seller already deducts stock on creation, reconcile inventory ownership before release to avoid a second deduction.

## Public read model

The customer reads menu items from seller `products` and `cakes`; `gallery` and `announcements` are published public content with `published: true` and bounded queries. `categories` are seller-maintained public labels. Never place customer or internal supplier information in any collection readable by the public. Seller uploads store `{url,publicId,alt}`, where `url` is the HTTPS delivery URL returned by Cloudinary. Older references containing only `publicId` and `alt` still render using the configured cloud name.

Only settings documents `cafe`, `booking`, `ratingSummary`, and `policies` are public. Their schemas are enforced in Firestore rules. All other settings, including future integrations, remain private. `cafe` contains public name, branding, contact details, images, social links, openingHours, specialDates, manualStatus and closureDates. Weekly openingHours keys are `mon` through `sun`, each `{open:'08:00',close:'22:00',closed:false}`. Overnight intervals are supported. `specialDates` replaces a weekly interval on that calendar date. `manualStatus` is `'auto'|'open'|'closed'` or `{status,until}` with an ISO expiry. A manual open status affects the live badge; it does not waive booking hours or closure dates.

`booking`: `{enabled,leadHours,maxGuests,blockedDates:[],slots:[{id,label,start,end,capacity}],advanceDays}`. Capacity means confirmed **guests** per date/slot, not count of reservations. Pending requests do not reserve capacity. Slot start/end are 24-hour times; an overnight slot ends the following day. A booking must fit a cafe opening interval.

Cake documents include `variants:[{id,label,weightKg,flavour,eggless,pricePaise,available}]`, `preparationHours`, `published`, `available`, `name`, `description`, image and display fields. A variant is bookable only when explicitly `available:true`; the cake must be published and not explicitly unavailable.

### Listing cake options

Create an unpublished cake document without a `variants` field. During listing, the seller provides the weight in kilograms, egg type, unit price in paise, availability and stable ID for each option. The seller panel saves the complete list with the authenticated callable, then publishes the cake. Repeat the same call to edit the options. Use a new option ID when changing the weight or egg type.

```js
await httpsCallableFromURL(functions, new URL('/api/saveCakeVariants', apiOrigin).href)({
  cakeId,
  variants: [{ id: 'one-kg-eggless', weightKg: 1, eggless: true, pricePaise: 120000, available: true }]
});
```

## Seller image uploads

Save the draft content document first. In the seller panel, pass the file selected by the seller to the shared browser helper, using the Functions instance for the authenticated seller. Production requires App Check and the Firebase Auth claim `seller: true`.

```js
import { uploadSellerImage } from './shared/upload-seller-image.js';

await uploadSellerImage(functions, {
  collection: 'cakes', id: cakeId, file: fileInput.files[0], alt: 'Chocolate cake',
}, apiOrigin);
```

The `uploadSellerImage` callable accepts `{collection,id,field?,alt?,base64}`. It uploads JPEG, PNG or WebP files up to 5 MiB to Cloudinary, then updates only the selected Firestore field. The return value is the saved image reference. Use `image` (default) or `images` for public content collections. For `settings/cafe`, use `logo`, `logoImage`, `heroImage`, `storyImage`, `celebrationImage`, `spaceImage`, or `banners`. The two list fields append references. Publish the draft through the usual seller workflow after its images are ready.

Retries of the same file reuse its Cloudinary public ID. If the document changed during upload, reload it before retrying. Replacing or removing a reference leaves the old asset in Cloudinary, where another document may still use it.

## Callable endpoints

Use the Firebase callable SDK with httpsCallableFromURL and the API origin followed by /api/ and the endpoint name. Production requires Firebase App Check. No customer authentication is needed. All mutations require a fresh random `requestId` (use `crypto.randomUUID()`, 16–128 URL-safe characters). Retain it across network retries for the identical submission; create a new key after editing a submitted payload. Idempotency records persist until explicitly removed by a documented retention policy.

| Function | Payload in addition to requestId | Result |
|---|---|---|
| submitCakeOrder | name,email,phone,cakeId,variantId,quantity,date,time,message?,instructions?,expectedTotalPaise | `{reference,status:'pending'}` |
| submitBooking | name,email,phone,eventType ('birthday' or 'party'),date,timeSlot (slot id),guests,requirements? | `{reference,status:'pending'}` |
| submitReview | name,email,rating (integer 1–5),feedback? | `{reference,status:'pending'}` |
| submitContactMessage | name,email,phone?,message | `{reference,status:'pending'}` |
| getBookingAvailability | date (YYYY-MM-DD), no requestId | `{date,timezone,slots:[{id,label,start,end,available,remaining}]}` |
| confirmBooking | bookingId (private Firestore doc id), requestId; authenticated seller only | `{reference,status:'confirmed'}` |

Dates are ISO calendar dates, times `HH:mm`. Validation failures use `invalid-argument` with `details.fieldErrors`. A changed cake price produces `failed-precondition` with `details.updatedTotalPaise`; the client must show that total and obtain a new deliberate submit, using a new requestId. `resource-exhausted` denotes capacity or abuse limits. `failed-precondition` also covers disabled booking, unavailable products, and blocked dates. No public order lookup exists.

## Private records and seller integration

`cakeOrders`, `bookings`, `reviews`, `contactMessages` contain customer PII and are unreadable by public clients. Seller accounts require a trusted Admin-issued custom claim `seller:true`; never let users grant their own claim. Sellers may read these collections. All customer creation and booking status mutation happens through trusted functions. `confirmBooking` re-reads the booking, public settings and shared `bookingCapacities` counter in a transaction, adds guest count only once, and atomically queues the confirmation email. Do not directly edit capacity counters or booking status from a future seller panel. Cancellation/rescheduling must be implemented as a new transaction that releases/moves capacity; it is intentionally not exposed by direct Firestore writes.

`idempotencyKeys`, `rateLimits`, `bookingCapacities`, `emailJobs`, and `emailLogs` are private server-managed collections. Sellers may inspect email job status but cannot mutate jobs directly. Customer submissions atomically persist the record, its idempotency result and email jobs. An email failure cannot erase a request. References identify enquiries and are not confirmation or tracking credentials.

## Email operation and deployment

Set private API host environment variables `RESEND_API_KEY`, `OWNER_EMAIL`, `SENDER_EMAIL`; use a verified sender domain in production. Set the functions parameter `EMAIL_MODE=live` only after checking these secrets and the production recipient policy. Default `EMAIL_MODE=local` records rendered messages privately without sending. `EMAIL_MODE=test` requires `TEST_RECIPIENT` and redirects every delivery there; `onboarding@resend.dev` is allowed only in test mode. The emulator always uses the local adapter regardless of mode.

Persistent emailJobs are created with deterministic document IDs and processed by the running Node service at startup and on a five-minute retry loop. Jobs acquire a transaction lease; expired leases are reclaimed. Provider requests are persisted before sending so retries keep identical payloads and Resend idempotency keys. Retry delays are bounded, and jobs stop in `failed` after eight attempts or 23 hours, before provider idempotency expires. Operators must investigate failed/uncertain deliveries before manually creating any replacement job. Email logs contain status metadata only; rendered local messages remain in the private job for inspection.

Enable Firestore App Check enforcement separately in Firebase console; callable enforcement does not secure Firestore by itself. The Node worker deletes expired rate-limit records. Managed TTL requires billing and is omitted on Spark. Review retention and deletion of customer records, email jobs, idempotency records and logs before launch. Deploy rules and indexes before enabling public traffic. Use emulator project `demo-caffeinhub` for all automated local integration tests.
