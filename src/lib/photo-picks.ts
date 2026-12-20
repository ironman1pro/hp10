// Hand-picked photos (data/photo-picks.json): { "<place id>": <photo number 1-5> } — 0 means none of its photos is good
// enough. Chosen on the photo review pages (src/pages/photo-review/[n].astro).
import fs from 'node:fs';
let P: Record<string, number> | undefined;
export const readJson = (): Record<string, number> => {
  if (P) return P;
  try { P = JSON.parse(fs.readFileSync('data/photo-picks.json', 'utf8')); } catch { P = {}; }
  return P!;
};
