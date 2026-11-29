import { useEffect } from "react";

interface SplashScreenProps {
  onComplete: () => void;
}

// Long enough to register the brand, short enough not to feel like a wait.
const SPLASH_DURATION_MS = 1200;

/**
 * Brand splash. Everything here is CSS animation on opacity/transform (run by
 * the compositor), so it stays smooth while the app boots underneath it. The
 * previous version re-rendered React every 30 ms for the progress bar and
 * animated blur/drop-shadow filters, which competed with the very startup work
 * it was covering for.
 */
export default function SplashScreen({ onComplete }: SplashScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, SPLASH_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      className="fixed inset-0 z-50 bg-white flex items-center justify-center overflow-hidden"
      role="presentation"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white via-amber-50/40 to-blue-50/30" />

      <div className="relative z-10 flex flex-col items-center justify-center">
        <div className="relative mb-8 animate-fade-up motion-reduce:animate-none">
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(251, 191, 36, 0.22) 0%, transparent 70%)",
            }}
          />
          <img
            src="/logo-mini.webp"
            alt="Ashraf Furnitures Logo"
            width={160}
            height={160}
            decoding="async"
            className="relative w-40 h-40 object-contain drop-shadow-[0_10px_30px_rgba(251,191,36,0.35)]"
          />
        </div>

        <div
          className="text-center space-y-2 mb-8 animate-fade-up motion-reduce:animate-none"
          style={{ animationDelay: "150ms" }}
        >
          <h1 className="text-5xl md:text-6xl font-black tracking-tight">
            <span className="bg-gradient-to-r from-amber-500 via-amber-600 to-orange-500 bg-clip-text text-transparent">
              ASHRAF
            </span>
          </h1>
          <h2 className="text-3xl md:text-4xl font-bold tracking-wide">
            <span style={{ color: "#1f2e61" }}>FURNITURES</span>
          </h2>

          <div className="flex items-center justify-center gap-3 pt-4">
            <div className="h-px w-12 bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
            <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <div
              className="h-px w-12"
              style={{
                background:
                  "linear-gradient(to right, transparent, rgba(31, 46, 97, 0.6), transparent)",
              }}
            />
          </div>

          <p className="text-gray-600 text-sm md:text-base font-medium tracking-widest uppercase pt-2">
            Premium Quality Living
          </p>
        </div>

        <div className="w-48 h-1 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full w-full rounded-full origin-left"
            style={{
              background: "linear-gradient(to right, #f59e0b, #f97316, #1f2e61)",
              animation: `splash-progress ${SPLASH_DURATION_MS}ms ease-out both`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
