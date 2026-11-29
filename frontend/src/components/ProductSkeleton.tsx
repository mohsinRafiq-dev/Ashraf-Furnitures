/**
 * Loading placeholders. Pure CSS (`animate-pulse` is an opacity animation the
 * compositor runs off the main thread) — the previous version drove 9
 * background-position animations per card from JS, which repainted every frame
 * exactly while the page was trying to load.
 */
export const ProductSkeleton = () => {
  return (
    <div
      className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 flex flex-col h-full animate-pulse"
      aria-hidden="true"
    >
      <div className="w-full aspect-square bg-gradient-to-br from-amber-50 to-orange-50" />
      <div className="p-4 sm:p-5 space-y-3">
        <div className="h-4 rounded bg-gray-200 w-3/4" />
        <div className="h-4 rounded bg-gray-200 w-1/2" />
        <div className="h-5 rounded-full bg-gray-100 w-20" />
        <div className="h-10 rounded-xl bg-gray-200 w-full mt-2" />
      </div>
    </div>
  );
};

export const SkeletonGrid = ({ count = 12 }: { count?: number }) => {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8"
      role="status"
      aria-label="Loading products"
    >
      {[...Array(count)].map((_, i) => (
        <ProductSkeleton key={i} />
      ))}
    </div>
  );
};
