"use client";

import { useEffect, useRef, useState } from "react";

const ANIMATION_PATH = "/loader/bigmax-orbit.json";
const STATIC_PATH = "/loader/bigmax-orbit-static.svg";

/**
 * Branded full-page loader (BigMax Orbit, for light backgrounds). Use it only while the app itself
 * starts, such as confirming the staff session. Content areas with a known layout use Skeleton.
 *
 * The static frame paints immediately. The animation player (~46 KB) and file (~28 KB) load only
 * after mount, and replace the frame if loading is still going when they arrive; nothing waits for
 * the animation. Reduced motion, or a failed load, keeps the static frame. Unmounting stops it.
 */
/** `label` is announced to screen readers only. */
export function BrandLoader({ label }: { label: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;

    import("lottie-web/build/player/lottie_light")
      .then(({ default: lottie }) => {
        if (cancelled || !containerRef.current) return;
        const animation = lottie.loadAnimation({
          container: containerRef.current,
          renderer: "svg",
          loop: true,
          autoplay: true,
          path: ANIMATION_PATH,
          rendererSettings: { preserveAspectRatio: "xMidYMid meet" },
        });
        animation.addEventListener("DOMLoaded", () => setAnimated(true));
        destroy = () => animation.destroy();
      })
      .catch(() => undefined); // Static frame stays; a loader must never break the page.

    return () => {
      cancelled = true;
      destroy?.();
      setAnimated(false);
    };
  }, []);

  return (
    <div role="status" className="animate-reveal">
      <span className="sr-only">{label}</span>
      <div className="relative aspect-[260/166] w-28 sm:w-32">
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny local SVG, no optimisation needed */}
        <img src={STATIC_PATH} alt="" aria-hidden="true" className={animated ? "hidden" : "size-full"} />
        <div ref={containerRef} aria-hidden="true" className={animated ? "absolute inset-0" : "absolute inset-0 opacity-0"} />
      </div>
    </div>
  );
}
