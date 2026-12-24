// The real photos on the homepage (data/homepage-photos.json): taken by the listed businesses themselves and chosen by hand.
//   hero  = shown in turn, in this order     tiles = a few per service, the first one shows first
// Each entry: id (Google place ID), v (stored photo version), n (photo number), pos (optional: which part to keep when cropped).
// scripts/photos.ts never refreshes these businesses' photos, so a chosen photo can't be replaced by another one unseen.
// To change one, pick it on /photo-review/ and copy its id, version and number from the photo's address.
import fs from 'node:fs';
export interface HomePhoto { id: string; v: string; n: number; name?: string; pos?: string }
interface File { hero: HomePhoto[]; tiles: Record<string, HomePhoto[]> }
let F: File | undefined;
export const homePhotos = (): File => {
  if (F) return F;
  try { F = JSON.parse(fs.readFileSync('data/homepage-photos.json', 'utf8')); } catch { F = { hero: [], tiles: {} }; }
  return F!;
};
export const pinnedPhotos = () => new Set([...homePhotos().hero, ...Object.values(homePhotos().tiles).flat()].map((x) => x.id));
