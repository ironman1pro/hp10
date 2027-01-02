// The 10 services. Order here is the order used on the site and in the daily queue.
// `match` = words found in a Google Maps category that map a business to this service.
export interface Service {
  slug: string;
  title: string; // "Plumbers" (used in titles and H1)
  btn: string; // short label on tiles and buttons
  hint: string;
  ask: string; // "a plumber" -> "Where do you need a plumber?"
  low: string; // plural, lower case
  one: string; // singular, lower case
  schema: string; // schema.org LocalBusiness subtype
  emerg: boolean; // show 24/7 questions
  photo: string;
  alt: string;
  query: string; // what the scraper searches for
  trade: string; // short trade name: "Plumbing specialist", "Also does: HVAC"
  match: string[];
}

export const SERVICES: Service[] = [
  { slug: 'plumbers', trade: 'Plumbing', title: 'Plumbers', btn: 'Plumber', hint: 'Leaks and clogs', ask: 'a plumber', low: 'plumbers', one: 'plumber', schema: 'Plumber', emerg: true,
    photo: '/images/plumber-fixing-kitchen-sink.webp', alt: 'Plumber fixing the pipes under a kitchen sink',
    query: 'plumbers', match: ['plumber', 'plumbing', 'drainage service', 'water heater', 'septic', 'sewer'] },
  { slug: 'electricians', trade: 'Electrical', title: 'Electricians', btn: 'Electrician', hint: 'Outlets and panels', ask: 'an electrician', low: 'electricians', one: 'electrician', schema: 'Electrician', emerg: true,
    photo: '/images/electrician-testing-electrical-panel.webp', alt: 'Electrician testing a home electrical panel',
    query: 'electricians', match: ['electrician', 'electrical installation', 'electrical repair', 'electrical contractor'] },
  { slug: 'hvac', trade: 'HVAC', title: 'HVAC Contractors', btn: 'Heating & AC', hint: 'AC and heating', ask: 'heating & AC help', low: 'HVAC contractors', one: 'HVAC contractor', schema: 'HVACBusiness', emerg: true,
    photo: '/images/hvac-technician-servicing-ac-unit.webp', alt: 'HVAC technician checking an outdoor AC unit',
    query: 'hvac contractors', match: ['hvac', 'air conditioning', 'heating contractor', 'furnace', 'heat pump', 'mechanical contractor', 'duct cleaning', 'air duct'] },
  { slug: 'roofers', trade: 'Roofing', title: 'Roofers', btn: 'Roofer', hint: 'Leaks and new roofs', ask: 'a roofer', low: 'roofers', one: 'roofer', schema: 'RoofingContractor', emerg: false,
    photo: '/images/roofer-installing-shingles.webp', alt: 'Roofer installing new shingles on a house roof',
    query: 'roofers', match: ['roofing', 'roofer', 'siding contractor', 'gutter service'] },
  { slug: 'landscapers', trade: 'Landscaping', title: 'Landscapers', btn: 'Lawn & Garden', hint: 'Lawns and yards', ask: 'lawn & garden help', low: 'landscapers', one: 'landscaper', schema: 'HomeAndConstructionBusiness', emerg: false,
    photo: '/images/landscaper-mowing-lawn.webp', alt: 'Landscaper mowing a front lawn',
    query: 'landscapers', match: ['landscap', 'lawn care', 'gardener', 'tree service', 'sprinkler'] },
  { slug: 'house-cleaners', trade: 'Cleaning', title: 'House Cleaners', btn: 'House Cleaning', hint: 'Regular or deep cleans', ask: 'a house cleaner', low: 'house cleaners', one: 'house cleaner', schema: 'HomeAndConstructionBusiness', emerg: false,
    photo: '/images/house-cleaner-cleaning-kitchen.webp', alt: 'House cleaner wiping a kitchen counter',
    query: 'house cleaning service', match: ['house cleaning', 'cleaning service', 'maid', 'cleaners', 'janitorial'] },
  { slug: 'painters', trade: 'Painting', title: 'Painters', btn: 'Painter', hint: 'Inside and outside', ask: 'a painter', low: 'painters', one: 'painter', schema: 'HousePainter', emerg: false,
    photo: '/images/house-painter-painting-living-room.webp', alt: 'Painter rolling green paint onto a living room wall',
    query: 'house painters', match: ['painter', 'painting'] },
  { slug: 'pest-control', trade: 'Pest control', title: 'Pest Control Companies', btn: 'Pest Control', hint: 'Bugs and termites', ask: 'pest control', low: 'pest control companies', one: 'pest control company', schema: 'HomeAndConstructionBusiness', emerg: false,
    photo: '/images/pest-control-technician-treating-home.webp', alt: 'Pest control technician spraying around a home’s foundation',
    query: 'pest control', match: ['pest control', 'exterminator', 'termite', 'animal control', 'wildlife'] },
  { slug: 'garage-doors', trade: 'Garage doors', title: 'Garage Door Companies', btn: 'Garage Doors', hint: 'Springs and openers', ask: 'garage door help', low: 'garage door companies', one: 'garage door company', schema: 'HomeAndConstructionBusiness', emerg: true,
    photo: '/images/garage-door-repair-technician.webp', alt: 'Technician adjusting a garage door spring',
    query: 'garage door repair', match: ['garage door'] },
  { slug: 'movers', trade: 'Moving', title: 'Movers', btn: 'Movers', hint: 'Local and long-distance', ask: 'movers', low: 'movers', one: 'mover', schema: 'MovingCompany', emerg: false,
    photo: '/images/movers-carrying-sofa-into-home.webp', alt: 'Movers carrying furniture into a home',
    query: 'moving companies', match: ['mover', 'moving'] },
];

export const SERVICE: Record<string, Service> = Object.fromEntries(SERVICES.map((s) => [s.slug, s]));

export const HERO = {
  photo: '/images/home-service-pro-greeting-homeowner.webp',
  alt: 'Home service pro with a toolbox greeting a homeowner at her front door',
};

// Categories that contain a matching word but are not home services.
const NOT_HOME = ['dry clean', 'gutter clean', 'carpet clean', 'pressure wash', 'car wash', 'auto ', 'car detail', 'art ', 'store', 'wholesale',
  'supply', 'supplier of', 'self-storage', 'storage facility', 'restoration', 'showroom', 'rental', 'school', 'manufacturer',
  'dryer vent', 'pool clean', 'equipment supplier'];

/** Main categories that belong on a specialty list only, not on the main Top 10 (e.g. duct cleaners under HVAC). */
export const SPECIALTY_ONLY = ['duct cleaning'];
export const specialtyOnly = (category: string) => SPECIALTY_ONLY.some((x) => (category || '').toLowerCase().includes(x));

/** Map a Google Maps category (e.g. "Plumber", "Air conditioning contractor") to a service slug. */
export function serviceForCategory(category: string): string | null {
  const c = (category || '').toLowerCase();
  if (!c || NOT_HOME.some((x) => c.includes(x))) return null;
  for (const s of SERVICES) if (s.match.some((m) => c.includes(m))) return s.slug;
  return null;
}

// ---------- specialties ----------
// Narrower lists inside a service, built from Google categories (e.g. a plumber that also lists "Drainage service").
// A specialty list goes live in a city once 10+ businesses of that service list a matching category.
export interface Specialty {
  slug: string; // URL part: /tx/austin/plumbers/drain-cleaning/
  title: string; // "Drain Cleaning Services" -> "10 Best Drain Cleaning Services in Austin, TX"
  low: string; // "drain cleaning services"
  one: string; // "drain cleaning service"
  match: string[]; // words in a Google category
  query: string; // extra scraper search ("drain cleaning in Austin, TX")
}
export const SPECIALTIES: Record<string, Specialty[]> = {
  plumbers: [
    { slug: 'drain-cleaning', title: 'Drain Cleaning Services', low: 'drain cleaning services', one: 'drain cleaning service', match: ['drainage', 'drain cleaning'], query: 'drain cleaning' },
    { slug: 'water-heater', title: 'Water Heater Plumbers', low: 'water heater plumbers', one: 'water heater plumber', match: ['water heater', 'hot water system'], query: 'water heater repair' },
    { slug: 'septic-and-sewer', title: 'Septic & Sewer Services', low: 'septic and sewer services', one: 'septic and sewer service', match: ['septic', 'sewer'], query: 'sewer line repair' },
    { slug: 'water-softeners', title: 'Water Softener & Filter Installers', low: 'water softener and filter installers', one: 'water softener installer', match: ['water softening', 'water filter', 'water treatment'], query: 'water softener installation' },
    { slug: 'gas-line', title: 'Gas Line Plumbers', low: 'gas line plumbers', one: 'gas line plumber', match: ['gas installation', 'gasfitter'], query: 'gas line repair' },
  ],
  electricians: [
    { slug: 'lighting', title: 'Lighting Electricians', low: 'lighting electricians', one: 'lighting electrician', match: ['lighting'], query: 'lighting installation electrician' },
    { slug: 'ev-chargers', title: 'EV Charger Installers', low: 'EV charger installers', one: 'EV charger installer', match: ['electric vehicle', 'ev charg'], query: 'ev charger installation' },
    { slug: 'generators', title: 'Generator Installers', low: 'generator installers', one: 'generator installer', match: ['generator'], query: 'generator installation' },
  ],
  hvac: [
    { slug: 'ac-repair', title: 'AC Repair Companies', low: 'AC repair companies', one: 'AC repair company', match: ['air conditioning repair'], query: 'ac repair' },
    { slug: 'furnace-repair', title: 'Furnace Repair Companies', low: 'furnace repair companies', one: 'furnace repair company', match: ['furnace', 'heating contractor'], query: 'furnace repair' },
    { slug: 'duct-cleaning', title: 'Air Duct Cleaning Services', low: 'air duct cleaning services', one: 'air duct cleaning service', match: ['duct cleaning'], query: 'air duct cleaning' },
  ],
  roofers: [
    { slug: 'gutters', title: 'Gutter Installers', low: 'gutter installers', one: 'gutter installer', match: ['gutter'], query: 'gutter installation' },
    { slug: 'siding', title: 'Roofing & Siding Contractors', low: 'roofing and siding contractors', one: 'roofing and siding contractor', match: ['siding'], query: 'siding contractor' },
  ],
  landscapers: [
    { slug: 'tree-service', title: 'Tree Services', low: 'tree services', one: 'tree service', match: ['tree service'], query: 'tree service' },
    { slug: 'lawn-care', title: 'Lawn Care Services', low: 'lawn care services', one: 'lawn care service', match: ['lawn care', 'lawn mower'], query: 'lawn care service' },
    { slug: 'irrigation', title: 'Sprinkler & Irrigation Companies', low: 'sprinkler and irrigation companies', one: 'sprinkler company', match: ['irrigation', 'sprinkler'], query: 'sprinkler repair' },
  ],
  'house-cleaners': [
    { slug: 'window-cleaning', title: 'Window Cleaners', low: 'window cleaners', one: 'window cleaner', match: ['window cleaning'], query: 'window cleaning' },
    { slug: 'commercial-cleaning', title: 'Commercial Cleaning Services', low: 'commercial cleaning services', one: 'commercial cleaning service', match: ['commercial cleaning', 'janitorial'], query: 'commercial cleaning' },
  ],
  'pest-control': [
    { slug: 'termites', title: 'Termite Control Companies', low: 'termite control companies', one: 'termite control company', match: ['termite'], query: 'termite control' },
    { slug: 'wildlife-removal', title: 'Wildlife Removal Services', low: 'wildlife removal services', one: 'wildlife removal service', match: ['wildlife', 'animal control'], query: 'wildlife removal' },
  ],
  movers: [
    { slug: 'moving-and-storage', title: 'Moving & Storage Companies', low: 'moving and storage companies', one: 'moving and storage company', match: ['storage'], query: 'moving and storage' },
  ],
};
/** Specialties a business qualifies for, from its Google categories. */
export function specialtiesFor(service: string, categories: string[]): Specialty[] {
  const cats = categories.map((c) => c.toLowerCase());
  return (SPECIALTIES[service] || []).filter((sp) => cats.some((c) => sp.match.some((m) => c.includes(m))));
}

/** What one business is called in a sentence. Someone who only does landscape lighting isn't "a landscaper". */
// Offices and commercial buildings only (Google says janitorial and nothing about homes): not a "house cleaner"
const office = (b: { category: string; categories?: string[] }) => /janitorial|commercial cleaning/i.test(b.category) && !(b.categories || []).some((c) => /^(house cleaning service|maid service|cleaners|cleaning service)$/i.test(c));
export const oneOf = (b: { service: string; category: string; categories?: string[] }) => (b.service === 'landscapers' && /lighting/i.test(b.category) ? b.category.toLowerCase() : b.service === 'house-cleaners' && office(b) ? 'commercial cleaner' : SERVICE[b.service].one);
