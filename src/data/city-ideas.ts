// Suggested cities to scrape next, per state, with rough populations (US Census estimates, rounded).
// Only used by the admin "Scrape a new city" form; any city can still be typed in.
export const CITY_IDEAS: Record<string, [name: string, pop: number][]> = {
  TX: [['San Antonio', 1526000], ['Fort Worth', 1008000], ['El Paso', 681000], ['Arlington', 403000], ['Corpus Christi', 317000], ['Plano', 293000],
    ['Lubbock', 272000], ['Laredo', 260000], ['Irving', 258000], ['Garland', 247000], ['Frisco', 225000], ['McKinney', 213000], ['Grand Prairie', 207000],
    ['Amarillo', 202000], ['Brownsville', 191000], ['Killeen', 160000], ['Denton', 160000], ['Waco', 145000], ['Round Rock', 130000], ['Sugar Land', 111000]],
  FL: [['Jacksonville', 985000], ['St. Petersburg', 263000], ['Port St. Lucie', 245000], ['Cape Coral', 225000], ['Hialeah', 221000], ['Tallahassee', 202000],
    ['Fort Lauderdale', 185000], ['Pembroke Pines', 170000], ['Hollywood', 155000], ['Gainesville', 146000], ['Miramar', 135000], ['Coral Springs', 134000],
    ['Lakeland', 125000], ['Palm Bay', 125000], ['West Palm Beach', 125000], ['Clearwater', 117000], ['Boca Raton', 100000], ['Fort Myers', 98000], ['Kissimmee', 80000], ['Sarasota', 57000]],
  AZ: [['Mesa', 512000], ['Chandler', 280000], ['Gilbert', 275000], ['Glendale', 255000], ['Peoria', 196000], ['Tempe', 185000], ['Surprise', 160000],
    ['Goodyear', 110000], ['Buckeye', 110000], ['Yuma', 100000], ['Avondale', 90000], ['Flagstaff', 77000], ['Queen Creek', 75000], ['Prescott', 47000]],
  NC: [['Greensboro', 302000], ['Winston-Salem', 252000], ['Fayetteville', 210000], ['Cary', 180000], ['Wilmington', 120000], ['High Point', 115000],
    ['Concord', 110000], ['Asheville', 95000], ['Greenville', 90000], ['Gastonia', 82000], ['Apex', 70000], ['Chapel Hill', 62000], ['Huntersville', 62000], ['Mooresville', 52000]],
  GA: [['Columbus', 202000], ['Macon', 157000], ['Athens', 128000], ['Sandy Springs', 108000], ['South Fulton', 107000], ['Roswell', 93000],
    ['Johns Creek', 82000], ['Warner Robins', 82000], ['Albany', 68000], ['Alpharetta', 66000], ['Marietta', 61000], ['Smyrna', 56000], ['Valdosta', 55000]],
};
/** Big cities compare 40+ businesses per list before it goes live, small ones 20+. */
export const BIG_CITY_POP = 400000;
