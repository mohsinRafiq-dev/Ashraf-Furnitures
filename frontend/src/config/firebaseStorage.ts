/**
 * Firebase Storage — only the admin uploads images, so this SDK is loaded
 * on demand by the admin screens rather than with the storefront.
 */

import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { app, useEmulators } from './firebase';

export const storage = getStorage(app);

if (useEmulators) {
  connectStorageEmulator(storage, 'localhost', 9199);
}
