/**
 * Firebase Configuration
 *
 * Only the pieces every visitor needs are initialised here: the app and a
 * Firestore client. Auth and Storage are admin-only and live in
 * ./firebaseAuth and ./firebaseStorage so their SDKs (~200 KB) are downloaded
 * only when an admin screen imports them.
 *
 * Firestore uses the "lite" SDK: plain REST requests, no WebChannel handshake,
 * no IndexedDB persistence to open before the first query. The storefront
 * only does one-off reads and fire-and-forget writes (no realtime listeners),
 * so the full SDK's extra ~200 KB bought nothing. If a realtime listener is
 * ever needed, switch the imports back to 'firebase/firestore'.
 */

import { initializeApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore, connectFirestoreEmulator } from 'firebase/firestore/lite';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

const requiredEnvVars = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_APP_ID'
];

const missingVars = requiredEnvVars.filter(
  varName => !import.meta.env[varName]
);

if (missingVars.length > 0) {
  console.error(
    '❌ Missing required Firebase environment variables:',
    missingVars.join(', ')
  );
  console.error('Please create a .env file in the frontend directory with your Firebase configuration.');
}

export const useEmulators =
  import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

let app: FirebaseApp;
let db: Firestore;

try {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);

  if (useEmulators) {
    connectFirestoreEmulator(db, 'localhost', 8080);
  }
} catch (error) {
  console.error('❌ Firebase initialization error:', error);
  throw error;
}

// Google Analytics is optional and never needed for first paint — load it once
// the browser is idle.
if (import.meta.env.PROD && firebaseConfig.measurementId && typeof window !== 'undefined') {
  const loadAnalytics = () => {
    import('firebase/analytics')
      .then(({ getAnalytics, isSupported }) =>
        isSupported().then((ok) => {
          if (ok) getAnalytics(app);
        })
      )
      .catch(() => {
        /* analytics is best-effort */
      });
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(loadAnalytics, { timeout: 5000 });
  } else {
    window.setTimeout(loadAnalytics, 3000);
  }
}

export { app, db };

export type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore/lite';
