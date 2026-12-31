import type { Week } from './hours';
import type { ServeCity } from './service-area';

/** Changes made by hand in the admin (functions/api/admin/override.ts). They win over Google until undone there. */
export interface Override { hide?: boolean; description?: string; photo?: string; noPhotos?: boolean; at?: string; // at: day of the last change
  name?: string; phone?: string; website?: string; street?: string; zip?: string; hours?: Week;
  service?: string; place?: string; // place: "tx/austin"
  rating?: number; reviews?: number; // only for businesses typed in by hand: Google's numbers are never changed
  serviceArea?: boolean; // true = hide street, ZIP, map and directions; false = show the address even if the listing asked to hide it
  servesCities?: ServeCity[]; servesStates?: string[] }
