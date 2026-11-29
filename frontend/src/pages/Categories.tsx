import { useState, useEffect, memo } from "react";
import { useNavigate } from "react-router-dom";
import {
  getAllCategories,
  getCachedAllCategories,
  Category,
} from "../services/firebase/categoryService";
import { OptimizedImage } from "../components/OptimizedImage";
import { prefetchRoute } from "../hooks/useRoutePrefetch";
import SEO from "../components/SEO";
import { Sparkles } from "lucide-react";

/**
 * Stable identity for a category row. The service returns Firestore's `id`;
 * falling through to `name` is a last resort — names are not guaranteed unique.
 */
const categoryKey = (category: Category): string => category.id || category.name;

// Cards past the first rows skip layout/paint until scrolled near.
const OFFSCREEN_CARD_STYLE: React.CSSProperties = {
  contentVisibility: "auto",
  containIntrinsicSize: "auto 380px",
};

const CategoryCard = memo(function CategoryCard({
  category,
  priority,
  deferRender,
  onOpen,
}: {
  category: Category;
  priority: boolean;
  deferRender: boolean;
  onOpen: (name: string) => void;
}) {
  return (
    <div
      role="link"
      tabIndex={0}
      aria-label={`Browse ${category.name}`}
      onClick={() => onOpen(category.name)}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen(category.name);
      }}
      onPointerEnter={() => prefetchRoute("products")}
      onTouchStart={() => prefetchRoute("products")}
      style={deferRender ? OFFSCREEN_CARD_STYLE : undefined}
      className="group h-full bg-white rounded-3xl overflow-hidden shadow-md hover:shadow-2xl transition-[box-shadow,transform] duration-300 cursor-pointer flex flex-col border border-amber-100/50 hover:-translate-y-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
    >
      <div className="relative w-full h-40 sm:h-48 lg:h-56 overflow-hidden bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center">
        {category.image ? (
          <OptimizedImage
            src={category.image}
            alt={category.name}
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        ) : (
          <div className="text-5xl sm:text-6xl">🛋️</div>
        )}

        {category.image && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
            <div className="text-center px-2">
              <p className="text-white text-sm sm:text-lg font-bold">Explore →</p>
              <p className="text-amber-300 text-xs sm:text-sm font-semibold mt-1">
                Browse collection
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="px-3 sm:px-6 py-4 sm:py-5 flex-1 flex flex-col bg-white">
        <h3 className="text-base sm:text-lg lg:text-xl font-bold text-gray-900 mb-2 sm:mb-3">
          {category.name}
        </h3>

        {category.description && (
          <p className="text-gray-600 text-xs sm:text-sm mb-3 sm:mb-4 flex-1 line-clamp-2">
            {category.description}
          </p>
        )}

        <div className="inline-flex items-center gap-2 mt-auto w-full px-3 sm:px-4 py-2 sm:py-3 bg-gradient-to-r from-amber-100/80 to-orange-100/80 rounded-lg border border-amber-200/50 flex-wrap">
          <span className="text-amber-600 font-bold text-sm sm:text-base tabular-nums">
            {category.productCount || 0}
          </span>
          <span className="text-gray-700 text-xs sm:text-sm font-medium">Products</span>
          <svg
            className="w-3 sm:w-4 h-3 sm:h-4 text-amber-600 ml-auto flex-shrink-0 transition-transform group-hover:translate-x-1"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </div>
  );
});

export default function Categories() {
  const navigate = useNavigate();

  // Paint instantly from cache on repeat visits; refresh in the background.
  const [categories, setCategories] = useState<Category[]>(
    () => getCachedAllCategories() ?? []
  );
  const [loading, setLoading] = useState(() => !getCachedAllCategories());

  useEffect(() => {
    let cancelled = false;
    getAllCategories()
      .then((list) => {
        if (!cancelled) setCategories(list);
      })
      .catch((error) => console.error("Error fetching categories:", error))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openCategory = (name: string) =>
    navigate(`/products?category=${encodeURIComponent(name)}`);

  return (
    <div className="min-h-screen bg-white">
      <SEO
        title="Furniture Categories - Browse by Style & Room"
        description="Explore our furniture categories - Living Room, Bedroom, Dining, Office, Kitchen, and more. Find the perfect furniture organized by room and style for easy shopping."
        keywords={[
          'furniture categories',
          'living room furniture',
          'bedroom furniture',
          'dining furniture',
          'office furniture',
          'furniture by room',
          'furniture styles',
        ]}
      />

      <section className="relative w-full py-12 sm:py-16 lg:py-24 px-3 sm:px-6 lg:px-8 bg-gradient-to-br from-amber-50/80 via-white to-orange-50/60">
        {/* Static decorative backdrop. Large blurs are desktop-only — they're
            expensive to rasterise on phone GPUs. */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
          <div className="hidden md:block absolute -top-56 -right-56 w-96 h-96 bg-gradient-to-b from-amber-300/40 via-amber-200/30 to-transparent rounded-full opacity-50 blur-3xl" />
          <div className="hidden md:block absolute -bottom-48 -left-48 w-96 h-96 bg-gradient-to-tr from-orange-200/40 via-amber-100/30 to-transparent rounded-full opacity-45 blur-3xl" />
          <div
            className="absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 50%, rgba(217,119,6,0.2) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(217,119,6,0.2) 0%, transparent 50%), radial-gradient(circle at 40% 20%, rgba(217,119,6,0.15) 0%, transparent 50%)",
            }}
          />
          <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent opacity-40" />
          <div className="absolute bottom-0 inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-orange-400 to-transparent opacity-40" />
        </div>

        <div className="max-w-7xl mx-auto relative z-10">
          <div className="mb-8 sm:mb-12 lg:mb-16 text-center space-y-3 sm:space-y-4 animate-fade-up motion-reduce:animate-none">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-400/50 rounded-full text-xs sm:text-sm">
              <Sparkles className="w-3 sm:w-4 h-3 sm:h-4 text-amber-600" />
              <span className="text-amber-600 font-semibold text-sm uppercase tracking-widest">
                Explore
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-5xl xl:text-6xl font-bold text-gray-900 leading-tight">
              All{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 to-orange-600">
                Categories
              </span>
            </h1>

            <p className="text-xs sm:text-base lg:text-lg text-gray-600 max-w-xl mx-auto px-2 sm:px-0">
              Discover our complete range of curated furniture collections
              tailored to transform every room in your home
            </p>

            <div className="h-1 w-16 bg-gradient-to-r from-amber-500 to-orange-600 rounded-full mx-auto mt-4" />
          </div>

          {loading ? (
            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8 px-3 sm:px-6 lg:px-8 w-full"
              role="status"
              aria-label="Loading categories"
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-full bg-white rounded-3xl overflow-hidden shadow-md border border-amber-100/50 flex flex-col animate-pulse"
                >
                  <div className="w-full h-40 sm:h-48 lg:h-56 bg-gradient-to-br from-amber-100/40 to-orange-100/40" />
                  <div className="p-4 sm:p-5 space-y-3">
                    <div className="h-5 w-3/4 bg-gray-100 rounded" />
                    <div className="h-3 w-full bg-gray-100 rounded" />
                    <div className="h-10 w-full bg-amber-50 rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8 px-3 sm:px-6 lg:px-8 w-full">
              {categories.length > 0 ? (
                categories.map((category, index) => (
                  <CategoryCard
                    key={categoryKey(category)}
                    category={category}
                    priority={index < 3}
                    deferRender={index >= 6}
                    onOpen={openCategory}
                  />
                ))
              ) : (
                <div className="col-span-full">
                  <div className="text-center py-12 sm:py-16 lg:py-20 bg-gradient-to-br from-gray-50 to-amber-50/50 rounded-2xl mx-2 sm:mx-0">
                    <div className="text-4xl sm:text-5xl lg:text-6xl mb-3 sm:mb-4">📦</div>
                    <p className="text-base sm:text-lg lg:text-xl text-gray-500 font-medium px-2 sm:px-0">
                      No categories available
                    </p>
                    <p className="text-xs sm:text-sm text-gray-400 mt-2 px-2 sm:px-0">
                      Check back soon for our amazing collection
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {categories.length > 0 && (
        <section className="relative bg-stone-50 py-12 sm:py-16 lg:py-24 px-3 sm:px-6 lg:px-8 overflow-hidden">
          <div className="hidden md:block absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-amber-200/40 to-orange-200/30 rounded-full blur-3xl pointer-events-none" />
          <div className="hidden md:block absolute bottom-0 left-0 w-72 h-72 bg-gradient-to-tr from-orange-200/30 to-amber-200/30 rounded-full blur-3xl pointer-events-none" />

          <div className="max-w-7xl mx-auto text-center relative z-10">
            <div className="inline-block mb-4 sm:mb-6">
              <div className="flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-400/50 rounded-full">
                <span className="w-2 h-2 bg-amber-500 rounded-full animate-pulse" />
                <span className="text-xs sm:text-sm font-semibold text-amber-600 uppercase tracking-widest">
                  Explore More
                </span>
              </div>
            </div>

            <h2 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-gray-900 mb-3 sm:mb-4 leading-tight">
              Find Your Perfect
              <span className="block bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 bg-clip-text text-transparent">
                Furniture
              </span>
            </h2>

            <p className="text-sm sm:text-lg lg:text-xl text-gray-700 mb-6 sm:mb-8 px-2 sm:px-0 max-w-2xl mx-auto font-medium">
              Browse through our categories and discover pieces that match your
              style
            </p>

            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center items-center">
              <button
                type="button"
                onClick={() => navigate("/products")}
                onPointerEnter={() => prefetchRoute("products")}
                className="group relative px-6 sm:px-10 py-3 sm:py-4 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-600 text-white font-bold text-sm sm:text-base rounded-lg sm:rounded-xl overflow-hidden transition-[box-shadow,transform] shadow-lg hover:shadow-2xl hover:scale-105 active:scale-95"
              >
                <span className="relative flex items-center gap-2 justify-center">
                  <span>Start Shopping</span>
                  <span className="inline-block group-hover:translate-x-1 transition-transform">→</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate("/products")}
                className="px-6 sm:px-10 py-3 sm:py-4 border-2 border-amber-600 text-amber-600 font-bold text-sm sm:text-base rounded-lg sm:rounded-xl hover:bg-amber-600/10 hover:scale-105 active:scale-95 transition-[background-color,transform]"
              >
                Browse Products
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
