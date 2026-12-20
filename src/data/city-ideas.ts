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
  CA: [['Los Angeles', 3820000], ['San Diego', 1390000], ['San Jose', 970000], ['San Francisco', 810000], ['Fresno', 550000], ['Sacramento', 530000],
    ['Long Beach', 450000], ['Oakland', 430000], ['Bakersfield', 410000], ['Anaheim', 340000], ['Riverside', 320000], ['Irvine', 315000]],
  // New York City by borough: Google addresses say "Brooklyn", "Bronx", "Staten Island", or "New York" for Manhattan.
  // Queens addresses use the neighborhood (Astoria, Flushing...), so those show up as their own towns after a scrape.
  NY: [['Brooklyn', 2590000], ['New York', 1600000], ['Bronx', 1360000], ['Staten Island', 490000], ['Buffalo', 275000], ['Rochester', 210000],
    ['Yonkers', 210000], ['Syracuse', 145000], ['Albany', 100000]],
  IL: [['Chicago', 2660000], ['Aurora', 180000], ['Naperville', 150000], ['Joliet', 150000], ['Rockford', 148000], ['Springfield', 112000]],
  PA: [['Philadelphia', 1550000], ['Pittsburgh', 303000], ['Allentown', 125000], ['Reading', 95000], ['Erie', 93000], ['Scranton', 76000]],
  OH: [['Columbus', 915000], ['Cleveland', 362000], ['Cincinnati', 311000], ['Toledo', 265000], ['Akron', 188000], ['Dayton', 135000]],
  MI: [['Detroit', 640000], ['Grand Rapids', 197000], ['Warren', 138000], ['Sterling Heights', 133000], ['Ann Arbor', 123000], ['Lansing', 112000]],
  NJ: [['Newark', 305000], ['Jersey City', 290000], ['Paterson', 155000], ['Elizabeth', 135000], ['Edison', 108000], ['Trenton', 90000]],
  VA: [['Virginia Beach', 455000], ['Chesapeake', 253000], ['Norfolk', 232000], ['Richmond', 229000], ['Arlington', 235000], ['Newport News', 184000], ['Alexandria', 155000]],
  WA: [['Seattle', 755000], ['Spokane', 230000], ['Tacoma', 222000], ['Vancouver', 195000], ['Bellevue', 152000], ['Everett', 112000]],
  TN: [['Nashville', 690000], ['Memphis', 615000], ['Knoxville', 195000], ['Chattanooga', 185000], ['Clarksville', 180000], ['Murfreesboro', 160000]],
  CO: [['Denver', 715000], ['Colorado Springs', 490000], ['Aurora', 400000], ['Fort Collins', 172000], ['Lakewood', 155000], ['Boulder', 105000]],
  NV: [['Las Vegas', 665000], ['Henderson', 340000], ['Reno', 275000], ['North Las Vegas', 285000], ['Sparks', 110000]],
  SC: [['Charleston', 155000], ['Columbia', 140000], ['North Charleston', 120000], ['Mount Pleasant', 95000], ['Greenville', 75000], ['Myrtle Beach', 40000]],
  OK: [['Oklahoma City', 700000], ['Tulsa', 412000], ['Norman', 130000], ['Broken Arrow', 120000], ['Edmond', 100000]],
  UT: [['Salt Lake City', 210000], ['West Valley City', 135000], ['Provo', 115000], ['West Jordan', 117000], ['Orem', 98000], ['St. George', 105000]],
  IN: [['Indianapolis', 880000], ['Fort Wayne', 270000], ['Evansville', 115000], ['Carmel', 102000], ['South Bend', 103000], ['Fishers', 102000]],
  MO: [['Kansas City', 510000], ['St. Louis', 280000], ['Springfield', 170000], ['Columbia', 128000], ['Independence', 122000]],
  MA: [['Boston', 655000], ['Worcester', 207000], ['Springfield', 155000], ['Cambridge', 118000], ['Lowell', 115000]],
  MD: [['Baltimore', 565000], ['Frederick', 82000], ['Rockville', 68000], ['Gaithersburg', 69000], ['Annapolis', 40000]],
  AL: [['Huntsville', 225000], ['Birmingham', 195000], ['Montgomery', 195000], ['Mobile', 183000], ['Tuscaloosa', 112000]],
};
/** Big cities compare 40+ businesses per list before it goes live, small ones 20+. */
export const BIG_CITY_POP = 400000;
