// One place for site-wide settings.

/** Your domain, with https:// and no trailing slash. Change this once the domain is bought. */
export const SITE_URL = 'https://homepros10.com';

export const BRAND = 'HomePros10';
export const CONTACT_EMAIL = 'fixes@homepros10.com';

/**
 * true while the site runs on generated sample businesses.
 * Shows a "sample data" band, adds noindex to every page and blocks crawlers in robots.txt.
 * Set to false the day real scraped data goes in.
 */
export const SAMPLE_DATA = true;

/** How many list pages the daily job publishes. */
export const LISTS_PER_DAY = 10;

/** IndexNow key (tells Bing and others about new pages instantly). The matching file is public/<key>.txt. */
export const INDEXNOW_KEY = 'df07e4ec98fa4a4f986a923dec3aef0f';

/** A business counts toward a neighborhood if its ZIP matches, or if it is this close (miles) to the neighborhood center. */
export const HOOD_RADIUS_MILES = 1.5;
