// What businesses can get (/for-business/) and what it costs. Change prices here only: the page, the calculator and the tests follow.
// No package ever changes a ranking: "Nobody can pay to move up" is a promise made all over the site.
export const GROWTH_PRICE = 39; // dollars, one time
/** Whop plan ID of the Premium listing ("plan_..."): one time, same price as above. It is public, not a secret.
 *  Empty: the form only sends the request and nothing is charged. */
export const PREMIUM_PLAN = 'plan_Lyn7jOT4UTFlA';
export const AI = {
  base: 600, // dollars a month, the least it ever costs: one city, one service
  perCity: 300, // each city more
  perService: 50, perServiceCity: 25, // each service more: $50 with one city, and $25 on top for every other city ($75 with two, $100 with three)
  max: 10, // the sliders end here and read "10+"
};
const fit = (v: number) => Math.min(AI.max, Math.max(1, Math.round(v) || 1));
/** What one more service costs a month with this many cities. */
export const serviceStep = (cities: number) => AI.perService + (fit(cities) - 1) * AI.perServiceCity;
/** Dollars a month. Never below AI.base. */
export const estimate = (cities: number, services: number) => AI.base + (fit(cities) - 1) * AI.perCity + (fit(services) - 1) * serviceStep(cities);
export const usd = (n: number) => '$' + n.toLocaleString('en-US');
