# Bagpack backend

A small TypeScript REST API using Express, Firebase Authentication, and Firestore. Passwords live only in Firebase Authentication; Firestore stores application profile data.

## Setup

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

The server defaults to `http://localhost:3000`.

## Firebase configuration

1. Create or select a Firebase project.
2. In **Authentication → Sign-in method**, enable **Email/Password** and **Google**.
3. Create a Firestore database.
4. Give the backend credentials access to Firebase Authentication and Firestore.
5. Configure credentials with one of these approaches:
   - For local development, set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` in `.env`. Keep the private key quoted and represent line breaks as `\n`.
   - Prefer Application Default Credentials in deployed Google environments. Locally, `GOOGLE_APPLICATION_CREDENTIALS` may point to a service-account JSON file stored outside this repository.

Never commit `.env` or a service-account JSON file. The ignore rules cover common Firebase credential filenames. If a private key has been shared or committed, revoke it in Google Cloud IAM and generate a new one.

The Admin SDK creates Auth accounts in `POST /api/users` and verifies Firebase ID tokens. Username/password accounts use an internal non-routable Firebase Auth address; Bagpack does not ask those users for an email. Firebase Auth owns password hashing and verification; the application never stores or returns raw passwords. Google accounts remain separate and continue to use their Google email.

Usernames are 3–30 letters, numbers, dots, underscores, or hyphens; passwords must be at least 12 characters. Signup is rate-limited and the Firestore-backed account count atomically caps all Bagpack profiles (Google and username) at 200. The count document is `metadata/account-counts`; do not edit it manually. Firebase Auth ID tokens are still required for protected requests.

Each user can own at most five trips. The backend enforces this limit transactionally when creating trips and frees capacity when a trip is deleted. Existing users’ trip counts are initialized lazily when they next create a trip.

### Bootstrap the administrator

The admin account is provisioned explicitly; never hard-code its password in source or commit it to `.env`. Set `ADMIN_USERNAME=amypond` and `ADMIN_PASSWORD` to a unique secret (16+ characters) in the backend's private environment, then run `npm run provision-admin` once. Firebase Auth stores the password using its managed salted password hashing. The script sets a Firebase custom claim; sign out and back in after provisioning so a fresh ID token includes it. If that chosen password has been shared, rotate it before production use.

Admin APIs are protected by the verified Firebase `admin: true` custom claim:

| Method | Path                                            | Description                                                                             |
| ------ | ----------------------------------------------- | --------------------------------------------------------------------------------------- |
| GET    | `/api/admin/users`                              | List usernames, account type and creation date only; never credentials                  |
| POST   | `/api/admin/users/:username/temporary-password` | Replace username account password with a high-entropy temporary password, returned once |
| DELETE | `/api/admin/users/:id`                          | Delete a user, their trips, profile and Firebase Auth account                           |

Passwords cannot be viewed or decrypted—not by the admin—because they must not be stored in recoverable form. The reset action generates a secure one-time display of a new random password; the admin must deliver it out-of-band. The current admin cannot delete their own active account or the bootstrap `amypond` account through this table.

## Commands

```bash
npm run dev               # watch mode
npm run build             # compile to dist/
npm start                 # run compiled server
npm test                  # isolated Jest + Supertest tests
npm run emulators         # keep Auth and Firestore emulators running
npm run test:integration  # start emulators, test, and stop them
npm run lint              # ESLint
npm run format            # Prettier
```

The test suite is organized by scope and entity:

```text
tests/
  helpers/                    Shared in-memory test dependencies
  unit/
    app/app.mock.test.ts      Health and authentication middleware
    users/user.mock.test.ts   User API tests with in-memory repositories
  integration/
    users/user.firebase.test.ts  Emulated Firebase Auth + Firestore lifecycle
```

`npm test` runs only isolated tests. They need no credentials or network access.

Integration tests require Node.js 20+ and Java 11+ because the Firestore emulator runs on Java. They do not require Firebase login, `.env`, `GOOGLE_APPLICATION_CREDENTIALS`, or a service-account key.

To run the emulators interactively for development:

```bash
npm run emulators
```

For an isolated integration run locally or in CI:

```bash
npm run test:integration
```

This uses Firebase CLI's `emulators:exec`: it starts Auth on port 9099 and Firestore on port 8080 under the non-production `demo-bagpack` project, injects the emulator host variables, runs Jest, and stops both emulators. The test resets both emulators before each test, creates and verifies an Auth user and `users/{uid}` document, deletes both through the API, then verifies both are gone. Starting a new `emulators:exec` run also starts with clean in-memory state.

In CI, install Java before `npm ci`; for example, use a Java 17 setup action and then run `npm run test:integration`. No Firebase secrets should be added to CI.

## API

| Method | Path            | Description                                                                                    |
| ------ | --------------- | ---------------------------------------------------------------------------------------------- |
| GET    | `/health`       | Service health                                                                                 |
| POST   | `/api/users`    | Username/password registration (`username`, `password`; no email collected)                    |
| POST   | `/api/users/me` | Initialize a profile from verified Firebase identity; repeated calls preserve existing profile |
| GET    | `/api/users/me` | Read own profile                                                                               |
| PATCH  | `/api/users/me` | Update own `username` and/or synchronized `email`                                              |
| DELETE | `/api/users/me` | Delete own trips, profile, and Firebase Auth account                                           |
| GET    | `/api/me`       | Return verified token identity, not the stored profile                                         |

All profile endpoints except username/password registration require a Firebase bearer token. Legacy `GET`, `PATCH`, and `DELETE /api/users/:id` are owner-only. Listing all users is only available from the custom-claim-protected admin route above.

### Frontend integration

1. Register a Firebase web app, enable the Google sign-in provider, and add your frontend domains (including localhost for development) to Authentication's authorized domains. Use the web app's public Firebase configuration in the UI; backend service-account credentials must stay on the server.
2. Set backend `CORS_ORIGINS` to a comma-separated list of exact UI origins, such as `http://localhost:5173,https://app.example.com`. With no origins configured, use a same-origin reverse proxy. Bearer authentication does not need cookies or `credentials: include`.
3. Browse `GET /api/public/trips` without a token. The result is `{ data, pagination: { nextCursor } }`; pass the cursor on subsequent requests. Public detail is `GET /api/public/trips/:id`.
4. In the UI, use Firebase `signInWithPopup(auth, new GoogleAuthProvider())` (or its redirect flow). Obtain a Firebase ID token with `user.getIdToken()` and attach `Authorization: Bearer <token>` to protected requests. Observe Firebase auth state on reload and obtain tokens through the SDK so refresh is handled.
5. After login, call `POST /api/users/me` with no body. It creates the profile if missing using the verified UID, email, and display name (falling back to the email prefix). It returns HTTP 200 on both first and subsequent calls and never overwrites profile edits. Then use `GET /api/users/me` for the stored profile.
6. `GET /api/trips` returns an array of all owned trips, including private trips. `GET /api/trips/:id` reads one owned trip. A minimal private creation is `POST /api/trips` with `{"name":"Weekend away","duration":48,"isPrivate":true}`. Duration is in hours. Omitting privacy makes the trip public.
7. Edit the profile with `PATCH /api/users/me`, for example `{"username":"Traveler"}`. Updating the app username does not change the user's Google account display name.
8. For ordinary sign-out, call Firebase `signOut(auth)` and clear private UI state/query caches. No backend logout call is required. Client sign-out does not revoke tokens on other devices.
9. Delete the account with `DELETE /api/users/me`. On HTTP 204, sign out and clear private UI state. Deletion removes all owned trips, the app profile, and Firebase Auth account; it does not delete the Google account. If cleanup returns 500, retry while still signed in. Completed cleanup steps are safe to repeat. The server checks revoked/deleted accounts on protected requests.

Handle 401 by returning to sign-in; 404 means a missing or inaccessible resource. API errors use `{ "error": "message", "details": ["optional validation errors"] }`. User timestamps are ISO strings; trip timestamps currently use Firestore's serialized Timestamp representation. Firebase Google popup/redirect behavior must also be smoke-tested in the actual browser and configured Firebase project.

### Trips

Trips are stored in the top-level Firestore `trips` collection. Each document contains its owner's Firebase UID as `userId`; route points and checklists are embedded arrays rather than separate collections.

```ts
interface Trip {
  id: string;
  userId: string;
  name: string;
  description: string;
  duration: number; // integer hours, minimum 1
  routePoints: RoutePoint[];
  isPrivate: boolean;
  checklists: Checklist[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface RoutePoint {
  id: string;
  name: string;
  googleMapsLink?: string;
  order: number;
}

interface Checklist {
  id: string;
  name: string;
  type: ChecklistType;
  subtype?: ChecklistSubtype;
  predefinedList?: ChecklistItems[];
  isPrivate: boolean;
}
```

`ChecklistType` values are `Luggage`, `Snacks`, `Pets`, `Souvenirs`, `Documents`, `Amusement`, and `Custom`. Route-point and checklist IDs must be unique inside their respective trip arrays. Route points are returned ordered by `order`.

Authenticated endpoints require `Authorization: Bearer <Firebase ID token>` and derive ownership only from that token:

| Method | Path             | Description                          |
| ------ | ---------------- | ------------------------------------ |
| POST   | `/api/trips`     | Create an owned trip                 |
| GET    | `/api/trips`     | List all of the current user's trips |
| GET    | `/api/trips/:id` | Read an owned trip                   |
| PATCH  | `/api/trips/:id` | Partially update an owned trip       |
| DELETE | `/api/trips/:id` | Delete an owned trip                 |

Public endpoints require no authentication and are read-only:

| Method | Path                    | Description            |
| ------ | ----------------------- | ---------------------- |
| GET    | `/api/public/trips`     | Paginated public trips |
| GET    | `/api/public/trips/:id` | One public trip        |

Create example:

```json
{
  "name": "Barcelona Weekend",
  "description": "Weekend trip around Barcelona",
  "duration": 48,
  "routePoints": [{ "id": "stop-1", "name": "Sagrada Família", "order": 1 }],
  "checklists": [
    {
      "id": "list-1",
      "name": "Clothes",
      "type": "Luggage",
      "subtype": "Clothes and Footwear",
      "isPrivate": false
    }
  ]
}
```

`isPrivate` defaults to `false`; both arrays default to empty. Clients cannot set `userId`, timestamps, or the trip ID.

Nested values can be changed without replacing their arrays. Each operation is optional and normal trip fields can be included in the same PATCH:

```json
{
  "duration": 72,
  "routePoints": {
    "add": [{ "id": "stop-2", "name": "Park Güell", "order": 2 }],
    "update": [{ "id": "stop-1", "name": "Sagrada Família Basilica" }],
    "remove": ["old-stop"]
  },
  "checklists": {
    "add": [
      {
        "id": "list-2",
        "name": "Documents",
        "type": "Documents",
        "isPrivate": true
      }
    ],
    "update": [{ "id": "list-1", "isPrivate": true }],
    "remove": ["old-list"]
  }
}
```

Updates merge only supplied fields. An update or removal for a missing embedded ID returns HTTP 400.

A private trip is never exposed by either public endpoint; public requests receive the same 404 used for a missing trip. Public trips omit private checklists. When a trip becomes private, all its stored checklists are normalized to `isPrivate: true`. Owner endpoints return both public and private owned trips without filtering their checklists.

Public list responses contain at most 20 trips and use a deterministic Firestore document-ID cursor:

```json
{
  "data": [],
  "pagination": { "nextCursor": "dHJpcC1pZA" }
}
```

Pass the opaque returned value as `GET /api/public/trips?cursor=<nextCursor>`. A `null` cursor means there is no next page. The query uses `isPrivate == false` followed by document-ID ordering, which is supported by Firestore's built-in indexes; no custom composite index is currently required.

Deleting a user first deletes every `trips` document with that `userId` in batches of 500, then deletes the Firestore user profile and Firebase Authentication account. A failed cleanup can be retried even if the profile was already removed. These cross-service steps are not an atomic transaction.

Successful user responses never contain passwords. Validation errors use HTTP 400, missing resources use 404, duplicate emails use 409, invalid authentication uses 401, and unexpected errors use 500.

## Structure

```text
src/
  config/        Firebase initialization
  controllers/   HTTP adaptation
  errors/        Typed application errors
  middleware/    Authentication, validation, error handling
  repositories/  Firebase Auth and Firestore access
  routes/        Express routes
  services/      User workflow and synchronization
  types/         Domain and request types
  app.ts         Testable Express app factory
  server.ts      Production dependency wiring and listener
tests/           Unit/mocked and Firebase Emulator integration tests by entity
```

Profile access is restricted to the authenticated owner. Public trip reads require no authentication.
