# Shared CaffeinHub backend contract

The customer and future seller applications use one Firebase project and Firestore database. The standalone Node API uses the callable protocol. Business dates and times are interpreted in `Asia/Kolkata` (UTC+05:30). Amounts are integer INR paise.

## Guest storefront contract

The customer storefront subscribes in real time to the seller-managed public projection in `publicMenu`, reads `categories`, and subscribes to published `announcements`. Each public menu document represents a seller listing and includes `source` (`products` or `cakes`), `itemId`, `name`, numeric `price` in INR or integer `pricePaise`, and integer `quantity` (or `stockQuantity`). Optional public display fields include description, category, image and cake options. Rules allow seller writes and bounded public reads while rejecting undeclared fields. Keep private seller data and customer submissions in separate documents/collections. Checkout requests still use the `submitGuestOrder` callable; showing the catalogue does not require that callable to be deployed.

The customer adapts seller fields as follows: product/cake `name`, optional `description`, `price` in INR (or `pricePaise`), `isAvailable`, `categoryId` (or `category`), and `imageUrl` (or `image`). A cake may also provide the customer cake-detail fields such as `slug`, `variants`, and `preparationHours`. Categories provide `name`. Announcements use `published == true` and `displayOrder` as in the public content model. Product and cake Firestore queries are bounded to 100 and filter by `isAvailable == true`.

Cake products may store `weightGrams` on the available seller product while the `publicMenu` price projection omits it. The customer subscribes to at most 100 available products, keeps only `weightGrams`, and joins it to the projected cake by `itemId`. It displays a weight only when that field is a positive integer. Available seller product documents are publicly readable under the current Firestore rules, so keep their contents safe for customers to see.

Firestore rules apply to whole documents: a browser read receives every field in a matching document. Therefore, documents in publicly readable seller collections must contain only data safe for customers to see. Keep supplier costs, exact private inventory, seller notes, credentials, and customer submissions in separate seller-only documents/collections. The customer app ID is the `Cafe-website` Firebase web app; the seller app uses `Cafe-seller-panel`. Both apps can access the same project/database, subject to Firestore rules and App Check.

The checkout sends a request ID, name, phone, pickup/delivery choice, delivery address when applicable, quoted total in paise and item lines with type, ID, quantity and quoted unit price. The transaction reads the catalogue, checks stock, and computes prices. A changed quote returns fresh line prices and total for explicit confirmation. An accepted request atomically writes the order, decrements tracked stock and records the result in a private idempotency document. The reference is the saved document ID.

The current mapping puts a cake-only cart in `cakeOrders` and a product or mixed cart in `orders`. Each checkout creates one document. It contains `customerName`, `customerPhone`, `orderType` (pickup or delivery), optional `deliveryAddress`, `status: "pending"`, server `createdAt`, `totalAmount` in rupees and `items`. Each line contains `productId` or `cakeId`, name, quantity, and numeric `unitPrice` in rupees. This mapping was tested against the supplied schema. The actual seller reader, creation triggers, and existing order fixtures were unavailable. Verify field names, price units and collection routing with the seller source. If the seller already deducts stock on creation, reconcile inventory ownership before release to avoid a second deduction.

## Public read model

The customer reads menu items from seller `products` and `cakes`; `gallery` and `announcements` are published public content with `published: true` and bounded queries. `categories` are seller-maintained public labels. Never place customer or internal supplier information in any collection readable by the public. Seller uploads store `{url,publicId,alt}`, where `url` is the HTTPS delivery URL returned by Cloudinary. Older references containing only `publicId` and `alt` still render using the configured cloud name.

Only settings documents `cafe`, `booking`, `ratingSummary`, and `policies` are public. Their schemas are enforced in Firestore rules. All other settings, including future integrations, remain private. `cafe` contains public name, branding, contact details, images, and social links. Customer pages no longer display café opening status or weekly hours, and cake or celebration requests are not restricted by café hours. Celebration booking slots and seller-blocked dates still control booking availability.

`booking`: `{enabled,leadHours,maxGuests,blockedDates:[],slots:[{id,label,start,end,capacity}],advanceDays}`. Capacity means confirmed **guests** per date/slot, not count of reservations. Pending requests do not reserve capacity. Slot start/end are 24-hour times; an overnight slot ends the following day.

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

The public `settings/cafe` document may include an optional `whatsappPhone` field for the floating customer contact button. Save it in international format (for example, `+91 78490 03258`) from the seller panel. The customer app also accepts the existing `phone` field when no separate WhatsApp number is set.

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
| getPublicReviews | no payload; App Check required | `{reviews:[{reference,name,rating,feedback,createdAt}],total,average}` for seller-accepted reviews only |

Dates are ISO calendar dates, times `HH:mm`. Validation failures use `invalid-argument` with `details.fieldErrors`. A changed cake price produces `failed-precondition` with `details.updatedTotalPaise`; the client must show that total and obtain a new deliberate submit, using a new requestId. `resource-exhausted` denotes capacity or abuse limits. `failed-precondition` also covers disabled booking, unavailable products, and blocked dates. No public order lookup exists.

## Private records and seller integration

`cakeOrders`, `bookings`, `reviews`, `contactMessages` contain customer PII and are unreadable by public clients. Seller accounts require a trusted Admin-issued custom claim `seller:true`; never let users grant their own claim. Sellers may read these collections. All customer creation and booking status mutation happens through trusted functions. `confirmBooking` re-reads the booking, public settings and shared `bookingCapacities` counter in a transaction, adds guest count only once, and atomically queues the confirmation email. Do not directly edit capacity counters or booking status from a future seller panel. Cancellation/rescheduling must be implemented as a new transaction that releases/moves capacity; it is intentionally not exposed by direct Firestore writes.

`getPublicReviews` reads the private `reviews` collection on the server and projects only records whose status is `accepted`. The response excludes email and all other private fields. The public client must never query `reviews` directly.

`idempotencyKeys`, `rateLimits`, `bookingCapacities`, `emailJobs`, and `emailLogs` are private server-managed collections. Sellers may inspect email job status but cannot mutate jobs directly. Customer submissions atomically persist the record, its idempotency result and email jobs. An email failure cannot erase a request. References identify enquiries and are not confirmation or tracking credentials.

## Notification operation and deployment

Vercel server environment uses `FORMSPREE_ENDPOINT=https://formspree.io/f/xvkrozbj` with Firebase Admin credentials. The receiver is managed in Formspree. Each supported customer request atomically creates one private seller notification job with its Firestore record and idempotency result. The API verifies App Check, validates input and applies existing rate limits before this transaction. It sends one JSON POST after the commit; customer-facing success depends on the Firestore commit, not Formspree delivery.

Notification jobs are processed once. Provider rejection, quota exhaustion and uncertain network outcomes are recorded as `failed` or `uncertain`; they are never automatically retried because Formspree has no provider idempotency guarantee and uncertain retries can duplicate notifications. Historical `emailJobs` and `emailLogs` remain private and are not replayed. No customer acknowledgement or seller confirmation email is sent; booking confirmation remains a seller-authorized Firestore status operation.

Firebase Spark remains supported because the API is hosted as a Vercel Function. Do not deploy Firebase Cloud Functions for the Spark workflow. The Formspree free plan has a shared limit of 50 monthly submissions and does not include the former customer autoresponder behavior.
