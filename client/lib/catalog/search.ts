/** Accent- and case-insensitive search text: "Écouteurs " → "ecouteurs". */
export function normalizeSearch(text: string): string {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

/** Whether a catalog item's name or slug contains the (already normalized) search text. */
export function matchesNameOrSlug(item: { name: string; slug: string }, needle: string): boolean {
  return normalizeSearch(item.name).includes(needle) || item.slug.includes(needle);
}
