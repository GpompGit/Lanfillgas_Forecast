/**
 * FOD Calculator v2.3
 * Relleno Sanitario Picachos, Jalisco, Mexico — Pre-feasibility LFG Forecast v2
 *
 * Changes from v1 (2026-05-26):
 *   - Closure year corrected to 2034 (8 years from today)
 *   - Collection efficiency lowered to 30% (conservative pre-feasibility)
 *   - Flare combustion efficiency corrected to 0.90
 *   - Flare configuration: max 3,000 Nm³/h per unit (custom optimizer)
 *   - Annual precipitation corrected: 970 → 860 mm (CONAGUA Guadalajara station)
 *   - Output path updated to OneDrive project folder
 *
 * FLAGGED ASSUMPTIONS (pending Reynaldo confirmation):
 *   1. Open year 2003: UNVERIFIED — to confirm with Reynaldo.
 *   2. Pre-2020 disposal rate 2,000 t/day: PLACEHOLDER — cross-check against
 *      SEMADET annual reports (CAABSA Laureles was still operating in this window).
 *   3. Post-2020 disposal rate 3,063 t/day: Reynaldo confirmed FLOOR
 *      (email 2025-05-22), post-CAABSA closure.
 *   4. Constant disposal rate post-2020: conservative — Guadalajara metro
 *      growth likely pushes actual deposits higher; revisit when annual
 *      tonnage records are available.
 *   5. Climate zone dry_temperate: confirmed by Reynaldo (email 2025-05-22).
 *      NOTE: Guadalajara city MAT from climate stations is ~20.9°C, which is
 *      above the IPCC 20°C tropical threshold. Reynaldo's dry_temperate
 *      selection reflects Picachos site elevation (~1,560 m asl) and expert
 *      local judgment. If CONAGUA station data for the exact site later shows
 *      MAT > 20°C, the model must be rerun with dry_tropical k values
 *      (food_organic: 0.085 vs 0.06 — ~10% impact on headline credit volume).
 *      Recommended: obtain CONAGUA station reading for Picachos before
 *      methodology lock.
 */

const enhancedCalc = require('./fod-calculator-enhanced-v2.3.js');
const pdfGenerator = require('./pdf-report-generator-v2.3.js');
const fs = require('fs');
const path = require('path');

console.log('═'.repeat(80));
console.log('LANDFILL GAS CALCULATOR v2.3 — PICACHOS v2 (closure 2034, 30% collection)');
console.log('═'.repeat(80));

// ============================================================================
// PICACHOS LANDFILL INPUT DATA
// ============================================================================

console.log('\nSetting up scenario...');

// Waste composition — source: Reynaldo email 2025-05-22
const wasteComposition = {
    food_organic:   34.2,
    paper_cardboard: 11.4,
    wood:            0.4,
    textiles:        0.8,
    garden_park:     8.1,
    nappies:        10.3,
    rubber_leather:  0.0,
    inert:          34.8   // non-degradable balance to 100%
};
// Total: 100.0%

// Annual waste deposits (2003–2034)
// 2003–2019: 2,000 t/day × 365.25 = 730,500 t/year  [PLACEHOLDER — pre-2020 rate]
// 2020–2034: 3,063 t/day × 365.25 = 1,118,761 t/year [Reynaldo confirmed floor]
const wasteDeposits = [
    { year: 2003, amount:  730500, composition: wasteComposition },
    { year: 2004, amount:  730500, composition: wasteComposition },
    { year: 2005, amount:  730500, composition: wasteComposition },
    { year: 2006, amount:  730500, composition: wasteComposition },
    { year: 2007, amount:  730500, composition: wasteComposition },
    { year: 2008, amount:  730500, composition: wasteComposition },
    { year: 2009, amount:  730500, composition: wasteComposition },
    { year: 2010, amount:  730500, composition: wasteComposition },
    { year: 2011, amount:  730500, composition: wasteComposition },
    { year: 2012, amount:  730500, composition: wasteComposition },
    { year: 2013, amount:  730500, composition: wasteComposition },
    { year: 2014, amount:  730500, composition: wasteComposition },
    { year: 2015, amount:  730500, composition: wasteComposition },
    { year: 2016, amount:  730500, composition: wasteComposition },
    { year: 2017, amount:  730500, composition: wasteComposition },
    { year: 2018, amount:  730500, composition: wasteComposition },
    { year: 2019, amount:  730500, composition: wasteComposition },
    { year: 2020, amount: 1118761, composition: wasteComposition },
    { year: 2021, amount: 1118761, composition: wasteComposition },
    { year: 2022, amount: 1118761, composition: wasteComposition },
    { year: 2023, amount: 1118761, composition: wasteComposition },
    { year: 2024, amount: 1118761, composition: wasteComposition },
    { year: 2025, amount: 1118761, composition: wasteComposition },
    { year: 2026, amount: 1118761, composition: wasteComposition },
    { year: 2027, amount: 1118761, composition: wasteComposition },
    { year: 2028, amount: 1118761, composition: wasteComposition },
    { year: 2029, amount: 1118761, composition: wasteComposition },
    { year: 2030, amount: 1118761, composition: wasteComposition },
    { year: 2031, amount: 1118761, composition: wasteComposition },
    { year: 2032, amount: 1118761, composition: wasteComposition },
    { year: 2033, amount: 1118761, composition: wasteComposition },
    { year: 2034, amount: 1118761, composition: wasteComposition }
    // Closure 2034 — no deposits after this year
];

const inputData = {
    location: {
        name: 'Relleno Sanitario Picachos',
        country: 'Mexico',
        latitude:  20.44,
        longitude: -103.41,
        meanAnnualTemperature: 18.5,  // °C — see climate-zone note in header
        annualPrecipitation:    860   // mm/year — CONAGUA Guadalajara station (corrected from 970)
    },
    managementClassification: 'managed_anaerobic',  // MCF = 1.0
    ch4GWP: 27.9,  // IPCC AR6 100-year
    wasteData: wasteDeposits,
    projectionYears: 20,   // post-closure tail: 2034 + 20 = 2054
    collectionSystem: {
        degreeCollectionPc:         30,    // 30% — conservative pre-feasibility
        startCollectionYear:       2027,
        engineEfficiency:          0.35,
        ch4Fraction:               0.5,
        flareAvailability:         0.95,
        flareCombustionEfficiency: 0.90   // 90% destruction efficiency
    },
    creditingPeriod: { start: 2027, end: 2046 },   // 20-year crediting period
    energySystem: {
        energyGeneration:              true,
        engineAvailability:            0.75,
        startYearElectricityProduction: 2027,
        gridMixGreyEmissions:           454   // g CO2eq/kWh — Mexico grid (SEMARNAT 2023)
    }
};

// ============================================================================
// CUSTOM FLARE CONFIGURATION — max 3,000 Nm³/h per unit
// Replaces the standard optimizeFlareConfiguration() which sizes a single
// large flare. Here we size the plant with commercial-standard 3,000 Nm³/h
// units and determine how many are needed to cover the post-closure peak.
// ============================================================================

const MAX_FLARE_UNIT_NM3H = 3000;

function buildCustomFlareConfig(annualResults, maxUnitCapacity, flareAvailability) {
    const collectableData = annualResults.filter(r => r.collectable_lfg_nm3h > 0);

    if (collectableData.length === 0) {
        return {
            flares: [], totalCapacity: 0, averageCoverage: 0,
            annualFlared: annualResults.map(r => ({
                ...r, flared_lfg_nm3h: 0, flared_ch4_tonnes: 0, unflared_lfg_nm3h: 0
            }))
        };
    }

    const peakFlow   = Math.max(...collectableData.map(r => r.collectable_lfg_nm3h));
    const numUnits   = Math.ceil(peakFlow / maxUnitCapacity);
    const totalCap   = numUnits * maxUnitCapacity;
    const minPerUnit = maxUnitCapacity / 5;  // 1:5 turndown

    let totalAvail = 0;
    let totalCaptured = 0;

    const annualFlared = annualResults.map(r => {
        if (r.collectable_lfg_nm3h === 0) {
            return { ...r, flared_lfg_nm3h: 0, flared_ch4_tonnes: 0, unflared_lfg_nm3h: 0 };
        }
        totalAvail += r.collectable_lfg_nm3h;

        const flaredFlow  = Math.min(r.collectable_lfg_nm3h, totalCap) * flareAvailability;
        totalCaptured    += flaredFlow;

        const flaredCH4_tonnes = flaredFlow * 0.5 * 8760 / 1000 * 0.717;
        return {
            ...r,
            flared_lfg_nm3h:   flaredFlow,
            flared_ch4_tonnes: flaredCH4_tonnes,
            unflared_lfg_nm3h: r.collectable_lfg_nm3h - flaredFlow
        };
    });

    const activeYears = collectableData.map(r => r.year);
    const flares = Array.from({ length: numUnits }, () => ({
        capacity: maxUnitCapacity,
        minFlow:  minPerUnit,
        activeYears
    }));

    return {
        flares,
        totalCapacity:   totalCap,
        averageCoverage: totalAvail > 0 ? totalCaptured / totalAvail : 0,
        annualFlared
    };
}

// ============================================================================
// DISPLAY INPUT PARAMETERS
// ============================================================================

console.log('\nInput Parameters:');
console.log(`  Landfill:              ${inputData.location.name}, ${inputData.location.country}`);
console.log(`  Coordinates:           ${inputData.location.latitude}°N, ${inputData.location.longitude}°E`);
console.log(`  MAT:                   ${inputData.location.meanAnnualTemperature} °C`);
console.log(`  MAP:                   ${inputData.location.annualPrecipitation} mm/year (CONAGUA corrected)`);
console.log(`  Waste period:          ${wasteDeposits[0].year}–${wasteDeposits[wasteDeposits.length-1].year} (closure 2034)`);
console.log(`  Total waste:           ${wasteDeposits.reduce((s,w) => s+w.amount, 0).toLocaleString('en-US')} tonnes`);
console.log(`  Collection efficiency: ${inputData.collectionSystem.degreeCollectionPc}%`);
console.log(`  Flare efficiency:      ${(inputData.collectionSystem.flareCombustionEfficiency*100).toFixed(0)}%`);
console.log(`  Flare availability:    ${(inputData.collectionSystem.flareAvailability*100).toFixed(0)}%`);
console.log(`  Max flare unit size:   ${MAX_FLARE_UNIT_NM3H.toLocaleString()} Nm³/h`);
console.log(`  Energy generation:     ${inputData.energySystem.energyGeneration ? 'YES' : 'NO'}`);
console.log(`  Engine availability:   ${(inputData.energySystem.engineAvailability*100).toFixed(0)}%`);
console.log(`  Crediting period:      ${inputData.creditingPeriod.start}–${inputData.creditingPeriod.end}`);
console.log(`  Grid emissions:        ${inputData.energySystem.gridMixGreyEmissions} g CO2eq/kWh`);

// ============================================================================
// RUN FOD CALCULATION
// ============================================================================

console.log('\nRunning FOD calculation...');
const results = enhancedCalc.calculateLandfillGas(inputData);

console.log(`  Climate zone:          ${results.metadata.climateZone}`);
console.log(`  MCF:                   ${results.metadata.MCF} (${results.metadata.MCFName})`);
console.log(`  CH4 GWP:               ${results.metadata.ch4GWP}`);
console.log(`  Blower delta P:        ${results.metadata.blowerDeltaPressure_mbar} mbar`);

// ============================================================================
// SUMMARY RESULTS
// ============================================================================

console.log('\n' + '─'.repeat(80));
console.log('SUMMARY RESULTS — PICACHOS v2');
console.log('─'.repeat(80));
console.log(`  Total CH4 generated:   ${results.totals.total_ch4_tonnes.toFixed(0).toLocaleString('en-US')} tonnes`);
console.log(`  Collectable CH4 (30%): ${results.totals.total_collectable_ch4_tonnes.toFixed(0).toLocaleString('en-US')} tonnes`);
console.log(`  Total electricity:     ${results.totals.total_electricity_MWh.toFixed(0).toLocaleString('en-US')} MWh`);
console.log(`  Blower grid emissions: ${results.totals.total_blower_emissions_tCO2eq.toFixed(0).toLocaleString('en-US')} tCO2eq`);

const peakLFG  = Math.max(...results.annual_results.map(r => r.lfg_generated_nm3h));
const peakYear = results.annual_results.find(r => r.lfg_generated_nm3h === peakLFG).year;
console.log(`  Peak LFG:              ${peakLFG.toFixed(0)} Nm³/h (year ${peakYear})`);

// ============================================================================
// CUSTOM FLARE CONFIGURATION (3,000 Nm³/h units)
// ============================================================================

console.log('\nBuilding flare configuration (max 3,000 Nm³/h units)...');
const flareConfig = buildCustomFlareConfig(
    results.annual_results,
    MAX_FLARE_UNIT_NM3H,
    inputData.collectionSystem.flareAvailability
);

console.log(`\n  Units required:        ${flareConfig.flares.length} × ${MAX_FLARE_UNIT_NM3H} Nm³/h`);
console.log(`  Total flare capacity:  ${flareConfig.totalCapacity.toLocaleString()} Nm³/h`);
console.log(`  Average gas captured:  ${(flareConfig.averageCoverage*100).toFixed(1)}%`);
flareConfig.flares.forEach((f, i) => {
    console.log(`  Flare ${i+1}: ${f.capacity} Nm³/h  |  min ${f.minFlow} Nm³/h  |  active ${f.activeYears[0]}–${f.activeYears[f.activeYears.length-1]}`);
});

results.annual_results = flareConfig.annualFlared;

// ============================================================================
// CARBON CREDITS
// ============================================================================

console.log('\nCalculating carbon credits...');
const flareCombustionEfficiency = inputData.collectionSystem.flareCombustionEfficiency;
const carbonCredits = pdfGenerator.calculateCarbonCredits(
    results.annual_results,
    flareCombustionEfficiency,
    results.totals.total_blower_emissions_tCO2eq,
    { energyGeneration: inputData.energySystem.energyGeneration }
);

console.log(`  Total raw credits:     ${carbonCredits.totalRawCredits.toFixed(0).toLocaleString('en-US')} tCO2eq`);
if (carbonCredits.indaApplied) {
    console.log(`  INDA adjustment:      -${carbonCredits.totalINDAadjustment.toFixed(0).toLocaleString('en-US')} tCO2eq`);
}
console.log(`  Total net credits:     ${carbonCredits.totalNetCredits.toFixed(0).toLocaleString('en-US')} tCO2eq`);
console.log(`  Avg annual credits:    ${carbonCredits.avgAnnualCredits.toFixed(0).toLocaleString('en-US')} tCO2eq/year`);

// ============================================================================
// APPLY CREDITING PERIOD FILTER
// ============================================================================

const { start: cpStart, end: cpEnd } = inputData.creditingPeriod;
console.log(`\nFiltering to crediting period ${cpStart}–${cpEnd}...`);

results.annual_results = results.annual_results.filter(r => r.year >= cpStart && r.year <= cpEnd);
carbonCredits.annualCredits = carbonCredits.annualCredits.filter(c => c.year >= cpStart && c.year <= cpEnd);
carbonCredits.totalRawCredits   = carbonCredits.annualCredits.reduce((s,c) => s + c.raw_carbon_credits_tco2eq, 0);
carbonCredits.totalINDAadjustment = carbonCredits.annualCredits.reduce((s,c) => s + c.inda_adjustment_tco2eq, 0);
carbonCredits.totalGrossCredits = carbonCredits.annualCredits.reduce((s,c) => s + c.gross_carbon_credits_tco2eq, 0);
carbonCredits.totalNetCredits   = carbonCredits.annualCredits.reduce((s,c) => s + c.net_carbon_credits_tco2eq, 0);
carbonCredits.avgAnnualCredits  = carbonCredits.annualCredits.length > 0
    ? carbonCredits.totalNetCredits / carbonCredits.annualCredits.length : 0;

console.log(`  Years in period:       ${results.annual_results.length}`);
console.log(`  Period net credits:    ${carbonCredits.totalNetCredits.toFixed(0).toLocaleString('en-US')} tCO2eq`);

// ============================================================================
// EXPORT CSV
// ============================================================================

const oneDriveBase = 'C:\\Users\\GuillermoPomphile\\TrustVal Gmbh\\TrustVal - Documents\\1000 Business\\1030 Business Development\\1031 Countries\\Mexico\\Pichachos';
const csvPath = path.join(oneDriveBase, '260526_TrustVal_Picachos-LFG-Forecast-v2.csv');
const pdfPath = path.join(oneDriveBase, '260526_TrustVal_Picachos-LFG-Forecast-v2.pdf');

const csvData = results.annual_results.map(row => {
    const c = carbonCredits.annualCredits.find(x => x.year === row.year);
    const entry = {
        Year: row.year,
        'Waste (tonnes)': row.waste_deposited_tonnes,
        'LFG (Nm3/h)': row.lfg_generated_nm3h.toFixed(0),
        'Collectable (Nm3/h)': row.collectable_lfg_nm3h.toFixed(0),
        'Flared (Nm3/h)': (row.flared_lfg_nm3h || 0).toFixed(0),
        'Max Potential Power [kW]': row.power_potential_kW.toFixed(0),
        'Blower (kW)': row.blower_power_kW.toFixed(1),
        'Energy (MWh)': (row.electricity_potential_kWh / 1000).toFixed(0),
        'Raw Credits (tCO2eq)': (c?.raw_carbon_credits_tco2eq || 0).toFixed(0)
    };
    if (carbonCredits.indaApplied) {
        entry['INDA Factor'] = c?.inda_factor > 0 ? `${(c.inda_factor*100).toFixed(0)}%` : '0%';
        entry['INDA Adjustment (tCO2eq)'] = (c?.inda_adjustment_tco2eq || 0).toFixed(0);
    }
    entry['Net Credits (tCO2eq)'] = (c?.net_carbon_credits_tco2eq || 0).toFixed(0);
    return entry;
});

fs.writeFileSync(csvPath, Object.keys(csvData[0]).join(',') + '\n' + csvData.map(r => Object.values(r).join(',')).join('\n'), 'utf8');
console.log(`\n✓ CSV: ${csvPath}`);

// ============================================================================
// CONSOLE TABLE
// ============================================================================

console.log('\n' + '─'.repeat(80));
console.log(`PICACHOS ANNUAL DATA — CREDITING PERIOD ${cpStart}–${cpEnd}`);
console.log('─'.repeat(80));
console.log('  Year | Collect. | Flared | Unflared | Power | Blower | Credits');
console.log('       | (Nm³/h)  | (Nm³/h)| (Nm³/h)  | (kW)  | (kW)   | (tCO₂eq)');
console.log('  ' + '─'.repeat(70));
results.annual_results.forEach(r => {
    const c = carbonCredits.annualCredits.find(x => x.year === r.year);
    console.log(
        `  ${r.year} | ` +
        `${r.collectable_lfg_nm3h.toFixed(0).padStart(8)} | ` +
        `${(r.flared_lfg_nm3h||0).toFixed(0).padStart(6)} | ` +
        `${(r.unflared_lfg_nm3h||0).toFixed(0).padStart(8)} | ` +
        `${r.power_potential_kW.toFixed(0).padStart(5)} | ` +
        `${r.blower_power_kW.toFixed(1).padStart(6)} | ` +
        `${(c?.net_carbon_credits_tco2eq||0).toFixed(0).padStart(7)}`
    );
});

// ============================================================================
// GENERATE PDF
// ============================================================================

const kValues  = results.k_values;
const l0Values = {};
for (const [wt, doc] of Object.entries(enhancedCalc.DOC_VALUES)) {
    l0Values[wt] = doc * 0.5 * 0.5 * (16/12);
}

const graphDataGasWaste = {
    ...enhancedCalc.extractGraphDataGasWaste(results),
    flared_lfg_nm3h: results.annual_results.map(r => r.flared_lfg_nm3h || 0)
};
const graphData = {
    gasWaste:    graphDataGasWaste,
    powerEnergy: enhancedCalc.extractGraphDataPowerEnergy(results)
};

results.flareConfig   = flareConfig;
results.carbonCredits = carbonCredits;

const projectInfo = {
    landfillName: inputData.location.name,
    location:     inputData.location.country,
    coordinates:  { latitude: inputData.location.latitude, longitude: inputData.location.longitude },
    meanAnnualTemperature: inputData.location.meanAnnualTemperature,
    annualPrecipitation:   inputData.location.annualPrecipitation,
    author: 'TrustVal GmbH',
    wasteComposition,
    kValues, l0Values,
    managementClassification:     results.metadata.managementClassification,
    managementClassificationName: results.metadata.MCFName,
    MCF:                  results.metadata.MCF,
    flareAvailability:    inputData.collectionSystem.flareAvailability,
    flareCombustionEfficiency,
    creditingPeriod:      inputData.creditingPeriod,
    energyGenerationEnabled:          inputData.energySystem.energyGeneration,
    engineAvailability:               inputData.energySystem.engineAvailability,
    startYearElectricityProduction:   inputData.energySystem.startYearElectricityProduction,
    blowerDeltaPressure:              results.metadata.blowerDeltaPressure_mbar,
    gridMixGreyEmissions:             inputData.energySystem.gridMixGreyEmissions
};

console.log('\nGenerating PDF report...');
pdfGenerator.generatePDFReport(results, graphData, pdfPath, projectInfo, './trustval-logo.png')
    .then(p => {
        console.log('\n' + '═'.repeat(80));
        console.log('SUCCESS — PICACHOS v2 PDF GENERATED');
        console.log('═'.repeat(80));
        console.log(`\nPDF:  ${p}`);
        console.log(`CSV:  ${csvPath}`);
        console.log(`\nScenario summary:`);
        console.log(`  Closure year:            2034`);
        console.log(`  Collection efficiency:   30%`);
        console.log(`  Flare units:             ${flareConfig.flares.length} × ${MAX_FLARE_UNIT_NM3H} Nm³/h`);
        console.log(`  Flare combustion eff.:   90%`);
        console.log(`  Crediting period net:    ${carbonCredits.totalNetCredits.toFixed(0).toLocaleString('en-US')} tCO2eq (${cpStart}–${cpEnd})`);
        console.log(`  Avg annual credits:      ${carbonCredits.avgAnnualCredits.toFixed(0).toLocaleString('en-US')} tCO2eq/year`);
        console.log('\n' + '═'.repeat(80));
    })
    .catch(err => console.error('PDF generation error:', err));
