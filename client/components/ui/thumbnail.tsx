import Image from "next/image";
import { ImageIcon } from "@/components/icons";

/**
 * Square image box for catalog rows (category image, brand logo). `src` stays empty until uploads
 * ship (roadmap 1.3): the box then shows a placeholder icon. Decorative (alt=""), because the
 * item's name is always next to it.
 */
export function Thumbnail({ src, className }: { src?: string | null; className: string }) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-canvas text-line-strong ring-1 ring-line ring-inset ${className}`}
    >
      {src ? <Image src={src} alt="" fill sizes="48px" className="object-cover" /> : <ImageIcon className="size-5" />}
    </span>
  );
}
