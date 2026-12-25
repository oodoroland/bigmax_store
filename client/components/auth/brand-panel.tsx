import Image, { getImageProps } from "next/image";

// 1x1 transparent GIF: what smaller screens load instead of the photo (the panel is hidden there).
const BLANK_IMAGE = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const DESKTOP_QUERY = "(min-width: 1024px)";

/**
 * Left half of the staff sign-in screen (desktop only). The photo is served through <picture>
 * with a desktop-only <source>, so phones never download it (PRD NFR-03 mobile load time).
 * On desktop it is the LCP element, so it is fetched eagerly at high priority.
 */
export function BrandPanel() {
  const {
    props: { srcSet, sizes },
  } = getImageProps({
    src: "/images/staff-counter.webp",
    alt: "",
    width: 1135,
    height: 1386,
    sizes: "46vw",
  });

  return (
    <aside className="relative hidden w-[46%] shrink-0 overflow-hidden bg-navy lg:block">
      <picture>
        <source media={DESKTOP_QUERY} srcSet={srcSet} sizes={sizes} />
        <img
          src={BLANK_IMAGE}
          alt=""
          width={1135}
          height={1386}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 size-full object-cover object-top"
        />
      </picture>
      {/* Keeps the logo legible over the ceiling lights. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(11_29_51/0.5)_0%,transparent_20%)]"
      />

      <Image
        src="/brand/bigmax-logo-dark.svg"
        alt="BigMax Phones & Accessories"
        width={192}
        height={62}
        unoptimized
        loading="eager"
        className="absolute top-7 left-9 h-auto w-48"
      />

      {/* The scrim travels with the text, so it stays legible over the bright product boxes on short screens. */}
      <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(to_bottom,transparent_0%,rgb(11_29_51/0.55)_45%,rgb(11_29_51/0.85)_100%)] px-9 pt-24 pb-9 text-white [text-shadow:0_1px_12px_rgb(11_29_51/0.55)]">
        <p className="text-display tracking-tight">Your store. In sync.</p>
        <p className="mt-2 text-h3 font-normal text-white/95">
          Manage orders, payments and inventory in one place.
        </p>
      </div>
    </aside>
  );
}
