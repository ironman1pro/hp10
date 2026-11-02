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
};

/** Interstate moves: every mover needs a USDOT number. */
export const FMCSA: Agency = { name: 'FMCSA Protect Your Move', url: 'https://www.fmcsa.dot.gov/protect-your-move' };

export const licenseFor = (st: string, service: string): Agency | null => LICENSES[st]?.[service] || null;
