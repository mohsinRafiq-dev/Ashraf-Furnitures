/**
 * Firebase Auth — admin-only. Kept out of ./firebase so public visitors never
 * download the Auth SDK. Firestore picks up the signed-in user automatically
 * once this module has run, even though it initialises later than Firestore.
 */

import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { app, useEmulators } from './firebase';

export const auth = getAuth(app);

if (useEmulators) {
  connectAuthEmulator(auth, 'http://localhost:9099');
}

export type { User } from 'firebase/auth';
