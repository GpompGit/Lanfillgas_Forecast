/**
 * Chile LFG Programme — shared parameters and reporting helpers
 * TrustVal GmbH · Tom Bachmann · 07.08.2026
 *
 * Used by la-hormiga.js, las-quilas.js, morrompulli.js.
 * Does NOT modify the v2.3 engine. Engine files are:
 *   fod-calculator-enhanced-v2.3.js   (FOD core)
 *   pdf-report-generator-v2.3.js      (report + credit module)
 *
 * ---------------------------------------------------------------------------
 * QUANTIFICATION BASIS — stated once, applied to all three sites
 * ---------------------------------------------------------------------------
 * Methodology  : Verra VMR0016 v1.0 (published 21.11.2025), ACM0001 v19
 *                incorporated procedurally by reference.
 * Mechanism    : Article 6.2 cooperative approach, Switzerland-Chile bilateral.
 *                Credited unit is a FOEN-issued Swiss International Attestation.
 * Additionality: Project Method (VMR0016 s7.2). Chile is World Bank high income,
 *                which forecloses the s7.1.2 positive list.
 * Activity     : Capture + destruction by enclosed flare. No energy recovery.
 * Grade        : EX-ANTE, INTERNAL. There is no meter, no header and no pump
 *                trial at any site. VMR0016 quantifies from METERED captured
 *                gas; nothing below would survive validation as a credited
 *                quantity. The collection efficiency is a forecasting and
 *                equipment-sizing assumption, not a methodology parameter --
 *                VMR0016 prescribes no value for it and a VVB will not
 *                validate one.
 *
 * ---------------------------------------------------------------------------
 * TWO ENGINE-LEVEL ISSUES, HANDLED HERE RATHER THAN BY EDITING THE ENGINE
 * ---------------------------------------------------------------------------
 * (1) PACM INDA. pdf-report-generator-v2.3.js line ~231 sets
 *     applyINDA = (options.energyGeneration === false) and applies a 2%/yr
 *     linear haircut from 2031. That is an Article 6.4 / PACM convention. It
 *     does NOT apply under Article 6.2. Suppressed by passing an EMPTY options
 *     object to calculateCarbonCredits(), which leaves applyINDA false without
 *     touching the energy system configuration. See creditOptions below.
 *
 * (2) Biogenic CO2. The same function computes
 *       rawCredits = ch4Destroyed*GWP - ch4Destroyed*(44/16)
 *     i.e. it deducts the CO2 produced by combusting the methane. Under
 *     ACM0001 / VMR0016 that CO2 is BIOGENIC and is not a project emission --
 *     the carbon came from recently grown biomass and is excluded from GHG
 *     accounting. The deduction is over-conservative by 44/16 = 2.75 tCO2 per
 *     tCH4 destroyed, i.e. ~9.9% of the credited quantity at GWP 27.9.
 *     Not corrected in the engine (do not modify core files). Both figures are
 *     reported: the engine output, and the VMR0016-consistent figure with the
 *     biogenic deduction added back. See addBackBiogenicCO2().
 *
 * (3) GWP. calculateCarbonCredits hard-codes CH4_GWP = 28 while the FOD side
 *     takes ch4GWP from the site config (27.9, AR6, programme convention).
 *     Effect is +0.36% on the credit line only. Reported, not corrected.
 *     Open: AR6 distinguishes biogenic CH4 (27.0) from fossil (29.8). Landfill
 *     methane is biogenic, so 27.0 is arguably the correct figure and 27.9 is
 *     the programme convention inherited from Picachos. Further to be
 *     investigated before PD filing.
 */

// IPCC 8-fraction composition, Chile 2026 national 3-category basis
// (58% organicos / 26% envases y embalajes / 16% fraccion del resto) mapped to
// the 8 IPCC fractions. Source: Barbara Garcia / ECS email 01.06.2026 for the
// 3-category national figure; the 3-to-8 mapping is a TrustVal assumption of
// 03.06.2026 and is IDENTICAL across the three sites.
// FURTHER TO BE INVESTIGATED: site-specific disaggregated characterisation.
// The formularios tecnicos requested 03.06.2026 have not been returned.
const CHILE_COMPOSITION = {
    food_organic:    40,
    garden_park:     18,
    paper_cardboard:  8,
    nappies:          4,
    textiles:         2,
    wood:             1,
    rubber_leather:   1,
    inert:           26
};

// Programme-wide methodology and plant parameters
const CH4_GWP_AR6 = 27.9;          // programme convention; see note (3) above
const FLARE_COMBUSTION_EFF = 0.90; // ACM0001/VMR0016 default for an enclosed
                                   // flare WITHOUT continuous efficiency
                                   // monitoring. Conservative. A certified
                                   // enclosed HT flare with continuous
                                   // monitoring supports 0.98-0.99, which is
                                   // an upside not taken here.
const FLARE_AVAILABILITY = 0.95;
const CH4_FRACTION = 0.5;          // IPCC default, CH4 share of LFG by volume

// Crediting period reported for all three sites
const CREDITING_PERIOD = { start: 2027, end: 2036 };

// Suppresses the PACM INDA haircut -- see note (1)
const creditOptions = {};

/**
 * Add back the biogenic-CO2 deduction the engine applies -- see note (2).
 * Returns the VMR0016-consistent credited quantity per year.
 */
function addBackBiogenicCO2(annualCredits) {
    return annualCredits.map(c => {
        const biogenicAddBack = c.co2_emitted_tco2eq;   // ch4Destroyed * 44/16
        return {
            ...c,
            biogenic_co2_addback_tco2eq: biogenicAddBack,
            vmr0016_credits_tco2eq: c.gross_carbon_credits_tco2eq + biogenicAddBack
        };
    });
}

/**
 * Flat-rate back-cast / forward-cast between two observed tonnage points.
 * Used where only two ECS datapoints exist (Las Quilas, Morrompulli).
 */
function buildSeriesFromTwoPoints(opts) {
    const { openYear, closeYear, yearA, valueA, yearB, valueB,
            backcastFlat = false, composition } = opts;
    const cagr = Math.pow(valueB / valueA, 1 / (yearB - yearA)) - 1;
    const series = [];
    for (let y = openYear; y <= closeYear; y++) {
        let amount;
        if (backcastFlat && y < yearA) {
            amount = valueA;                                  // hold flat backwards
        } else {
            amount = valueA * Math.pow(1 + cagr, y - yearA);  // observed trend
        }
        series.push({ year: y, amount: Math.round(amount), composition });
    }
    return { series, cagr };
}

/** Consolidated per-year reporting row builder. */
function buildReportRows(results, credits, authorisationRatios = [1.0, 0.5]) {
    return results.annual_results.map(r => {
        const c = credits.find(x => x.year === r.year);
        const vmr = c ? c.vmr0016_credits_tco2eq : 0;
        const row = {
            year: r.year,
            waste_t: r.waste_deposited_tonnes,
            lfg_generated_nm3h: r.lfg_generated_nm3h,
            ch4_generated_t: r.ch4_generated_tonnes,
            collectable_nm3h: r.collectable_lfg_nm3h,
            flared_nm3h: r.flared_lfg_nm3h || 0,
            ch4_destroyed_t: c ? c.ch4_destroyed_tonnes : 0,
            engine_credits_tco2eq: c ? c.gross_carbon_credits_tco2eq : 0,
            vmr0016_credits_tco2eq: vmr
        };
        authorisationRatios.forEach(ratio => {
            row[`authorised_${Math.round(ratio * 100)}pc_tco2eq`] = vmr * ratio;
        });
        return row;
    });
}

module.exports = {
    CHILE_COMPOSITION,
    CH4_GWP_AR6,
    FLARE_COMBUSTION_EFF,
    FLARE_AVAILABILITY,
    CH4_FRACTION,
    CREDITING_PERIOD,
    creditOptions,
    addBackBiogenicCO2,
    buildSeriesFromTwoPoints,
    buildReportRows
};
