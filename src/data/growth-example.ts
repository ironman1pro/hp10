// The made-up business on the Premium listing example page (/for-business/example/). Nothing here is a real company or person.
// The rule for real Premium listing pages too: every sentence must be about THIS business. If it could stay the same on another plumber's page, it goes.
// Google can treat many near-identical pages as spam, and that would hurt the whole site. A business with little to say gets a shorter page, never filler.
// Only what we can find ourselves: its website, its Google profile, its reviews and photos, and the owner's note. So no prices: those would need a back and forth.
export const name = 'Sample Plumbing Co.', phone = '(512) 555-0142';
export const short = `${name} is a family-run plumber in Austin, Texas, best known for fixing slab leaks without breaking the floor. Master plumber Dana Reyes started it in 2011, and her team of six answers calls 24 hours a day in English and Spanish.`;
export const facts: [string, string][] = [['Owner', 'Dana Reyes, master plumber'], ['Started', '2011, in Pflugerville'], ['Team', '6 plumbers, 4 vans'], ['Hours', 'Open 24 hours'], ['Known for', 'Slab leaks and older homes'], ['Estimates', 'Free, in writing'], ['Languages', 'English and Spanish'], ['Doesn’t do', 'Septic tanks and pools']];
export const story: string[] = [
  'Dana Reyes learned the trade from her father, who plumbed new homes in Pflugerville in the 1990s. In 2011 she bought a used van and started taking the calls other plumbers passed on: old houses, tight crawl spaces and leaks nobody could find.',
  `That is still most of the work. About half of the jobs at ${name} are in homes built before 1970, many of them in Hyde Park and Travis Heights. Dana’s brother Marco runs the night calls, and her first apprentice, Luis, now leads the repipe crew.`,
];
export const known: [string, string][] = [
  ['Slab leaks without breaking the floor', 'The team finds the leak with sound equipment, then runs a new line through the wall or attic. The old pipe stays in the slab, and so do your tiles.'],
  ['Houses other plumbers turn down', 'Crawl spaces, cast iron drains and pipes behind plaster are normal days here. The vans carry fittings for old pipe sizes.'],
  ['The person who quotes does the work', 'There is no sales visit. The plumber who looks at the problem writes the estimate and does the repair.'],
];
// Photos: public/images/example/, real ones from Unsplash (free license, no AI images). A real Premium listing uses the business's own photos.
// Service, photo, how this business does it, details, what it is asked for most
export const services: [string, string, string, string[], string][] = [
  ['Slab and hidden leaks', 'leaking-pipe', 'Dana leads these jobs herself. She listens through the floor with an acoustic sensor and marks the spot before anything is opened.', ['New line through the wall or attic, not the floor', 'Photos of the leak and the repair sent by text', 'Water back on the same day in most homes'], 'copper lines under 1970s and 1980s slabs in Round Rock.'],
  ['Drains and sewer lines', 'sink-drain', 'Every clog that comes back gets a camera check, and the video is yours to keep. Pecan and oak roots are the usual cause around Hyde Park.', ['Two vans carry a sewer camera', 'Cast iron drains repaired in sections', 'Yard dug by hand near old trees'], 'kitchen drains in houses with the original cast iron.'],
  ['Water heaters', 'running-faucet', 'The team repairs first and replaces only when the tank itself is gone. Marco keeps common parts in his van, so night calls often end with hot water.', ['Gas, electric and tankless', 'Attic water heaters, with a new drain pan', 'The old heater is taken to be recycled'], 'attic heaters in Cedar Park and Leander homes.'],
  ['Whole-home repipes', 'pipes-on-brick-wall', 'Luis and his crew of three do these one wall at a time, so families can stay in the house. You see the wall plan before they start.', ['Water back on every evening', 'A drywall finisher is part of the crew', 'Brass and galvanized pipe removed, not left behind'], 'galvanized pipes in Travis Heights bungalows.'],
];
export const reviews: [string, string][] = [['They explain it', 'Many reviewers say Dana or Marco showed them the problem on camera before talking about the repair.'], ['They come at night', 'Marco is named often, mostly for burst pipes after midnight.'], ['They leave it clean', 'Shoe covers and a swept crawl space come up again and again.'], ['They care about old houses', 'Owners in Hyde Park mention saved plaster, matched tile and no extra holes.']];
// Job, place, what was done, photo
export const jobs: [string, string, string, string][] = [
  ['A 1948 bungalow with brown water', 'Hyde Park', 'Luis’s crew replaced every galvanized pipe in four days and saved the original plaster in the front room.', 'old-house-bathroom'],
  ['A warm floor in the hallway', 'Round Rock', 'Dana found a hot water leak under the slab and ran a new line through the attic. No tile was touched.', 'brick-house'],
  ['A laundry room that flooded twice', 'Cedar Park', 'The camera showed a crushed drain under the driveway. Marco rerouted it along the side of the house.', 'pipe-wrench'],
];
export const alts: Record<string, string> = { 'plumber-at-work': 'Plumber connecting a drain pipe under a sink', 'leaking-pipe': 'Water leaking from an old brass pipe', 'sink-drain': 'Plumber tightening a sink drain by hand', 'running-faucet': 'Water running from a kitchen faucet', 'pipes-on-brick-wall': 'New pipes and valves on a brick wall', 'old-house-bathroom': 'White bathroom in an older house', 'brick-house': 'Brick house with a green lawn', 'pipe-wrench': 'Red pipe pliers on a work cloth' };
export const visit: [string, string][] = [['You reach a plumber', 'Marco or Dana picks up, not a call center. Texting a photo helps.'], ['You get a text with a name', 'It says who is coming and when they leave the last job.'], ['You see the problem', 'On the camera screen, or in photos from the crawl space.'], ['You get one estimate', 'It’s written on the spot by the plumber who does the work.'], ['You get the photos', 'Before and after, sent by text for your records.']];
export const callers: [string, string][] = [['Find the curb box', 'In most Austin homes Marco visits, the main valve is under a small lid near the street. He can talk you through it on the phone.'], ['Text a photo', 'Send it to the same number. He’ll tell you if it can wait until morning.'], ['Say if the heater is in the attic', 'That changes which van he brings, and he’ll ask you to switch it off first.']];
export const areas: [string, string][] = [['Central Austin', 'Hyde Park, Travis Heights and Crestview. Mostly repipes and old drains.'], ['Pflugerville', 'Home base. The vans start here, so mornings are fastest.'], ['Round Rock', 'Mostly slab leaks in 1970s and 1980s homes.'], ['Cedar Park and Leander', 'Attic water heaters and newer homes. One van is there every weekday.'], ['Georgetown', 'Planned jobs on Tuesdays and Thursdays, emergencies any day.']];
export const faq: [string, [string, string][]][] = [
  ['Calling Dana’s team', [
    [`Who answers the phone at ${name}?`, 'Marco or Dana Reyes, day and night. There is no call center, so you talk to a plumber right away.'],
    ['Do they speak Spanish?', 'Yes. Dana, Marco and Luis all speak Spanish and English.'],
    ['How soon can they come?', 'Burst pipes are seen the same night. Small repairs are usually done within two days, and repipes book up about three weeks ahead.'],
  ]],
  ['The work', [
    ['Will Dana have to break my floor to fix a slab leak?', 'Usually not. Her team runs a new line through the wall or attic and leaves the old pipe in the slab.'],
    ['Can we stay home during a repipe?', 'Yes. Luis’s crew works one wall at a time and turns the water back on every evening.'],
    ['Do they work on cast iron drains?', 'Yes, often. They replace the broken section when the rest of the pipe is still good.'],
  ]],
  ['Good to know', [
    [`What does ${name} not do?`, 'Septic tanks, swimming pools and large commercial buildings. Dana will tell you on the phone if a job isn’t for them.'],
    ['Who started the company?', 'Master plumber Dana Reyes, in 2011 in Pflugerville. Her brother Marco joined in 2014.'],
  ]],
];
export const schema = JSON.stringify({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'Plumber', name, description: short, telephone: phone, foundingDate: '2011', founder: { '@type': 'Person', name: 'Dana Reyes', jobTitle: 'Master plumber' }, numberOfEmployees: 6, openingHours: 'Mo-Su 00:00-23:59', knowsLanguage: ['English', 'Spanish'], areaServed: areas.map((a) => a[0]),
    makesOffer: services.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s[0], description: s[2] } })) },
  { '@type': 'FAQPage', mainEntity: faq[1][1].slice(0, 2).map((f) => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) },
] }, null, 2);
export const why: [string, string, string][] = [
  ['pin', 'Only about your business', 'Written from your own website, reviews and photos. No text copied from page to page.'],
  ['star', 'A short answer first', 'AI tools look for a clear sentence they can repeat. Yours is at the top.'],
  ['chat', 'Questions about you', 'FAQs that answer what customers ask before they call you.'],
  ['globe', 'Schema built in', 'Code that tells AI tools exactly who you are and what you do.'],
];
