/** Page title block shared by the staff sign-in screens. */
export function AuthHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h1 className="text-display tracking-tight text-ink">{title}</h1>
      <p className="mt-2 text-h3 font-normal text-ink-muted">{subtitle}</p>
    </div>
  );
}
