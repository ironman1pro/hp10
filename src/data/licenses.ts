// "Before you hire": who licenses each trade in each state, with the official lookup.
// Only official government (or state board) sites. Keep this short and correct: if unsure, leave a trade out
// and the page falls back to the general advice (ask for proof of insurance).

export interface Agency { name: string; url: string }
interface StateLicenses { [service: string]: Agency }

const TDLR: Agency = { name: 'Texas Department of Licensing and Regulation (TDLR)', url: 'https://www.tdlr.texas.gov/LicenseSearch/' };
const DBPR: Agency = { name: 'Florida Department of Business and Professional Regulation (DBPR)', url: 'https://www.myfloridalicense.com/wl11.asp' };
const FDACS: Agency = { name: 'Florida Department of Agriculture and Consumer Services (FDACS)', url: 'https://www.fdacs.gov/' };
const ROC: Agency = { name: 'Arizona Registrar of Contractors (ROC)', url: 'https://roc.az.gov/' };
const GASOS: Agency = { name: 'Georgia Secretary of State license lookup', url: 'https://verify.sos.ga.gov/verification/' };

// States added in December 2026. Homepages of the official agency (they move their lookup pages often).
const CSLB: Agency = { name: 'California Contractors State License Board (CSLB)', url: 'https://www.cslb.ca.gov/' };
const ILPH: Agency = { name: 'Illinois Department of Public Health', url: 'https://dph.illinois.gov/' };
const PAAG: Agency = { name: 'Pennsylvania Attorney General (home improvement contractor registration)', url: 'https://www.attorneygeneral.gov/' };
const LARA: Agency = { name: 'Michigan Department of Licensing and Regulatory Affairs (LARA)', url: 'https://www.michigan.gov/lara' };
const NJDCA: Agency = { name: 'New Jersey Division of Consumer Affairs', url: 'https://www.njconsumeraffairs.gov/' };
const DPOR: Agency = { name: 'Virginia Department of Professional and Occupational Regulation (DPOR)', url: 'https://www.dpor.virginia.gov/' };
const LNI: Agency = { name: 'Washington Department of Labor & Industries (L&I)', url: 'https://lni.wa.gov/' };
const TNBLC: Agency = { name: 'Tennessee Board for Licensing Contractors', url: 'https://www.tn.gov/commerce/regboards/contractors.html' };
const CODPO: Agency = { name: 'Colorado Division of Professions and Occupations', url: 'https://dpo.colorado.gov/' };
const NSCB: Agency = { name: 'Nevada State Contractors Board', url: 'https://www.nscb.nv.gov/' };
const SCLLR: Agency = { name: 'South Carolina Department of Labor, Licensing and Regulation (LLR)', url: 'https://llr.sc.gov/' };
const OKCIB: Agency = { name: 'Oklahoma Construction Industries Board', url: 'https://cib.ok.gov/' };
const DOPL: Agency = { name: 'Utah Division of Professional Licensing (DOPL)', url: 'https://dopl.utah.gov/' };
const MADOL: Agency = { name: 'Massachusetts Division of Occupational Licensure', url: 'https://www.mass.gov/orgs/division-of-occupational-licensure' };
const MDL: Agency = { name: 'Maryland Department of Labor, occupational licensing', url: 'https://www.labor.maryland.gov/license/' };

export const LICENSES: Record<string, StateLicenses> = {
  tx: {
    plumbers: { name: 'Texas State Board of Plumbing Examiners', url: 'https://tsbpe.texas.gov/' },
    electricians: TDLR,
    hvac: TDLR,
    'pest-control': { name: 'Texas Department of Agriculture', url: 'https://www.texasagriculture.gov/' },
    movers: { name: 'Texas Department of Motor Vehicles (TxDMV)', url: 'https://www.txdmv.gov/' },
  },
  fl: {
    plumbers: DBPR, electricians: DBPR, hvac: DBPR, roofers: DBPR,
    'pest-control': FDACS, movers: FDACS,
  },
  az: {
    plumbers: ROC, electricians: ROC, hvac: ROC, roofers: ROC, painters: ROC, landscapers: ROC, 'garage-doors': ROC,
    'pest-control': { name: 'Arizona Department of Agriculture', url: 'https://agriculture.az.gov/' },
  },
  nc: {
    plumbers: { name: 'NC State Board of Examiners of Plumbing, Heating and Fire Sprinkler Contractors', url: 'https://www.nclicensing.org/' },
    hvac: { name: 'NC State Board of Examiners of Plumbing, Heating and Fire Sprinkler Contractors', url: 'https://www.nclicensing.org/' },
    electricians: { name: 'NC State Board of Examiners of Electrical Contractors', url: 'https://www.ncbeec.org/' },
    roofers: { name: 'NC Licensing Board for General Contractors (larger jobs)', url: 'https://www.nclbgc.org/' },
    'pest-control': { name: 'NC Department of Agriculture and Consumer Services', url: 'https://www.ncagr.gov/' },
  },
  ga: {
    plumbers: GASOS, electricians: GASOS, hvac: GASOS,
    'pest-control': { name: 'Georgia Department of Agriculture', url: 'https://agr.georgia.gov/' },
  },
  ca: {
    plumbers: CSLB, electricians: CSLB, hvac: CSLB, roofers: CSLB, painters: CSLB, landscapers: CSLB, 'garage-doors': CSLB,
    'pest-control': { name: 'California Structural Pest Control Board', url: 'https://www.pestboard.ca.gov/' },
    movers: { name: 'California Bureau of Household Goods and Services (BHGS)', url: 'https://bhgs.dca.ca.gov/' },
  },
  ny: {
    'pest-control': { name: 'New York State Department of Environmental Conservation', url: 'https://dec.ny.gov/' },
    movers: { name: 'New York State Department of Transportation', url: 'https://www.dot.ny.gov/' },
  },
  il: {
    plumbers: ILPH, 'pest-control': ILPH,
    roofers: { name: 'Illinois Department of Financial and Professional Regulation (IDFPR)', url: 'https://idfpr.illinois.gov/' },
    movers: { name: 'Illinois Commerce Commission', url: 'https://www.icc.illinois.gov/' },
  },
  pa: {
    roofers: PAAG, painters: PAAG, 'garage-doors': PAAG,
    'pest-control': { name: 'Pennsylvania Department of Agriculture', url: 'https://www.agriculture.pa.gov/' },
    movers: { name: 'Pennsylvania Public Utility Commission', url: 'https://www.puc.pa.gov/' },
  },
  oh: {
    'pest-control': { name: 'Ohio Department of Agriculture', url: 'https://agri.ohio.gov/' },
    movers: { name: 'Public Utilities Commission of Ohio (PUCO)', url: 'https://puco.ohio.gov/' },
  },
  mi: {
    plumbers: LARA, electricians: LARA, hvac: LARA, roofers: LARA,
    'pest-control': { name: 'Michigan Department of Agriculture and Rural Development', url: 'https://www.michigan.gov/mdard' },
  },
  nj: {
    plumbers: NJDCA, electricians: NJDCA, hvac: NJDCA, roofers: NJDCA, painters: NJDCA, movers: NJDCA,
    'pest-control': { name: 'New Jersey Department of Environmental Protection', url: 'https://dep.nj.gov/' },
  },
  va: {
    plumbers: DPOR, electricians: DPOR, hvac: DPOR, roofers: DPOR,
    'pest-control': { name: 'Virginia Department of Agriculture and Consumer Services', url: 'https://www.vdacs.virginia.gov/' },
  },
  wa: {
    plumbers: LNI, electricians: LNI, hvac: LNI, roofers: LNI, painters: LNI, 'garage-doors': LNI,
    'pest-control': { name: 'Washington State Department of Agriculture', url: 'https://agr.wa.gov/' },
    movers: { name: 'Washington Utilities and Transportation Commission', url: 'https://www.utc.wa.gov/' },
  },
  tn: {
    plumbers: TNBLC, electricians: TNBLC, hvac: TNBLC, roofers: TNBLC,
    'pest-control': { name: 'Tennessee Department of Agriculture', url: 'https://www.tn.gov/agriculture.html' },
  },
  co: {
    plumbers: CODPO, electricians: CODPO,
    'pest-control': { name: 'Colorado Department of Agriculture', url: 'https://ag.colorado.gov/' },
    movers: { name: 'Colorado Public Utilities Commission', url: 'https://puc.colorado.gov/' },
  },
  nv: {
    plumbers: NSCB, electricians: NSCB, hvac: NSCB, roofers: NSCB, painters: NSCB, landscapers: NSCB, 'garage-doors': NSCB,
    'pest-control': { name: 'Nevada Department of Agriculture', url: 'https://agri.nv.gov/' },
    movers: { name: 'Nevada Transportation Authority', url: 'https://nta.nv.gov/' },
  },
  sc: {
    plumbers: SCLLR, electricians: SCLLR, hvac: SCLLR, roofers: SCLLR,
    'pest-control': { name: 'South Carolina Department of Pesticide Regulation', url: 'https://www.clemson.edu/public/regulatory/pesticide-regulation/' },
  },
  ok: {
    plumbers: OKCIB, electricians: OKCIB, hvac: OKCIB, roofers: OKCIB,
    'pest-control': { name: 'Oklahoma Department of Agriculture, Food and Forestry', url: 'https://ag.ok.gov/' },
  },
  ut: {
    plumbers: DOPL, electricians: DOPL, hvac: DOPL, roofers: DOPL, painters: DOPL, landscapers: DOPL,
    'pest-control': { name: 'Utah Department of Agriculture and Food', url: 'https://ag.utah.gov/' },
  },
  in: {
    plumbers: { name: 'Indiana Professional Licensing Agency', url: 'https://www.in.gov/pla/' },
    'pest-control': { name: 'Office of Indiana State Chemist', url: 'https://oisc.purdue.edu/' },
  },
  mo: {
    'pest-control': { name: 'Missouri Department of Agriculture', url: 'https://agriculture.mo.gov/' },
  },
  ma: {
    plumbers: MADOL, electricians: MADOL, roofers: MADOL,
    'pest-control': { name: 'Massachusetts Department of Agricultural Resources', url: 'https://www.mass.gov/orgs/massachusetts-department-of-agricultural-resources' },
  },
  md: {
    plumbers: MDL, electricians: MDL, hvac: MDL, roofers: MDL, painters: MDL,
    'pest-control': { name: 'Maryland Department of Agriculture', url: 'https://mda.maryland.gov/' },
  },
  al: {
    plumbers: { name: 'Alabama Plumbers and Gas Fitters Examining Board', url: 'https://pgfb.alabama.gov/' },
    electricians: { name: 'Alabama Electrical Contractors Board', url: 'https://aecb.alabama.gov/' },
    hvac: { name: 'Alabama Board of Heating, Air Conditioning and Refrigeration Contractors', url: 'https://hacr.alabama.gov/' },
    roofers: { name: 'Alabama Home Builders Licensure Board', url: 'https://hblb.alabama.gov/' },
    'pest-control': { name: 'Alabama Department of Agriculture and Industries', url: 'https://agi.alabama.gov/' },
  },
};

/**
 * States where most trades are licensed by the city or county, not the state. Shown when a trade has no state
 * agency above, in place of the general advice.
 */
export const LOCAL_NOTE: Record<string, string> = {
  ny: 'In New York, most trades are licensed by the city or county, not the state. In New York City, plumbers and electricians are licensed by the Department of Buildings, and home improvement contractors by the Department of Consumer and Worker Protection. Ask for their license number and check it with the office that issued it.',
  il: 'In Illinois, many trades are licensed by the city or county. In Chicago, check with the city\u2019s Department of Buildings. Ask for their license number and check it with the office that issued it.',
  pa: 'In Pennsylvania, plumbers, electricians and HVAC contractors are licensed by the city or township. Ask for their license number, and check that they\u2019re registered with the state as a home improvement contractor.',
  oh: 'In Ohio, work on homes is licensed by your city or county building department. Ask for their license number and check it with your local office.',
  mo: 'In Missouri, contractors are licensed by the city or county, not the state. Ask for their license number and check it with your local office.',
  in: 'In Indiana, most trades other than plumbing are licensed by the city or county. Ask for their license number and check it with your local office.',
  co: 'In Colorado, most contractors other than plumbers and electricians are licensed by the city or county. Ask for their license number and check it with your local building department.',
};


/** Interstate moves: every mover needs a USDOT number. */
export const FMCSA: Agency = { name: 'FMCSA Protect Your Move', url: 'https://www.fmcsa.dot.gov/protect-your-move' };

export const licenseFor = (st: string, service: string): Agency | null => LICENSES[st]?.[service] || null;
