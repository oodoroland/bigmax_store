import Link from "next/link";
import { buttonClassName } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-4 px-5 py-12 sm:px-8">
      <h1 className="text-h1 text-ink">Page not found</h1>
      <p className="text-ink-muted">The page you are looking for does not exist or is no longer available.</p>
      <Link href="/" className={`${buttonClassName()} w-fit`}>
        Back to home
      </Link>
    </main>
  );
}
