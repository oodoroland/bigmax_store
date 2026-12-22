"use client";

import { Button } from "@/components/ui/button";

export default function RouteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-4 px-5 py-12 sm:px-8">
      <h1 className="text-h1 text-ink">Something went wrong</h1>
      <p className="text-ink-muted">Please try again. If the problem continues, contact BigMax support.</p>
      <Button onClick={reset} className="w-fit">
        Try again
      </Button>
    </main>
  );
}
