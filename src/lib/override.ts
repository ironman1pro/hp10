import type { Week } from './hours';
import type { ServeCity } from './service-area';

/** Changes made by hand in the admin (functions/api/admin/override.ts). They win over Google until undone there. */
export interface Override { hide?: boolean; description?: string; photo?: string; noPhotos?: boolean; at?: string; // at: day of the last change
  off?: 'admin' | 'block'; // why it is hidden: admin Remove can be re-added; a block stays off
  name?: string; phone?: string; website?: string; street?: string; zip?: string; hours?: Week;
  service?: string; place?: string; // place: "tx/austin"
  rating?: number; reviews?: number; // only for businesses typed in by hand: Google's numbers are never changed
  serviceArea?: boolean; // true = hide street, ZIP, map and directions; false = show the address even if the listing asked to hide it
  servesCities?: ServeCity[]; servesStates?: string[];
  servesText?: string } // own wording instead of the list of cities, e.g. "Serving the Branson area". Set in data/overrides.json; the admin keeps it

/** A takedown, spam, or quality block. Re-adding must not bring this business back. Older hides with no reason are admin removals. */
export const blocked = (o?: { hide?: boolean; off?: string }) => !!o?.hide && o.off === 'block';
