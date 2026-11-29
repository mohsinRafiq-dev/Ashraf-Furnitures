import { useState, useEffect, useRef, useCallback, useMemo, memo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  getProductsChunk,
  getCachedFirstProductsChunk,
  Product as FirebaseProduct,
  ProductFilters,
  ProductsChunkResponse,
} from "../services/firebase/productService";
import {
  getAllCategories,
  getCachedAllCategories,
  Category,
} from "../services/firebase/categoryService";
import { SkeletonGrid } from "../components/ProductSkeleton";
import { WishlistButton } from "../components/WishlistButton";
import { OptimizedImage, optimize } from "../components/OptimizedImage";
import { sendProductInquiry } from "../utils/whatsapp";
import { WhatsAppIcon } from "../components/WhatsAppIcon";
import { PriceOrInquiry } from "../components/PriceOrInquiry";
import { useToastStore } from "../components/Toast";
import { useCartStore } from "../store/cartStore";
import { prefetchRoute } from "../hooks/useRoutePrefetch";
import SEO from "../components/SEO";
import { StructuredData, generateItemListSchema } from "../utils/structuredData";
import {
  Star,
  X,
  ZoomIn,
  ZoomOut,
  Eye,
  ShoppingCart,
  Sparkles,
  Loader,
  SlidersHorizontal,
  RotateCcw,
  ChevronDown,
} from "lucide-react";

type ProductSort = NonNullable<ProductFilters["sort"]>;
type ChunkFilters = Pick<ProductFilters, "category" | "featured" | "sort">;
type Cursor = ProductsChunkResponse["lastDoc"];

const PRODUCT_SORT_OPTIONS: ProductSort[] = [
  "newest",
  "oldest",
  "price-asc",
  "price-desc",
  "rating",
  "popular",
  "featured",
];

const getCategoryFilterFromSearch = (searchParams: URLSearchParams) => {
  const category = searchParams.get("category")?.trim();
  return category ? category : "all";
};

const getSortFilterFromSearch = (
  searchParams: URLSearchParams
): ProductSort => {
  const sort = searchParams.get("sort");
  return PRODUCT_SORT_OPTIONS.includes(sort as ProductSort)
    ? (sort as ProductSort)
    : "newest";
};

/**
 * Device-aware page size: smaller first chunks on slow links / low-memory
 * phones so the first row paints sooner. Must stay stable for the session
 * because it is part of the persistent-cache key.
 */
const getPageSize = (): number => {
  const nav = navigator as Navigator & {
    connection?: { effectiveType?: string };
    deviceMemory?: number;
  };
  const connectionType = nav.connection?.effectiveType || "4g";
  const deviceMemory = nav.deviceMemory || 4;
  if (connectionType === "2g" || connectionType === "slow-2g" || deviceMemory <= 2) return 6;
  if (connectionType === "3g" || window.innerWidth < 768) return 9;
  return 12;
};

/**
 * Chunked pagination can hand back a product we already hold — a re-fired
 * observer, a stale cursor, or a cache-primed list racing the first fetch.
 * Appending blind renders the same card twice and trips React's key warning,
 * so reconcile on document id instead.
 */
const appendUniqueProducts = <T extends { id?: string }>(
  prev: T[],
  incoming: T[]
): T[] => {
  const seen = new Set(prev.map((p) => p.id));
  return [...prev, ...incoming.filter((p) => !seen.has(p.id))];
};

// Cards below the first rows skip layout/paint until scrolled near
// (content-visibility). The intrinsic size keeps the scrollbar stable.
const OFFSCREEN_CARD_STYLE: React.CSSProperties = {
  contentVisibility: "auto",
  containIntrinsicSize: "auto 520px",
};

interface ProductListCardProps {
  product: FirebaseProduct;
  /** Above-the-fold cards load their image eagerly. */
  priority: boolean;
  deferRender: boolean;
  onOpen: (id: string) => void;
  onQuickView: (product: FirebaseProduct) => void;
  onAddToCart: (product: FirebaseProduct) => void;
}

/**
 * One product tile. Memoised and hover is pure CSS (`group-hover`), so
 * hovering or appending cards doesn't re-render the rest of the grid.
 */
const ProductListCard = memo(function ProductListCard({
  product,
  priority,
  deferRender,
  onOpen,
  onQuickView,
  onAddToCart,
}: ProductListCardProps) {
  const id = product.id;
  const hasImage = product.images && product.images.length > 0;
  const inStock = product.stock > 0;

  const open = () => id && onOpen(id);

  return (
    <div
      role="link"
      tabIndex={0}
      aria-label={product.name}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter") open();
      }}
      onPointerEnter={() => prefetchRoute("productDetail")}
      onTouchStart={() => prefetchRoute("productDetail")}
      style={deferRender ? OFFSCREEN_CARD_STYLE : undefined}
      className="group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-2xl"
    >
      <div className="h-full bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl border border-gray-100 transition-[box-shadow,transform] duration-300 flex flex-col hover:-translate-y-1">
        {/* Image Container — square aspect, contain so the whole product is visible */}
        <div className="relative w-full aspect-square overflow-hidden bg-gradient-to-br from-amber-50/60 to-orange-50/40">
          {id && (
            <div className="absolute top-2 sm:top-3 left-2 sm:left-3 z-20">
              <WishlistButton
                id={id}
                name={product.name}
                price={product.price}
                image={product.images?.[0]?.url || ""}
              />
            </div>
          )}

          {hasImage ? (
            <OptimizedImage
              src={product.images[0].url}
              alt={product.images[0].alt || product.name}
              priority={priority}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
              className="w-full h-full object-contain p-4 transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-6xl">
              🛋️
            </div>
          )}

          {!inStock && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
              <span className="text-white font-bold text-lg">Out of Stock</span>
            </div>
          )}

          {/* Quick View — only on devices that can hover */}
          {hasImage && inStock && (
            <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 z-10 hidden [@media(hover:hover)]:block opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-[opacity,transform] duration-200 pointer-events-none group-hover:pointer-events-auto">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickView(product);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-gray-900 font-semibold text-sm rounded-xl hover:bg-amber-50 transition-colors shadow-lg"
              >
                <Eye className="w-4 h-4" />
                Quick View
              </button>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 p-4 sm:p-5 flex flex-col gap-3">
          <h3 className="text-sm sm:text-base font-semibold text-gray-900 line-clamp-2 group-hover:text-amber-600 transition-colors">
            {product.name}
          </h3>

          <div className="flex items-center justify-between gap-3">
            <PriceOrInquiry
              productName={product.name}
              price={product.price}
              hidePrice={product.hidePrice}
              variant="card"
            />
            {product.rating > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-gray-600">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span className="font-semibold">{product.rating.toFixed(1)}</span>
              </span>
            )}
          </div>

          <span
            className={`inline-flex w-fit items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
              inStock
                ? "bg-green-50 text-green-700 border border-green-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${inStock ? "bg-green-500" : "bg-red-500"}`}
            />
            {inStock ? "In Stock" : "Out of Stock"}
          </span>

          <div className="mt-auto pt-1">
            {product.hidePrice ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  sendProductInquiry(product.name, product.price, { showPrice: false });
                }}
                disabled={!inStock}
                className="w-full py-2.5 bg-green-500 hover:bg-green-600 active:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-2 shadow-sm"
                title="Ask price on WhatsApp"
              >
                <WhatsAppIcon className="w-5 h-5" />
                Contact for Price
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!inStock}
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddToCart(product);
                  }}
                  className="flex-1 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 hover:shadow-lg active:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-semibold text-sm transition-shadow"
                >
                  <ShoppingCart className="w-4 h-4 inline mr-1.5" />
                  Add to Cart
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    sendProductInquiry(product.name, product.price);
                  }}
                  className="p-2.5 bg-green-500 hover:bg-green-600 active:bg-green-700 text-white rounded-xl transition-colors"
                  title="Order via WhatsApp"
                  aria-label="Order via WhatsApp"
                >
                  <WhatsAppIcon className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export default function Products() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const addItem = useCartStore((s) => s.addItem);
  const addToast = useToastStore((s) => s.addToast);

  // The URL is the single source of truth for filters.
  const selectedCategory = getCategoryFilterFromSearch(searchParams);
  const selectedSort = getSortFilterFromSearch(searchParams);
  const featuredOnly = searchParams.get("featured") === "true";

  const activeFilters = useMemo<ChunkFilters>(
    () => ({
      category: selectedCategory === "all" ? undefined : selectedCategory,
      featured: featuredOnly ? true : undefined,
      sort: selectedSort,
    }),
    [selectedCategory, featuredOnly, selectedSort]
  );

  const pageSize = useMemo(getPageSize, []);

  // Lazy-init from the persistent cache so repeat visits paint instantly; a
  // fresh fetch still runs in the effect below.
  const [products, setProducts] = useState<FirebaseProduct[]>(
    () => getCachedFirstProductsChunk(pageSize, activeFilters)?.products ?? []
  );
  const [loading, setLoading] = useState(
    () => !getCachedFirstProductsChunk(pageSize, activeFilters)
  );
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>(
    () => getCachedAllCategories() ?? []
  );
  // Bumped whenever a new cursor lands, so the scroll observer re-checks
  // whether the sentinel is still on screen (short pages, fast scrollers).
  const [cursorVersion, setCursorVersion] = useState(0);

  const [quickViewProduct, setQuickViewProduct] = useState<FirebaseProduct | null>(null);
  const [quickViewImageIndex, setQuickViewImageIndex] = useState(0);
  const [quickViewZoom, setQuickViewZoom] = useState(1);

  const loaderRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<Cursor>(null);
  // Next page, requested as soon as the current one lands so scrolling to the
  // bottom usually appends instantly.
  const nextChunkRef = useRef<Promise<ProductsChunkResponse> | null>(null);
  // Identifies the current filter set; responses for an older set are dropped
  // so a slow earlier request can't overwrite a newer one.
  const requestIdRef = useRef(0);
  const loadingMoreRef = useRef(false);

  const updateFilters = useCallback(
    (next: { category?: string; sort?: ProductSort; featured?: boolean }) => {
      const params = new URLSearchParams();
      const category = next.category ?? selectedCategory;
      const sort = next.sort ?? selectedSort;
      const featured = next.featured ?? featuredOnly;
      if (category !== "all") params.set("category", category);
      if (sort !== "newest") params.set("sort", sort);
      if (featured) params.set("featured", "true");
      setSearchParams(params, { replace: true });
    },
    [selectedCategory, selectedSort, featuredOnly, setSearchParams]
  );

  const resetFilters = useCallback(() => {
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);

  const prefetchNext = useCallback(
    (cursor: Cursor, filters: ChunkFilters) => {
      const pending = getProductsChunk(pageSize, cursor, filters);
      pending.catch(() => {
        /* surfaced (and retried) by loadMore */
      });
      nextChunkRef.current = pending;
    },
    [pageSize]
  );

  // Initial page for the current filters.
  useEffect(() => {
    const requestId = ++requestIdRef.current;
    cursorRef.current = null;
    nextChunkRef.current = null;

    const cached = getCachedFirstProductsChunk(pageSize, activeFilters);
    if (cached) {
      setProducts(cached.products);
      setHasMore(cached.hasMore);
      setLoading(false);
    } else {
      setProducts([]);
      setLoading(true);
    }
    setError(null);

    getProductsChunk(pageSize, null, activeFilters)
      .then((response) => {
        if (requestId !== requestIdRef.current) return;
        setProducts(response.products || []);
        setHasMore(response.hasMore);
        cursorRef.current = response.lastDoc;
        setCursorVersion((v) => v + 1);
        if (response.hasMore && response.lastDoc) {
          prefetchNext(response.lastDoc, activeFilters);
        }
      })
      .catch((err) => {
        if (requestId !== requestIdRef.current) return;
        console.error("Failed to fetch products:", err);
        // Keep showing cached products if we have them; only error on empty.
        if (!cached) {
          setError("Failed to load products. Please try again.");
          setProducts([]);
        }
        setHasMore(false);
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false);
      });
  }, [activeFilters, pageSize, prefetchNext]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || !cursorRef.current) return;
    const requestId = requestIdRef.current;
    const cursor = cursorRef.current;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const pending = nextChunkRef.current;
      nextChunkRef.current = null;
      const response = await (pending
        ? pending.catch(() => getProductsChunk(pageSize, cursor, activeFilters))
        : getProductsChunk(pageSize, cursor, activeFilters));

      if (requestId !== requestIdRef.current) return;
      setProducts((prev) => appendUniqueProducts(prev, response.products || []));
      setHasMore(response.hasMore);
      cursorRef.current = response.lastDoc;
      setCursorVersion((v) => v + 1);
      if (response.hasMore && response.lastDoc) {
        prefetchNext(response.lastDoc, activeFilters);
      }
    } catch (err) {
      console.error("Failed to load more products:", err);
      if (requestId === requestIdRef.current) setHasMore(false);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [activeFilters, pageSize, prefetchNext]);

  // Infinite scroll. The observer reads the latest loadMore through a ref so
  // it isn't torn down on every render.
  const loadMoreRef = useRef(loadMore);
  loadMoreRef.current = loadMore;

  useEffect(() => {
    const el = loaderRef.current;
    if (!el || loading || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMoreRef.current();
      },
      { rootMargin: "900px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loading, hasMore, cursorVersion]);

  useEffect(() => {
    let cancelled = false;
    // Shared with the Categories page (one request, memoised).
    getAllCategories()
      .then((list) => {
        if (!cancelled) setCategories(list);
      })
      .catch((err) => console.error("Failed to load filter categories:", err));
    return () => {
      cancelled = true;
    };
  }, []);

  const openProduct = useCallback(
    (id: string) => navigate(`/product/${id}`),
    [navigate]
  );

  const openQuickView = useCallback((product: FirebaseProduct) => {
    setQuickViewProduct(product);
    setQuickViewImageIndex(0);
    setQuickViewZoom(1);
  }, []);

  const closeQuickView = useCallback(() => setQuickViewProduct(null), []);

  const addToCart = useCallback(
    (product: FirebaseProduct) => {
      if (!product.id) return;
      addItem({
        productId: product.id,
        name: product.name,
        price: product.price,
        image: product.images?.[0]?.url || "",
        slug: product.slug || product.id,
        quantity: 1,
      });
      addToast(`${product.name} added to cart`, "success");
    },
    [addItem, addToast]
  );

  // Lock page scroll while the quick view is open; Escape closes it.
  useEffect(() => {
    if (!quickViewProduct) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeQuickView();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [quickViewProduct, closeQuickView]);

  // StructuredData re-injects its <script> whenever `data` changes identity.
  const itemListSchema = useMemo(
    () =>
      products.length > 0
        ? generateItemListSchema(
            products.slice(0, 20).map((p) => ({
              id: p.id || "",
              name: p.name,
              description: p.description,
              image: p.images?.[0]?.url || "",
              price: p.price,
              currency: "PKR",
              availability: p.stock > 0 ? "InStock" : "OutOfStock",
              brand: "Ashraf Furnitures",
              category: p.category,
              rating: p.rating,
              reviewCount: p.reviews,
              sku: p.sku,
            })),
            "All Furniture Products"
          )
        : null,
    [products]
  );

  // A deep link can name a category before the list has loaded; keep it
  // selectable so the <select> shows the right value.
  const categoryOptions = useMemo(() => {
    const names = categories.map((c) => c.name).sort((a, b) => a.localeCompare(b));
    if (selectedCategory !== "all" && !names.includes(selectedCategory)) {
      names.unshift(selectedCategory);
    }
    return names;
  }, [categories, selectedCategory]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-100/60 via-white to-orange-100/60 overflow-hidden">
      <SEO
        title="All Products - Browse Our Furniture Collection"
        description="Browse our complete collection of premium furniture. Find the perfect pieces for your home or office - sofas, tables, chairs, bedroom sets, and more. Quality craftsmanship at competitive prices."
        keywords={[
          'furniture collection',
          'all products',
          'buy furniture online',
          'furniture catalog',
          'home furniture',
          'office furniture',
        ]}
      />

      {itemListSchema && <StructuredData data={itemListSchema} />}

      <section className="relative w-full pt-10 pb-6 sm:pt-16 sm:pb-8 lg:pt-24 lg:pb-10 px-3 sm:px-6 lg:px-8">
        {/* Static decorative backdrop — desktop only; large blurs are costly to
            rasterise on phone GPUs. */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none hidden md:block" aria-hidden>
          <div className="absolute -top-56 -right-56 w-96 h-96 bg-gradient-to-b from-amber-300/40 via-amber-200/30 to-transparent rounded-full opacity-50 blur-3xl" />
          <div className="absolute -bottom-48 -left-48 w-96 h-96 bg-gradient-to-tr from-orange-200/40 via-amber-100/30 to-transparent rounded-full opacity-45 blur-3xl" />
        </div>

        <div className="max-w-7xl mx-auto relative z-10">
          <div className="text-center space-y-1 sm:space-y-2 animate-fade-up motion-reduce:animate-none">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-400/50 rounded-full text-xs sm:text-sm">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span className="text-amber-600 font-semibold text-sm uppercase tracking-widest">
                Explore
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-5xl xl:text-6xl font-bold text-gray-900 leading-tight">
              All{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 to-orange-600">
                Products
              </span>
            </h1>

            <p className="text-xs sm:text-base lg:text-lg text-gray-600 max-w-xl mx-auto px-2 sm:px-0">
              Discover our complete collection of premium furniture pieces
            </p>

            <p className="text-xs sm:text-sm lg:text-base text-amber-600 font-semibold">
              {products.length} {products.length === 1 ? "Product" : "Products"} Available
            </p>

            <div className="h-1 w-16 bg-gradient-to-r from-orange-500 to-orange-600 rounded-full mx-auto mt-4" />
          </div>

          {/* Filters — always rendered so the layout doesn't jump while loading */}
          <div className="mt-6 sm:mt-8 relative overflow-hidden rounded-3xl border border-amber-200/60 bg-gradient-to-br from-white via-amber-50/80 to-orange-50/70 shadow-xl p-4 sm:p-6">
            <div className="relative flex items-center justify-between gap-3 mb-5 flex-col sm:flex-row">
              <div className="flex items-center gap-3 text-gray-900 justify-center sm:justify-start">
                <div className="p-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 shadow-lg">
                  <SlidersHorizontal className="w-5 h-5 text-white" />
                </div>
                <div className="text-left">
                  <h2 className="text-lg sm:text-xl font-bold text-gray-900">Filter Products</h2>
                  <p className="text-xs sm:text-sm text-gray-600">Refine the collection by category and sort order</p>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 border border-amber-200/70 text-xs sm:text-sm font-semibold text-amber-700 shadow-sm">
                <Sparkles className="w-3.5 h-3.5" />
                {products.length} visible
              </div>
            </div>

            <div className="relative grid grid-cols-1 md:grid-cols-4 gap-3 sm:gap-4">
              <label className="flex flex-col gap-2 text-sm font-semibold text-gray-700 text-left">
                <span className="uppercase tracking-wide text-[11px] text-amber-700">Category</span>
                <div className="relative group">
                  <select
                    value={selectedCategory}
                    onChange={(e) => updateFilters({ category: e.target.value })}
                    className="w-full appearance-none px-4 pr-12 py-3.5 rounded-2xl border border-amber-200/80 bg-gradient-to-br from-white to-amber-50/70 text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-400 transition-colors group-hover:border-amber-300"
                  >
                    <option value="all">All categories</option>
                    {categoryOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-amber-100 to-orange-100 text-amber-700 shadow-sm">
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </label>

              <label className="flex flex-col gap-2 text-sm font-semibold text-gray-700 text-left">
                <span className="uppercase tracking-wide text-[11px] text-amber-700">Sort by</span>
                <div className="relative group">
                  <select
                    value={selectedSort}
                    onChange={(e) => updateFilters({ sort: e.target.value as ProductSort })}
                    className="w-full appearance-none px-4 pr-12 py-3.5 rounded-2xl border border-amber-200/80 bg-gradient-to-br from-white to-amber-50/70 text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-400 transition-colors group-hover:border-amber-300"
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="price-asc">Price: Low to high</option>
                    <option value="price-desc">Price: High to low</option>
                    <option value="featured">Featured first</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-amber-100 to-orange-100 text-amber-700 shadow-sm">
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </label>

              <label className="flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-amber-200/80 bg-white/90 text-sm font-semibold text-gray-700 shadow-sm md:mt-[1.65rem] cursor-pointer hover:border-amber-300 transition-colors">
                <span className={`relative flex h-6 w-11 items-center rounded-full transition-colors ${featuredOnly ? "bg-gradient-to-r from-amber-500 to-orange-600" : "bg-gray-300"}`}>
                  <span className={`absolute h-5 w-5 rounded-full bg-white shadow-md transition-transform ${featuredOnly ? "translate-x-5" : "translate-x-0.5"}`} />
                </span>
                <input
                  type="checkbox"
                  checked={featuredOnly}
                  onChange={(e) => updateFilters({ featured: e.target.checked })}
                  className="sr-only"
                />
                <span>Featured only</span>
              </label>

              <button
                type="button"
                onClick={resetFilters}
                className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-gradient-to-r from-gray-900 to-gray-700 text-white font-semibold shadow-lg hover:shadow-xl active:opacity-90 transition-shadow md:mt-[1.65rem]"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Filters
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Products Section */}
      <section className="w-full pb-12 sm:pb-16 lg:pb-20 px-3 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          {loading ? (
            <SkeletonGrid count={pageSize} />
          ) : error ? (
            <div className="text-center py-12 sm:py-16 lg:py-24">
              <div className="text-4xl sm:text-5xl lg:text-6xl mb-3 sm:mb-4">⚠️</div>
              <h3 className="text-base sm:text-lg lg:text-2xl font-bold text-gray-900 mb-2 px-2 sm:px-0">
                {error}
              </h3>
              <button
                onClick={() => window.location.reload()}
                className="px-4 sm:px-6 py-2 sm:py-3 bg-orange-600 text-white rounded-lg font-semibold text-sm sm:text-base hover:bg-orange-700 transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : products.length > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
                {products.map((product, index) => (
                  <ProductListCard
                    key={product.id}
                    product={product}
                    priority={index < 3}
                    deferRender={index >= 6}
                    onOpen={openProduct}
                    onQuickView={openQuickView}
                    onAddToCart={addToCart}
                  />
                ))}
              </div>

              {hasMore && (
                <div ref={loaderRef} className="flex justify-center py-8 sm:py-10 min-h-[4rem]">
                  {loadingMore && (
                    <div className="flex items-center gap-2 text-amber-600">
                      <Loader className="w-5 h-5 animate-spin" />
                      <span className="text-sm font-semibold">Loading more products...</span>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12 sm:py-16 lg:py-20">
              <p className="text-base sm:text-lg lg:text-2xl text-gray-500 mb-4 px-2 sm:px-0">
                No products match the selected filters
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 sm:px-6 py-2.5 sm:py-3 bg-orange-600 text-white rounded-lg font-semibold text-sm sm:text-base hover:bg-orange-700 transition-colors"
              >
                Clear Filters
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Quick View Modal - Image Gallery Only */}
      {quickViewProduct && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto pt-20 animate-fade-in"
          onClick={closeQuickView}
          role="dialog"
          aria-modal="true"
          aria-label={quickViewProduct.name}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl overflow-hidden max-w-xl w-full"
          >
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900 line-clamp-1">
                {quickViewProduct.name}
              </h2>
              <button
                onClick={closeQuickView}
                aria-label="Close"
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors flex-shrink-0 ml-2"
              >
                <X className="w-5 h-5 text-gray-600" />
              </button>
            </div>

            <div className="p-4 max-h-[calc(100vh-200px)] overflow-y-auto">
              {quickViewProduct.images && quickViewProduct.images.length > 0 ? (
                <div className="space-y-4">
                  <div className="space-y-3">
                    <div className="w-full aspect-square bg-gradient-to-br from-amber-100 to-orange-100 rounded-lg overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing">
                      <img
                        key={quickViewImageIndex}
                        src={optimize(quickViewProduct.images[quickViewImageIndex].url, 1080)}
                        alt={quickViewProduct.name}
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-200"
                        style={{ transform: `scale(${quickViewZoom})` }}
                      />
                    </div>

                    <div className="flex items-center justify-center gap-4">
                      <button
                        onClick={() => setQuickViewZoom((z) => Math.max(1, z - 0.2))}
                        className="p-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded-lg transition-colors active:scale-95"
                        title="Zoom Out"
                      >
                        <ZoomOut className="w-5 h-5" />
                      </button>
                      <span className="text-sm font-semibold text-gray-700 w-16 text-center">
                        {Math.round(quickViewZoom * 100)}%
                      </span>
                      <button
                        onClick={() => setQuickViewZoom((z) => Math.min(3, z + 0.2))}
                        className="p-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors active:scale-95"
                        title="Zoom In"
                      >
                        <ZoomIn className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => setQuickViewZoom(1)}
                        className="ml-2 px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-900 rounded-lg transition-colors active:scale-95"
                        title="Reset Zoom"
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  {quickViewProduct.images.length > 1 && (
                    <div className="grid grid-cols-4 gap-3">
                      {quickViewProduct.images.map((img, index) => (
                        <button
                          key={index}
                          onClick={() => {
                            setQuickViewImageIndex(index);
                            setQuickViewZoom(1);
                          }}
                          className={`aspect-square rounded-lg overflow-hidden border-2 transition-colors ${
                            quickViewImageIndex === index
                              ? "border-amber-600 shadow-md"
                              : "border-gray-200 hover:border-gray-300"
                          }`}
                        >
                          <img
                            src={optimize(img.url, 200)}
                            alt={`${quickViewProduct.name} - ${index + 1}`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-full aspect-square bg-gradient-to-br from-amber-100 to-orange-100 rounded-lg flex items-center justify-center text-6xl">
                  🛋️
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
