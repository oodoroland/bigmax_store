import Image from "next/image";
import { ImageIcon } from "@/components/icons";

/**
 * Category thumbnail box. `src` stays empty until category images ship with uploads (roadmap 1.3);
 * until then the box shows a placeholder, so rows keep their final layout.
 * Decorative (`alt=""`): the category name is always next to it.
 */
export function CategoryImage({ src, className }: { src?: string | null; className: string }) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-canvas text-line-strong ring-1 ring-line ring-inset ${className}`}
    >
      {src ? <Image src={src} alt="" fill sizes="48px" className="object-cover" /> : <ImageIcon className="size-5" />}
    </span>
  );
}
