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

The Admin SDK creates Auth accounts in `POST /api/users` and verifies Firebase ID tokens. Email/password login and Google’s interactive sign-in belong in a frontend using the Firebase client SDK. After login, send the returned ID token as `Authorization: Bearer <token>` to protected backend routes.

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

| Method | Path             | Description                                                       |
| ------ | ---------------- | ----------------------------------------------------------------- |
| GET    | `/health`        | Service health                                                    |
| POST   | `/api/users`     | Create Auth account and profile (`username`, `email`, `password`) |
| GET    | `/api/users`     | List profiles                                                     |
| GET    | `/api/users/:id` | Get profile                                                       |
| PATCH  | `/api/users/:id` | Update `username` and/or synchronized `email`                     |
| DELETE | `/api/users/:id` | Delete Auth account and profile                                   |
| GET    | `/api/me`        | Return claims for a verified Firebase bearer token                |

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

This project currently leaves user-management CRUD public to match the requested API surface. Before exposing it publicly, add authorization rules (for example, permit users to edit/delete only their own profile and reserve listing users for admins).
