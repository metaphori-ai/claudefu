// In-order letter matching for the agent finder (CMD-F).
//
//   "ja"  matches "yojana"          (letters in order, gaps allowed)
//   "ta-" matches "ta-bff", "ta-fe" (prefix)
//   "bff" matches "ss-bff", "ta-bff" (substring)
//
// Ranking, best first: prefix → contiguous substring (earlier is better) →
// scattered letters (tighter span, then earlier start). Ties keep input order.

export interface FuzzyMatch {
  positions: number[]; // indices in `text` that matched, for highlighting
  tier: 0 | 1 | 2;     // 0 prefix, 1 substring, 2 scattered
  rank: number;        // lower is better within a tier
}

export function fuzzyMatch(query: string, text: string): FuzzyMatch | null {
  const q = query.toLowerCase().replace(/\s+/g, '');
  const t = text.toLowerCase();
  if (q === '') return { positions: [], tier: 0, rank: 0 };

  const at = t.indexOf(q);
  if (at >= 0) {
    const positions = Array.from({ length: q.length }, (_, i) => at + i);
    return { positions, tier: at === 0 ? 0 : 1, rank: at };
  }

  const positions: number[] = [];
  let from = 0;
  for (const ch of q) {
    const idx = t.indexOf(ch, from);
    if (idx < 0) return null;
    positions.push(idx);
    from = idx + 1;
  }
  const span = positions[positions.length - 1] - positions[0];
  return { positions, tier: 2, rank: span * 1000 + positions[0] };
}

export function fuzzyFilter<T>(
  query: string,
  items: T[],
  getText: (item: T) => string
): { item: T; match: FuzzyMatch }[] {
  const results: { item: T; match: FuzzyMatch; order: number }[] = [];
  items.forEach((item, order) => {
    const match = fuzzyMatch(query, getText(item));
    if (match) results.push({ item, match, order });
  });
  results.sort((a, b) =>
    a.match.tier - b.match.tier || a.match.rank - b.match.rank || a.order - b.order
  );
  return results.map(({ item, match }) => ({ item, match }));
}
