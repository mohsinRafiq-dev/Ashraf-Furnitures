interface OptimizedImageProps {
  src: string;
  alt: string;
  className?: string;
  /** Fallback `src` width for browsers that ignore srcset. */
  width?: number;
  sizes?: string;
  priority?: boolean;
  placeholder?: string;
}

const TRANSPARENT_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'%3E%3Crect fill='%23f3f4f6' width='400' height='300'/%3E%3C/svg%3E";

// Cards never render wider than ~420 CSS px, so 800w already covers 2x
// screens. Larger candidates only waste bandwidth on 3x phones.
const RESPONSIVE_WIDTHS = [320, 480, 640, 800];

const isUnsplash = (src: string): boolean =>
  src.includes("images.unsplash.com") || src.includes("plus.unsplash.com");

/**
 * Rewrites a remote image URL to request a smaller, optimized variant.
 *
 * - Cloudinary ➜ injects `f_auto,q_auto,w_{w},c_limit` after `/upload/`
 * - Unsplash (images. and plus.) ➜ sets `w`, scales `h` to keep the stored
 *   crop ratio, and lets the CDN negotiate AVIF/WebP via `auto=format`.
 *   Catalog URLs are saved as `w=1200…&fm=jpg` (~125 KB each); a 480w AVIF
 *   of the same photo is ~10 KB.
 * - Everything else (Firebase Storage, local files) is returned untouched.
 */
export const optimize = (src: string, width: number): string => {
  if (!src) return src;
  if (src.startsWith("data:") || src.endsWith(".svg")) return src;

  if (src.includes("res.cloudinary.com") && src.includes("/upload/")) {
    if (/\/upload\/(f_auto|q_auto|w_|c_)/.test(src)) return src;
    return src.replace("/upload/", `/upload/f_auto,q_auto,w_${width},c_limit/`);
  }

  if (isUnsplash(src)) {
    try {
      const u = new URL(src);
      const w = Number(u.searchParams.get("w"));
      const h = Number(u.searchParams.get("h"));
      if (w > 0 && h > 0) {
        u.searchParams.set("h", String(Math.round((h * width) / w)));
      }
      u.searchParams.set("w", String(width));
      u.searchParams.set("q", "70");
      u.searchParams.set("auto", "format");
      // `fm=jpg` would override auto=format and force JPEG.
      u.searchParams.delete("fm");
      return u.toString();
    } catch {
      return src;
    }
  }

  return src;
};

const isOptimizable = (src: string): boolean =>
  !!src &&
  !src.startsWith("data:") &&
  (src.includes("res.cloudinary.com") || isUnsplash(src));

const buildSrcSet = (src: string): string =>
  RESPONSIVE_WIDTHS.map((w) => `${optimize(src, w)} ${w}w`).join(", ");

/**
 * Optimized image with native lazy loading, async decoding and a responsive
 * srcset for CDN-hosted images.
 */
export const OptimizedImage = ({
  src,
  alt,
  className = "",
  width = 640,
  sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
  priority = false,
  placeholder = TRANSPARENT_PLACEHOLDER,
}: OptimizedImageProps) => {
  const srcSet = isOptimizable(src) ? buildSrcSet(src) : undefined;

  return (
    <img
      src={optimize(src || placeholder, width)}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      // @ts-expect-error fetchpriority isn't yet in @types/react for 18.2
      fetchpriority={priority ? "high" : "auto"}
      className={className}
    />
  );
};
