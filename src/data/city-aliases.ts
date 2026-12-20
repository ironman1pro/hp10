// Other names Google Maps uses for a city in business addresses. A business whose address says "Astoria, NY"
// is counted in Queens; "Van Nuys, CA" in Los Angeles. Without this, those businesses would be left out of the
// big city's lists (or end up as a separate small town).
// Key: state slug, then the city's name exactly as on the site. Only add places that are inside that city.
export const CITY_ALIASES: Record<string, Record<string, string[]>> = {
  ny: {
    // Manhattan addresses say "New York, NY"
    'New York': ['Manhattan', 'New York City', 'NYC'],
    // Queens addresses use the neighborhood, not "Queens"
    Queens: ['Astoria', 'Long Island City', 'Flushing', 'Jamaica', 'Jamaica Estates', 'Briarwood', 'Forest Hills', 'Rego Park', 'Elmhurst', 'East Elmhurst',
      'Jackson Heights', 'Woodside', 'Sunnyside', 'Corona', 'Maspeth', 'Middle Village', 'Ridgewood', 'Glendale', 'Ozone Park', 'South Ozone Park',
      'Richmond Hill', 'South Richmond Hill', 'Howard Beach', 'Woodhaven', 'Kew Gardens', 'Fresh Meadows', 'Bayside', 'Whitestone', 'College Point',
      'Little Neck', 'Douglaston', 'Oakland Gardens', 'Hollis', 'Queens Village', 'Bellerose', 'Glen Oaks', 'Cambria Heights', 'Saint Albans', 'St. Albans',
      'Springfield Gardens', 'Rosedale', 'Laurelton', 'Far Rockaway', 'Rockaway Park', 'Arverne', 'Breezy Point'],
    Bronx: ['The Bronx'],
  },
  ca: {
    // Neighborhoods of the City of Los Angeles that addresses use as the city name
    'Los Angeles': ['Van Nuys', 'North Hollywood', 'Sherman Oaks', 'Encino', 'Studio City', 'Tarzana', 'Woodland Hills', 'Reseda', 'Northridge', 'Canoga Park',
      'Winnetka', 'Chatsworth', 'Granada Hills', 'Sylmar', 'Pacoima', 'Sun Valley', 'Panorama City', 'Arleta', 'Mission Hills', 'North Hills', 'Porter Ranch',
      'West Hills', 'Valley Village', 'Valley Glen', 'Lake Balboa', 'Sunland', 'Tujunga', 'Hollywood', 'Venice', 'San Pedro', 'Wilmington', 'Harbor City',
      'Playa Vista', 'Playa del Rey', 'Pacific Palisades'],
  },
  az: {
    Phoenix: ['Ahwatukee', 'Ahwatukee Foothills'],
  },
};

const norm = (s: string) => (s || '').toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();

/** The site's city name that `name` is another name for, in this state (or null). */
export function aliasOf(stSlug: string, name: string): string | null {
  const n = norm(name);
  for (const [city, names] of Object.entries(CITY_ALIASES[stSlug] || {})) if (names.some((a) => norm(a) === n)) return city;
  return null;
}
