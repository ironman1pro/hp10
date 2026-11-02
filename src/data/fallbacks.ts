// Fallback photos: shown when a business has no Google photo (or its photo breaks).
// Up to 10 per trade, so rows on one list never repeat. Files live in public/images/pros/ (960w + -480w).
import type { Service } from './services';

export interface Photo { src: string; alt: string }
const set = (pairs: [string, string][]): Photo[] => pairs.map(([file, alt]) => ({ src: `/images/pros/${file}.webp`, alt }));

export const FALLBACKS: Record<string, Photo[]> = {
  plumbers: set([
    ['plumber-fixing-pipes-under-kitchen-sink', 'Plumber fixing the pipes under a kitchen sink'],
    ['plumber-replacing-bathroom-faucet', 'Plumber replacing a bathroom faucet'],
    ['plumber-installing-water-heater', 'Plumber installing a water heater in a garage'],
    ['plumber-clearing-drain-with-snake', 'Plumber clearing a floor drain with a drain snake'],
    ['plumber-explaining-repair-to-homeowner', 'Plumber explaining a repair to a homeowner'],
    ['plumber-soldering-copper-pipe', 'Plumber soldering a copper pipe'],
    ['plumber-repairing-toilet-tank', 'Plumber repairing a toilet tank'],
    ['plumber-arriving-with-toolbox', 'Plumber arriving at a home with a tool bag'],
    ['plumber-fixing-laundry-sink-drain', 'Plumber fixing a laundry sink drain'],
    ['plumber-testing-water-pressure', 'Plumber testing water pressure at an outdoor spigot'],
  ]),
};

/** Fallback photo number `n` for a trade (wraps around); the trade's main photo if it has no set yet. */
export function fallbackPhoto(svc: Service, n: number): Photo {
  const list = FALLBACKS[svc.slug];
  return list?.length ? list[((n % list.length) + list.length) % list.length] : { src: svc.photo, alt: svc.alt };
}
export const fallbackCount = (svc: Service) => FALLBACKS[svc.slug]?.length || 1;
export const small = (src: string) => src.replace('.webp', '-480w.webp');
