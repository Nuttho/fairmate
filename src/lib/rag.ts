import type { Chunk, Source } from "./types";
export function chunkPage(text: string, size = 1000, overlap = 160): string[] {
  const s = text
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
  const out: string[] = [];
  for (let i = 0; i < s.length;) {
    let end = Math.min(i + size, s.length);
    if (end < s.length) {
      const cut = Math.max(s.lastIndexOf(". ", end), s.lastIndexOf("\n", end));
      if (cut > i + size / 2) end = cut + 1;
    }
    out.push(s.slice(i, end).trim());
    if (end === s.length) break;
    i = end - overlap;
  }
  return out.filter(Boolean);
}
export function cosine(a: number[], b: number[]) {
  if (a.length !== b.length || !a.length) return 0;
  return (
    a.reduce((s, x, i) => s + x * b[i], 0) /
    (Math.hypot(...a) * Math.hypot(...b) || 1)
  );
}
export function retrieve(chunks: Chunk[], v: number[], limit = 6) {
  return chunks
    .map((c) => ({ ...c, score: cosine(c.vector, v) }))
    .filter((c) => c.score >= 0.32)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
export function validateSources(sources: Source[], chunks: Chunk[]): Source[] {
  return sources.flatMap((s) => {
    const c = chunks.find((c) => c.id === s.id);
    return c && s.quote.trim() && c.text.includes(s.quote)
      ? [
          {
            id: c.id,
            name: c.name,
            page: c.page,
            quote: s.quote,
            interpretation: s.interpretation,
          },
        ]
      : [];
  });
}
export function directGhostwriting(s: string) {
  return /((보고서|발표문|서론|본론|결론|과제|답안).{0,30}(대신|써\s*줘|작성해|완성해|만들어\s*줘))|((대신|제출용).{0,30}(써|작성|완성))/.test(
    s,
  );
}
