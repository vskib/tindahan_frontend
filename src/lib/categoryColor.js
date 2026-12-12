// Sachet colours. Each keeps white text readable (contrast of at least 4.5:1).
const COLORS = ['#c2272d', '#1d5fa8', '#0f7173', '#6d3fa0', '#a8276b', '#b4500b', '#1e7a46', '#7a4b2a'];
const KNOWN = {
  beverages: COLORS[0], 'canned goods': COLORS[1], dairy: COLORS[2], household: COLORS[3],
  'personal care': COLORS[4], 'rice & noodles': COLORS[5], snacks: COLORS[6],
};
const NONE = '#475569';

/** The same category always gets the same colour, on every screen and device. */
export function categoryColor(category) {
  const key = category?.trim().toLowerCase();
  if (!key) return NONE;
  if (KNOWN[key]) return KNOWN[key];
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}
