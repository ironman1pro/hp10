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
    ['plumber-repairing-shower-valve', 'Plumber repairing a shower valve in a tiled bathroom'],
  ]),
  electricians: set([
    ['electrician-working-on-garage-breaker-panel', 'Electrician working on a breaker panel in a garage'],
    ['electrician-installing-ceiling-light-fixture', 'Electrician installing a ceiling light fixture'],
    ['electrician-wiring-wall-outlet', 'Electrician wiring a wall outlet'],
    ['electrician-testing-outdoor-outlet', 'Electrician testing an outdoor outlet with a multimeter'],
    ['electrician-installing-ev-charger', 'Electrician installing an EV charger in a garage'],
    ['electrician-installing-recessed-lighting', 'Electrician installing recessed lighting in a living room'],
    ['electrician-talking-with-homeowner', 'Electrician talking with a homeowner next to an electrical panel'],
    ['electrician-installing-porch-light', 'Electrician installing a porch light'],
    ['electrician-running-wire-during-remodel', 'Electrician running wire through a wall during a remodel'],
    ['electrician-wiring-breaker-box', 'Electrician wiring a breaker box'],
  ]),
  'garage-doors': set([
    ['garage-door-technician-repairing-spring', 'Garage door technician repairing a garage door spring'],
    ['garage-door-technician-installing-new-door', 'Technician installing a new garage door'],
    ['garage-door-technician-adjusting-opener', 'Technician adjusting a garage door opener'],
    ['garage-door-technician-servicing-rollers-and-track', 'Technician servicing garage door rollers and track'],
    ['garage-door-technician-on-ladder-in-garage', 'Garage door technician working on a ladder'],
    ['new-white-garage-door-with-technician', 'New white garage door with the technician beside it'],
    ['garage-door-technician-testing-remote', 'Technician testing a garage door with a remote'],
    ['garage-door-technician-replacing-panel', 'Technician replacing a garage door panel'],
    ['garage-door-technician-lubricating-hinges', 'Technician lubricating garage door hinges'],
    ['home-with-newly-installed-garage-door', 'Home with a newly installed garage door'],
  ]),
  'painters': set([
    ['painter-painting-window-trim-on-ladder', 'House painter painting window trim from a ladder'],
    ['painter-painting-exterior-siding', 'Painter painting the exterior siding of a house'],
    ['painter-painting-bedroom-accent-wall', 'Painter rolling a bedroom accent wall'],
    ['painter-painting-kitchen-cabinets', 'Painter painting kitchen cabinets'],
    ['painter-rolling-paint-onto-wall', 'Painter rolling fresh paint onto a wall'],
    ['painter-taping-off-trim', 'Painter taping off trim before painting'],
    ['painter-cutting-in-ceiling-edge', 'Painter cutting in along a ceiling edge'],
    ['painter-rolling-living-room-wall', 'Painter rolling a living room wall'],
    ['painter-showing-color-swatches-to-homeowner', 'Painter showing paint color swatches to a homeowner'],
    ['painter-spraying-backyard-fence', 'Painter spraying a backyard fence'],
  ]),
  'pest-control': set([
    ['pest-control-technician-spraying-front-door', 'Pest control technician spraying around a front door'],
    ['pest-control-technician-inspecting-wood-for-termites', 'Technician inspecting wood for termites'],
    ['pest-control-technician-checking-crawl-space', 'Technician checking a crawl space'],
    ['pest-control-technician-treating-garage-edge', 'Technician treating the edge of a garage'],
    ['pest-control-technician-spraying-foundation', 'Technician spraying along a home foundation'],
    ['pest-control-technician-talking-with-homeowner', 'Pest control technician talking with a homeowner'],
    ['pest-control-technician-inspecting-under-sink', 'Technician inspecting under a kitchen sink'],
    ['pest-control-technician-walking-yard-with-sprayer', 'Technician walking a yard with a backpack sprayer'],
    ['pest-control-technician-checking-attic', 'Technician checking an attic with a flashlight'],
    ['pest-control-technician-placing-bait-station', 'Technician placing a bait station by a fence'],
  ]),
  'movers': set([
    ['movers-carrying-sofa-out-of-house', 'Movers carrying a sofa out of a house'],
    ['movers-loading-moving-truck', 'Movers loading boxes into a moving truck'],
    ['mover-wrapping-furniture-in-blankets', 'Mover wrapping furniture in moving blankets'],
    ['movers-carrying-dresser-up-steps', 'Movers carrying a dresser up front steps'],
    ['mover-stacking-boxes-in-living-room', 'Mover stacking boxes in an empty living room'],
    ['mover-using-dolly-on-driveway', 'Mover using a dolly with boxes on a driveway'],
    ['movers-carrying-mattress-through-doorway', 'Movers carrying a mattress through a doorway'],
    ['mover-taping-moving-box', 'Mover taping a moving box'],
    ['movers-unloading-truck-at-new-home', 'Movers unloading a truck at a new home'],
    ['mover-packing-dishes-into-box', 'Mover packing dishes into a box'],
  ]),
  'house-cleaners': set([
    ['house-cleaner-wiping-kitchen-countertop', 'House cleaner wiping a kitchen countertop'],
    ['house-cleaner-vacuuming-living-room-rug', 'House cleaner vacuuming a living room rug'],
    ['house-cleaner-mopping-hardwood-floor', 'House cleaner mopping a hardwood floor'],
    ['house-cleaner-cleaning-bathroom-mirror', 'House cleaner cleaning a bathroom mirror'],
    ['house-cleaner-making-bed', 'House cleaner making a bed'],
    ['house-cleaner-scrubbing-kitchen-sink', 'House cleaner scrubbing a kitchen sink'],
    ['house-cleaners-cleaning-kitchen-together', 'Two house cleaners cleaning a kitchen'],
    ['house-cleaner-dusting-shelves', 'House cleaner dusting living room shelves'],
    ['house-cleaner-washing-windows', 'House cleaner washing windows'],
    ['house-cleaner-carrying-cleaning-supplies', 'House cleaner carrying a caddy of cleaning supplies'],
  ]),
  'landscapers': set([
    ['landscaper-mowing-front-lawn', 'Landscaper mowing a front lawn'],
    ['landscaper-trimming-hedges', 'Landscaper trimming hedges'],
    ['landscaper-planting-flowers', 'Landscaper planting flowers in a garden bed'],
    ['landscaper-laying-mulch', 'Landscaper laying mulch around shrubs'],
    ['landscaper-installing-sprinkler-lines', 'Landscaper installing sprinkler lines'],
    ['arborist-trimming-tree-branch', 'Arborist trimming a tree branch'],
    ['landscaper-laying-sod', 'Landscaper laying new sod'],
    ['landscaper-pruning-roses', 'Landscaper pruning roses'],
    ['landscaper-edging-lawn-along-driveway', 'Landscaper edging a lawn along a driveway'],
    ['landscaper-raking-new-front-yard', 'Landscaper raking a newly landscaped front yard'],
  ]),
  'roofers': set([
    ['roofer-nailing-asphalt-shingles', 'Roofer nailing asphalt shingles'],
    ['roofers-working-on-roof', 'Two roofers working on a roof'],
    ['roofer-inspecting-shingle-damage', 'Roofer inspecting shingle damage'],
    ['roofer-installing-gutter', 'Roofer installing a gutter'],
    ['roofer-carrying-shingles-up-ladder', 'Roofer carrying shingles up a ladder'],
    ['roofers-installing-new-roof', 'Roofers installing a new roof'],
    ['roofer-sealing-roof-vent', 'Roofer sealing around a roof vent'],
    ['roofer-talking-with-homeowner', 'Roofer talking with a homeowner in the front yard'],
    ['roofer-repairing-tile-roof', 'Roofer working on a tile roof'],
    ['roofer-laying-architectural-shingles', 'Roofer laying architectural shingles'],
  ]),
  'hvac': set([
    ['hvac-technician-servicing-outdoor-ac-unit', 'HVAC technician servicing an outdoor AC unit'],
    ['hvac-technician-replacing-furnace-filter', 'HVAC technician replacing a furnace air filter'],
    ['hvac-technician-checking-refrigerant-gauges', 'HVAC technician checking refrigerant gauges'],
    ['hvac-technician-adjusting-thermostat', 'HVAC technician adjusting a thermostat'],
    ['hvac-technician-cleaning-ceiling-vent', 'HVAC technician cleaning a ceiling air vent'],
    ['hvac-technician-inspecting-furnace', 'HVAC technician inspecting a furnace in a basement'],
    ['hvac-technician-installing-mini-split', 'HVAC technician installing a ductless mini-split'],
    ['hvac-technician-explaining-repair-to-homeowner', 'HVAC technician explaining a repair to a homeowner'],
    ['hvac-technician-cleaning-ac-coils', 'HVAC technician cleaning AC unit coils'],
    ['hvac-technician-carrying-equipment', 'HVAC technician carrying equipment along a side yard'],
  ]),
};

/** Fallback photo number `n` for a trade (wraps around); the trade's main photo if it has no set yet. */
export function fallbackPhoto(svc: Service, n: number): Photo {
  const list = FALLBACKS[svc.slug];
  return list?.length ? list[((n % list.length) + list.length) % list.length] : { src: svc.photo, alt: svc.alt };
}
export const fallbackCount = (svc: Service) => FALLBACKS[svc.slug]?.length || 1;
export const small = (src: string) => src.replace('.webp', '-480w.webp');
