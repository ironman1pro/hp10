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
    query: 'hvac contractors', match: ['hvac', 'air conditioning', 'heating contractor', 'furnace', 'heat pump'] },
  { slug: 'roofers', trade: 'Roofing', title: 'Roofers', btn: 'Roofer', hint: 'Leaks and new roofs', ask: 'a roofer', low: 'roofers', one: 'roofer', schema: 'RoofingContractor', emerg: false,
    photo: '/images/roofer-installing-shingles.webp', alt: 'Roofer installing new shingles on a house roof',
    query: 'roofers', match: ['roofing', 'roofer'] },
  { slug: 'landscapers', trade: 'Landscaping', title: 'Landscapers', btn: 'Lawn & Garden', hint: 'Lawns and yards', ask: 'lawn & garden help', low: 'landscapers', one: 'landscaper', schema: 'HomeAndConstructionBusiness', emerg: false,
    photo: '/images/landscaper-mowing-lawn.webp', alt: 'Landscaper mowing a front lawn',
    query: 'landscapers', match: ['landscap', 'lawn care', 'gardener', 'tree service'] },
  { slug: 'house-cleaners', trade: 'Cleaning', title: 'House Cleaners', btn: 'House Cleaning', hint: 'Regular or deep cleans', ask: 'a house cleaner', low: 'house cleaners', one: 'house cleaner', schema: 'HomeAndConstructionBusiness', emerg: false,
    photo: '/images/house-cleaner-cleaning-kitchen.webp', alt: 'House cleaner wiping a kitchen counter',
    query: 'house cleaning service', match: ['house cleaning', 'cleaning service', 'maid', 'cleaners'] },
  { slug: 'painters', trade: 'Painting', title: 'Painters', btn: 'Painter', hint: 'Inside and outside', ask: 'a painter', low: 'painters', one: 'painter', schema: 'HousePainter', emerg: false,
    photo: '/images/house-painter-painting-living-room.webp', alt: 'Painter rolling green paint onto a living room wall',
    query: 'house painters', match: ['painter', 'painting'] },
  { slug: 'pest-control', trade: 'Pest control', title: 'Pest Control Companies', btn: 'Pest Control', hint: 'Bugs and termites', ask: 'pest control', low: 'pest control companies', one: 'pest control company', schema: 'HomeAndConstructionBusiness', emerg: false,
    photo: '/images/pest-control-technician-treating-home.webp', alt: 'Pest control technician spraying around a home’s foundation',
    query: 'pest control', match: ['pest control', 'exterminator', 'termite'] },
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
const NOT_HOME = ['dry clean', 'gutter clean', 'carpet clean', 'pressure wash', 'car wash', 'auto ', 'car detail', 'art ', 'store', 'wholesale'];

/** Map a Google Maps category (e.g. "Plumber", "Air conditioning contractor") to a service slug. */
export function serviceForCategory(category: string): string | null {
  const c = (category || '').toLowerCase();
  if (!c || NOT_HOME.some((x) => c.includes(x))) return null;
  for (const s of SERVICES) if (s.match.some((m) => c.includes(m))) return s.slug;
  return null;
}
