export function similar(a, b) {
  const grams = (s) => {
    const t = s
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}]/gu, "");
    return new Set(
      Array.from({ length: Math.max(1, t.length - 2) }, (_, i) =>
        t.slice(i, i + 3),
      ),
    );
  };
  const x = grams(a),
    y = grams(b);
  return (
    (2 * [...x].filter((v) => y.has(v)).length) / (x.size + y.size) >= 0.78
  );
}
