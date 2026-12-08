/**
 * Relleno Sanitario Las Quilas — Pichilemu, Region del Libertador General
 * Bernardo O'Higgins, Chile.  Operator: Ing. Cardenal Caro Ltda.
 * Owner: Luis Hernan Pavez Vargas (private).
 *
 * TrustVal GmbH · Tom Bachmann · Forecast v3 · 07.08.2026
 * Basis: see chile-common.js header. EX-ANTE, INTERNAL grade.
 *
 * ---------------------------------------------------------------------------
 * DATA POSITION — WEAKER THAN LA HORMIGA, AND THAT IS THE POINT
 * ---------------------------------------------------------------------------
 * La Hormiga could be rebuilt on an 11-year operator-declared tonnage series
 * and a site-specific PUCV waste characterisation, because its Ficha Tecnica
 * was signed and delivered on 01.08.2026. LAS QUILAS HAS NO FICHA. The
 * formulario tecnico requested on 03.06.2026 has never been returned, and the
 * site has never been visited.
 *
 * Everything below therefore rests on TWO tonnage datapoints from the ECS
 * Reporte Tecnico of February 2026, plus the national composition composite.
 * This is a materially weaker basis than La Hormiga's and no figure produced
 * from it should be presented as comparable in quality.
 *
 * What v1 (03.06.2026) did: flat 50,261 t/yr. What this does: reconstruct the
 * series across the site life from the two observed points at their own implied
 * growth rate. The correction is smaller here than at La Hormiga because the
 * v1 flat figure was already close to the observed level.
 */
const common = require('./chile-common.js');

const wasteComposition = common.CHILE_COMPOSITION;  // national composite — no site study

// ECS Reporte Tecnico Feb 2026: opened 2004, useful life 30 yr -> closure 2034.
// Waste 2017 = 43,850 t/yr; 2022 = 46,908 t/yr (ECS records 2022 as projected).
// Implied CAGR +1.36%/yr. Applied across the whole life: the series is short,
// the growth is mild and monotonic, so a single trend is the defensible
// reconstruction from two points.
// ---------------------------------------------------------------------------
// ANNUAL WASTE SERIES — two sources, reconciled
// ---------------------------------------------------------------------------
// (a) ECS Reporte Tecnico Feb 2026: 2017 = 43,850 t; 2022 = 46,908 t (ECS marks
//     the 2022 figure as PROJECTED, not observed).
// (b) OFFICIAL MUNICIPAL RSD RECORD, obtained by ECS (Juan Pablo Berrios) under
//     Chile's Ley de Transparencia, one response per comuna, sent 01.06.2026:
//     2023 = 50,163.68 t; 2024 = 50,278.48 t; 2025 = 50,260.84 t.
//     Filed: carbon/260601_TrustVal_ECS-Sitios-Prioritarios-RSD-Tonnage-2023-2025-v1.csv
//     This is AUTHORITY-HELD data and sits outside SAA Clausula 3.2
//     confidentiality, so it is usable externally.
//
// The municipal record shows the site FLAT at ~50,200 t/yr across 2023-2025,
// not growing. v1 used the 2025 municipal figure (50,260.84) held flat, which
// was a reasonable choice and is close to what is modelled here.
// Series: ECS trend to 2022, municipal actuals 2023-2025, then FLAT at the
// 2025 municipal actual to closure. Holding flat is what the three-year
// municipal record supports; extrapolating the older ECS growth rate forward
// is not supported by the authority data and is not done.
//
// Municipal record confirms: Inicio 2004, vida util 30 yr, Cierre 2034,
// operator Ingenieria y Construcciones Cardenal Caro Ltda, RCA RES EX 113/2003,
// serves 3 comunas, population 34,218.
const MUNI = { 2023: 50163.68, 2024: 50278.48, 2025: 50260.84 };
const ECS_2017 = 43850, ECS_2022 = 46908;
const cagr = Math.pow(ECS_2022 / ECS_2017, 1 / 5) - 1;   // +1.358%/yr

const wasteDeposits = [];
for (let y = 2004; y <= 2034; y++) {
    let amount;
    if (y <= 2022)      amount = ECS_2017 * Math.pow(1 + cagr, y - 2017);  // ECS trend
    else if (MUNI[y])   amount = MUNI[y];                                   // municipal actual
    else                amount = MUNI[2025];                                // flat at last actual
    wasteDeposits.push({ year: y, amount: Math.round(amount), composition: wasteComposition });
}

const inputData = {
    location: {
        name: 'Relleno Sanitario Las Quilas',
        country: 'Chile',
        latitude:  -34.39,   // Pichilemu, coastal O'Higgins
        longitude: -72.00,
        meanAnnualTemperature: 13.5,  // C  — coastal Mediterranean
        annualPrecipitation:    700   // mm/yr
        // -> dry_temperate (MAT < 20, MAP < 1000)
    },
    // Relleno sanitario. MCF = 1.0 (managed anaerobic).
    // FURTHER TO BE INVESTIGATED: the site has never been visited and the
    // classification rests on its designation rather than on observation.
    managementClassification: 'managed_anaerobic',
    ch4GWP: common.CH4_GWP_AR6,
    wasteData: wasteDeposits,
    projectionYears: 15,
    collectionSystem: {
        // 55% flat = year-one value of the programme ramp 0.55/0.65/0.75,
        // held flat because no cover data exists for this site. Conservative
        // across the horizon: the ramp would raise years 3 onward. Ex-ante
        // forecasting assumption, not a methodology parameter.
        degreeCollectionPc:        55,
        startCollectionYear:       2027,
        engineEfficiency:          0.35,
        ch4Fraction:               common.CH4_FRACTION,
        flareAvailability:         common.FLARE_AVAILABILITY,
        flareCombustionEfficiency: common.FLARE_COMBUSTION_EFF
    },
    creditingPeriod: common.CREDITING_PERIOD,
    energySystem: {
        energyGeneration: false,
        engineAvailability: 0.75,
        startYearElectricityProduction: 9999,
        gridMixGreyEmissions: 0
    }
};

module.exports = { inputData, wasteComposition, siteKey: 'las-quilas', cagr,
                   siteLabel: "Relleno Sanitario Las Quilas (Pichilemu, O'Higgins)" };

if (require.main === module) { require('./chile-run.js').run(module.exports); }
