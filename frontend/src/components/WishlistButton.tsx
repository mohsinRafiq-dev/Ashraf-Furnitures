import { memo } from "react";
import { Heart } from "lucide-react";
import { useWishlistStore } from "../store/wishlistStore";
import { useToastStore } from "./Toast";

interface WishlistButtonProps {
  id: string;
  name: string;
  price: number;
  image: string;
  className?: string;
}

export const WishlistButton = memo(function WishlistButton({
  id,
  name,
  price,
  image,
  className = "",
}: WishlistButtonProps) {
  // Narrow selectors: a grid renders one of these per card, and subscribing to
  // the whole store re-rendered every card on any wishlist or toast change.
  const inWishlist = useWishlistStore((s) => s.items.some((i) => i.id === id));
  const addToWishlist = useWishlistStore((s) => s.addToWishlist);
  const removeFromWishlist = useWishlistStore((s) => s.removeFromWishlist);
  const addToast = useToastStore((s) => s.addToast);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (inWishlist) {
      removeFromWishlist(id);
      addToast(`${name} removed from wishlist`, "info");
    } else {
      addToWishlist({ id, name, price, image, addedAt: Date.now() });
      addToast(`${name} added to wishlist!`, "success");
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={inWishlist ? `Remove ${name} from wishlist` : `Add ${name} to wishlist`}
      aria-pressed={inWishlist}
      className={`p-2 rounded-full transition-[transform,background-color,color] duration-150 hover:scale-110 active:scale-90 ${
        inWishlist
          ? "bg-red-500 text-white shadow-lg"
          : "bg-white/90 text-red-500 hover:bg-white hover:text-red-600"
      } ${className}`}
    >
      <Heart
        className="w-5 h-5 sm:w-6 sm:h-6"
        fill={inWishlist ? "currentColor" : "none"}
      />
    </button>
  );
});
