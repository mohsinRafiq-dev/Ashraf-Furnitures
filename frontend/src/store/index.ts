// Export all stores.
// Storefront code should import stores directly (e.g. "../store/cartStore"):
// importing this barrel also pulls in authStore and with it the Firebase Auth SDK.
export { useCartStore } from "./cartStore";
export type { CartState, CartItem } from "./cartStore";

export { useAuthStore } from "./authStore";
export type { AuthState, User } from "./authStore";

export { useUIStore } from "./uiStore";
export type { UIState } from "./uiStore";
