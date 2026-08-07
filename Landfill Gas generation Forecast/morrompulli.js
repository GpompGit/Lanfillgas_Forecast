/**
 * Vertedero Morrompulli — Valdivia, Region de Los Rios, Chile.
 * Operator: Servimar Ltda.
 *
 * TrustVal GmbH · Tom Bachmann · Forecast v3 · 07.08.2026
 * Basis: see chile-common.js header. EX-ANTE, INTERNAL grade.
 *
 * ---------------------------------------------------------------------------
 * ELIGIBILITY IS OPEN. READ THIS BEFORE USING ANY NUMBER FROM THIS FILE.
 * ---------------------------------------------------------------------------
 * Morrompulli is a VERTEDERO, not a relleno sanitario. Whether it qualifies as
 * a managed SWDS under VMR0016 v1.0 / ACM0001 is NOT ESTABLISHED and has been
 * open since 03.06.2026. If it fails, the site drops out of the programme
 * entirely. No figure from this file belongs in a Schedule 1, a Shell-facing
 * document or an investor deck until that is resolved. It carries the largest
 * volume in the programme and the weakest evidence behind it.
 *
 * ---------------------------------------------------------------------------
 * TWO CORRECTIONS HERE, AND THEY PULL IN OPPOSITE DIRECTIONS
 * ---------------------------------------------------------------------------
 * DOWN — MCF. Both in-sheet Excel modules applied MCF = 1.0 with the note
 * "MCF=1.0 for managed anaerobic sites" as a SHARED parameter across all three
 * sites. Applied to a vertedero that is precisely the classification in doubt,
 * and in the direction that inflates volume. Corrected here to
 * `unmanaged_deep` = 0.8, the IPCC factor for a deep (>5 m) site with
 * uncontrolled waste placement. This reduces generation by 20%.
 * `unmanaged_shallow` (0.4) would halve it again; `managed_anaerobic` (1.0)
 * would restore it. Only a site visit settles which is right, and none has
 * been scheduled.
 *
 * UP — climate zone. Valdivia is one of the wettest cities in Chile at roughly
 * 1,870 mm/yr, well above the engine's 1,000 mm wet/dry threshold, so the site
 * is `wet_temperate` rather than `dry_temperate`. That lifts the decay constant
 * for food organics from k=0.06 to k=0.09 — 50% faster decay, which brings gas
 * forward into the crediting period. Whether the v1 run classified it correctly
 * cannot be checked: the v1 config was never committed.
 *
 * The net of the two was not predictable before running it.
 */
const common = require('./chile-common.js');

const wasteComposition = common.CHILE_COMPOSITION;  // national composite — no site study

// ECS Reporte Tecnico Feb 2026: opened 2004, useful life 20 yr.
// Waste 2017 = 156,745 t/yr; 2022 = 147,489 t/yr. Implied CAGR -1.21%/yr.
//
// BACK-CAST HELD FLAT at the 2017 value for 2004-2016. Projecting a declining
// trend backwards 13 years would imply ~183,500 t/yr in 2004, which is not
// credible for a vertedero of this size and would inflate the accumulated mass
// that drives the whole forecast. Holding flat is the conservative and
// defensible treatment when only two points exist.
//
// CONTRADICTION ON THE RECORD, UNRESOLVED: the project log of 03.06.2026
// records "rapid tonnage growth 2023-2025 (+27%)" for this site, which is the
// opposite direction to the ECS series modelled here. One of the two is wrong.
// The ECS figures are the sourced ones and are used; the contradiction is
// flagged rather than reconciled.
//
// Permitted closure was 2024 and has already passed; the site operates under an
// implied or requested extension. Closure modelled at 2028 per the municipal
// read of 10.06.2026 (~2 years of remaining operation as at mid-2026). The
// legal basis for continued operation is further to be investigated and bears
// on waste-in-place AND on regulatory surplus.
// ---------------------------------------------------------------------------
// ANNUAL WASTE SERIES — municipal record is the anchor
// ---------------------------------------------------------------------------
// OFFICIAL MUNICIPAL RSD RECORD, obtained by ECS (Juan Pablo Berrios) under
// Chile's Ley de Transparencia, sent 01.06.2026. Filed at
// carbon/260601_TrustVal_ECS-Sitios-Prioritarios-RSD-Tonnage-2023-2025-v1.csv
//   2023 = 118,743.233 t   2024 = 126,451.08 t   2025 = 150,710.136 t
// That is +27% across three years, STRONGLY RISING.
//
// THIS REVERSES THE ECS REPORTE TECNICO SERIES. ECS Feb 2026 gave 2017 =
// 156,745 and 2022 = 147,489, i.e. a mild DECLINE. The municipal record and the
// ECS figures disagree in direction as well as level, and the 2022->2023 step
// (147,489 -> 118,743) is a source discontinuity, not a real collapse in
// arrivals. The most likely explanation is definitional: the municipal column
// is `RSDyA_Recibidas` -- residuos solidos domiciliarios Y ASIMILABLES -- while
// the ECS figure is total site intake. FURTHER TO BE INVESTIGATED.
//
// The municipal record is used as the anchor because it is authority-held,
// covers three consecutive years, sits outside SAA confidentiality, and is the
// most recent. It is back-cast FLAT at the 2023 value for 2004-2022 rather than
// projecting the observed growth backwards, which would inflate the accumulated
// mass that drives the entire forecast. Flat back-cast is the conservative
// treatment and it understates early deposition if the ECS figures are right.
// Forward to closure at the 2025 actual.
//
// Municipal record also corrects two things in our own files:
//   - OPERATOR IS NOW `Recotrash SpA (dic. 2025)`, not Servimar Ltda. Our
//     counterparty records name Servimar. The operator changed in December 2025.
//   - Owner is Municipalidad de Valdivia; Tipo de Operacion `Mixta`.
//   - Cierre 2024 with `Plan_de_Cierre: ejecucion proyectada al ano 2028`,
//     which corroborates the 2028 closure modelled here.
//   - Serves 12 comunas, population 399,249. RCA: EIA RES EX 563/2002.
const MUNI = { 2023: 118743.233, 2024: 126451.08, 2025: 150710.136 };
const ECS_2017 = 156745, ECS_2022 = 147489;   // retained for the sensitivity note

const wasteDeposits = [];
for (let y = 2004; y <= 2028; y++) {
    let amount;
    if (y <= 2022)     amount = MUNI[2023];   // flat back-cast, conservative
    else if (MUNI[y])  amount = MUNI[y];      // municipal actuals
    else               amount = MUNI[2025];   // flat forward to closure 2028
    wasteDeposits.push({ year: y, amount: Math.round(amount), composition: wasteComposition });
}
const cagr = null;

const inputData = {
    location: {
        name: 'Vertedero Morrompulli',
        country: 'Chile',
        latitude:  -39.81,   // Valdivia, Los Rios
        longitude: -73.25,
        meanAnnualTemperature: 12.0,  // C  — oceanic temperate
        annualPrecipitation:   1870   // mm/yr — Valdivia
        // -> wet_temperate (MAT < 20, MAP >= 1000)
    },
    // VERTEDERO: uncontrolled placement, no engineered containment.
    // IPCC unmanaged deep (>5 m), MCF = 0.8. See header.
    managementClassification: 'unmanaged_deep',
    ch4GWP: common.CH4_GWP_AR6,
    wasteData: wasteDeposits,
    projectionYears: 15,
    collectionSystem: {
        // 55% flat — programme ramp year-one value, held flat, no cover data.
        // Arguably generous for an unmanaged site with no engineered cover;
        // a vertedero typically supports less. Retained for comparability with
        // Las Quilas and flagged rather than adjusted on judgement alone.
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

module.exports = { inputData, wasteComposition, siteKey: 'morrompulli', cagr,
                   siteLabel: 'Vertedero Morrompulli (Valdivia, Los Rios)' };

if (require.main === module) { require('./chile-run.js').run(module.exports); }
