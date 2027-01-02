// What businesses can get (/for-business/) and what it costs. Change prices here only: the page, the estimator and the tests follow.
// No package ever changes a ranking: "Nobody can pay to move up" is a promise made all over the site.
export const GROWTH_PRICE = 8; // dollars, one time
export const AI = {
  base: 600, // dollars a month, the least it ever costs. Includes:
  cities: 1, services: 3,
  perCity: 100, perService: 60, // each one more
  spread: 1.15, // the estimate is a range: from the price to 15% more
  maxCities: 20, maxServices: 15,
};
/** [lowest, highest] dollars a month. Never below AI.base. */
export function estimate(cities: number, services: number): [number, number] {
  const n = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(v) || min));
  const low = AI.base + (n(cities, 1, AI.maxCities) - AI.cities) * AI.perCity + Math.max(0, n(services, 1, AI.maxServices) - AI.services) * AI.perService;
  return [low, Math.round((low * AI.spread) / 10) * 10];
}
export const usd = (n: number) => '$' + n.toLocaleString('en-US');
