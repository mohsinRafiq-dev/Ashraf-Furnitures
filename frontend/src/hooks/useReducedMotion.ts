import { useState, useEffect } from 'react';

/**
 * Hook to detect if animations should be disabled
 * Returns true on mobile devices or when user prefers reduced motion
 * Optimized for performance on low-end devices
 */
const computeReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  (window.innerWidth <= 768 ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);

export function useReducedMotion(): boolean {
  // Lazy initial value: starting at `false` made phones render the full
  // animated version first and then re-render without it.
  const [shouldReduceMotion, setShouldReduceMotion] = useState(computeReducedMotion);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Listen for changes in user preference
    const handleChange = () => {
      const isMobileNow = window.innerWidth <= 768;
      setShouldReduceMotion(isMobileNow || mediaQuery.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    window.addEventListener('resize', handleChange);

    return () => {
      mediaQuery.removeEventListener('change', handleChange);
      window.removeEventListener('resize', handleChange);
    };
  }, []);

  return shouldReduceMotion;
}

/**
 * Hook to detect mobile device
 * Optimized for performance
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 768
  );

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);

    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  return isMobile;
}

/**
 * Get animation variant based on reduced motion preference
 * Returns static variant if animations should be disabled
 */
export function getAnimationVariant<T>(
  shouldReduceMotion: boolean,
  animatedVariant: T,
  staticVariant: T
): T {
  return shouldReduceMotion ? staticVariant : animatedVariant;
}
