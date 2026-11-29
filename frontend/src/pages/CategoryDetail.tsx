import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Loader } from "lucide-react";
import {
  getCategoryBySlug,
  getCachedAllCategories,
} from "../services/firebase/categoryService";

export default function CategoryDetail() {
  const { categorySlug } = useParams<{ categorySlug: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    const goToCategory = (name: string) =>
      navigate(`/products?category=${encodeURIComponent(name)}`, { replace: true });

    const redirectToProducts = async () => {
      try {
        if (!categorySlug) {
          navigate("/categories", { replace: true });
          return;
        }

        // Most visitors already have the category list cached — redirect
        // without a network round-trip.
        const slug = categorySlug.toLowerCase();
        const cached = getCachedAllCategories()?.find((c) => c.slug === slug);
        if (cached) {
          goToCategory(cached.name);
          return;
        }

        const selectedCategory = await getCategoryBySlug(categorySlug);
        if (cancelled) return;

        if (!selectedCategory) {
          navigate("/categories", { replace: true });
          return;
        }

        goToCategory(selectedCategory.name);
      } catch (error) {
        console.error("Error redirecting category route:", error);
        if (!cancelled) {
          navigate("/categories", { replace: true });
        }
      }
    };

    redirectToProducts();

    return () => {
      cancelled = true;
    };
  }, [categorySlug, navigate]);

  return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <Loader className="w-12 h-12 text-amber-600 animate-spin" />
    </div>
  );
}
