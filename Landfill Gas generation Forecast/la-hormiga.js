/**
 * CTI La Hormiga — Comuna San Felipe, Provincia San Felipe de Aconcagua,
 * Region de Valparaiso, Chile
 * Operator: Servicios GEA Limitada (RUT 78.591.180-6)
 *
 * TrustVal GmbH · Tom Bachmann · Forecast v3 · 07.08.2026
 * Basis: see chile-common.js header (VMR0016 v1.0 / Article 6.2 / flare-only /
 * EX-ANTE INTERNAL grade — no meter, no header, no pump trial).
 *
 * ---------------------------------------------------------------------------
 * WHAT CHANGED FROM v1 (03.06.2026) AND v2 (03.08.2026)
 * ---------------------------------------------------------------------------
 * v1 modelled a FLAT 83,290 t/yr. That was NOT an arbitrary figure -- it is the
 * official municipal RSD tonnage for 2025 (Ley de Transparencia record,
 * 83,290.43 t), held flat. A defensible choice at the time, but a single year
 * held flat is not a series, and the municipal column counts RSD y asimilables
 * rather than total site intake. The signed Ficha declares 104,981-112,383 t/yr
 * of TOTAL intake from 2018, which is what a FOD needs.
 * v2 was parameterised from the Ficha and was substantially right, but its
 * input configuration was never committed anywhere — the script existed only
 * on one Windows machine and the workbook sheet `LH Forecast v2` carries
 * hard-typed output values. The v2 number was therefore not reproducible from
 * the repo or from OneDrive. THIS FILE MAKES IT REPRODUCIBLE. That is the
 * reason v3 exists, as much as any change in the numbers.
 *
 * v3 also replaces the national 3-category composition composite with the
 * SITE-SPECIFIC characterisation from the PUCV environmental impact study
 * recorded at Ficha 4.2. That is the single largest input change.
 *
 * ---------------------------------------------------------------------------
 * PRIMARY SOURCE
 * ---------------------------------------------------------------------------
 * Ficha Tecnica CTI La Hormiga, signed 14.07.2026 by Luis Parra Munoz for
 * Servicios GEA Ltda, countersigned by Barbara Garcia Vergara for ECS.
 * Filed: 7000 Projects/T260803_CL_La Hormiga/7005 Site Information/
 *        7005b Technical Data/Ficha Tecnica CTI La Hormiga firmada.pdf
 * 10-page scan, no text layer — read as page images 07.08.2026.
 * RCA N 1371/2009, COREMA V Region de Valparaiso, 14.09.2009.
 */

const enhancedCalc = require('./fod-calculator-enhanced-v2.3.js');
const pdfGenerator = require('./pdf-report-generator-v2.3.js');
const common = require('./chile-common.js');

// ---------------------------------------------------------------------------
// WASTE COMPOSITION — Ficha 4.2, PUCV environmental impact study (SITE-SPECIFIC)
// ---------------------------------------------------------------------------
// Declared: alimentos y organicos 58.66 / jardines 2.00 / papel y carton 10.97 /
//           madera 2.50 / textiles 4.59 / plasticos 6.38 / otros 14.90 = 100.00
// Mapping to the 8 IPCC fractions:
//   plasticos (6.38, no CH4) + otros (14.90) -> inert 21.28
//   nappies and rubber_leather are NOT separately reported by PUCV. Both carry
//   DOC, so placing their mass in `otros`->inert is CONSERVATIVE (understates
//   gas). Not corrected — we do not have the disaggregation.
const wasteComposition = {
    food_organic:    58.66,
    garden_park:      2.00,
    paper_cardboard: 10.97,
    wood:             2.50,
    textiles:         4.59,
    nappies:          0.00,
    rubber_leather:   0.00,
    inert:           21.28
};

// ---------------------------------------------------------------------------
// ANNUAL WASTE SERIES — Ficha 4.1 (operator-declared, signed)
// ---------------------------------------------------------------------------
// Site opened September 2014.
//
// INTERPRETATION, stated because it is load-bearing for 2015-2017:
// The Ficha notes dual operation with part of the intake diverted to the old
// Vertedero — 2015 partial, 2016 "por orden autoridad sanitaria", 2017 dual
// until May then 100% to the relleno from June. The table is read here as the
// RELLENO's own intake, with the diverted tonnage simply not appearing in it.
// That is the natural reading, because the diversion note is what explains the
// 2016 anomaly (37,223 against ~100,000 either side). The alternative reading —
// that the table is total site intake of which some went to the vertedero —
// would make relleno intake LOWER still in those three years. Our reading is
// therefore the higher of the two; the exposure is limited to three early years
// whose contribution to 2027-2036 generation is modest.
// The old vertedero is outside the project boundary.
const C = wasteComposition;

// CLOSURE YEAR — the two sources disagree and this is a real input decision.
//   Municipal record (Ley de Transparencia, 01.06.2026): Inicio 2014,
//     vida util 20 yr, Cierre 2034. RCA 1371/2009 grants a nominal 20-year life.
//   Ficha Tecnica (operator, signed 14.07.2026): vida util restante 17 years,
//     to June 2043.
//   Capacity check: 3,603,208 m3 x 0.85 t/m3 = ~3,062,700 t, less ~1,075,024 t
//     placed to 31.03.2026, leaves ~1,987,676 t / 108,000 = ~18 yr -> 2044.
// The capacity arithmetic supports the operator's 2043; the permit supports
// 2034, and the RCA itself states the 20 years were an ESTIMATE dependent on
// actual disposal rate. 2034 is taken as the BASE CASE because it is the
// permitted life and the conservative reading. Effect on the 2027-2036
// crediting period is small -- waste placed after 2034 contributes almost
// nothing to gas before 2036 -- but the choice is recorded rather than assumed.
const CLOSURE_YEAR = 2034;   // permitted; operator claims 2043
const wasteDeposits = [
    // 94,203 t accumulated Sept 2014 -> end 2015, placed as a single 2015 entry
    { year: 2015, amount:  94203, composition: C },  // dual operation
    { year: 2016, amount:  37223, composition: C },  // dual, by sanitary-authority order
    { year: 2017, amount:  76083, composition: C },  // dual to May; 100% relleno from June
    { year: 2018, amount: 104981, composition: C },  // 100% relleno from here
    { year: 2019, amount:  97297, composition: C },
    { year: 2020, amount:  93744, composition: C },
    { year: 2021, amount: 106446, composition: C },
    { year: 2022, amount: 104989, composition: C },
    // 2023 and 2024 exceed the RCA cap of 108,000 t/yr ON THE OPERATOR'S OWN
    // DECLARED SERIES. On the municipal RSD record they do NOT (91,294 and
    // 95,964). The two sources measure different things -- `RSDyA_Recibidas`
    // is household and assimilable waste, the Ficha is total intake -- so
    // whether the RCA cap bites depends on whether it is written against total
    // intake or against RSD. That must be read from the full 172-page RCA and
    // is FURTHER TO BE INVESTIGATED. The over-cap finding is NOT established.
    { year: 2023, amount: 111564, composition: C },
    { year: 2024, amount: 112383, composition: C },
    { year: 2025, amount: 107192, composition: C },
    // 2026 forward at the RCA PERMITTED ceiling of 108,000 t/yr.
    // Ficha Q1 2026 = 28,919 t, which annualises to 115,676 — above the cap.
    // Projecting the actual run-rate would model a continuing permit exceedance
    // into a document that goes to a VVB and to a buyer. 108,000 is both the
    // defensible rate and the conservative one.
    ...Array.from({ length: CLOSURE_YEAR - 2026 + 1 }, (_, i) => ({
        year: 2026 + i, amount: 108000, composition: C
    }))
    // Closure at CLOSURE_YEAR — see the note above. Base case 2034 (permitted).
];

const inputData = {
    location: {
        name: 'CTI La Hormiga',
        country: 'Chile',
        latitude:  -32.75,   // San Felipe, Aconcagua valley
        longitude: -70.72,
        meanAnnualTemperature: 15.5,  // C  — semi-arid Mediterranean, interior valley
        annualPrecipitation:    250   // mm/yr — Aconcagua valley
        // -> dry_temperate (MAT < 20, MAP < 1000)
    },
    // Relleno sanitario: engineered containment, GCL + HDPE base liner, daily
    // cover, current height 25-30 m (>5 m). IPCC managed anaerobic, MCF = 1.0.
    managementClassification: 'managed_anaerobic',
    ch4GWP: common.CH4_GWP_AR6,
    wasteData: wasteDeposits,
    projectionYears: 15,
    collectionSystem: {
        // 50% flat. SITE-JUSTIFIED, and the only one of the three with site
        // evidence behind it: Ficha 4.4 records final cover of 60 cm natural
        // soil and intermediate cover of 15 cm natural soil, with NO surface
        // geomembrane cap. A soil-only cover limits the vacuum an active field
        // can hold before it draws ambient air. This is an ex-ante forecasting
        // assumption, not a methodology parameter.
        degreeCollectionPc:        50,
        startCollectionYear:       2027,
        engineEfficiency:          0.35,
        ch4Fraction:               common.CH4_FRACTION,
        flareAvailability:         common.FLARE_AVAILABILITY,
        flareCombustionEfficiency: common.FLARE_COMBUSTION_EFF
    },
    creditingPeriod: common.CREDITING_PERIOD,
    energySystem: {
        energyGeneration: false,   // flare-only; Phase 1 scope accepted by SEA 02.06.2026
        engineAvailability: 0.75,
        startYearElectricityProduction: 9999,
        gridMixGreyEmissions: 0
    }
};

module.exports = { inputData, wasteComposition, siteKey: 'la-hormiga',
                   siteLabel: 'CTI La Hormiga (San Felipe, Valparaiso)' };

if (require.main === module) {
    const runner = require('./chile-run.js');
    runner.run(module.exports);
}
