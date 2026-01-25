/**
 * Test Enhanced Calculator v2.2
 * 
 * CRITICAL FIX APPLIED: k values corrected to IPCC 2006 Table 3.3
 * Previous versions used incorrect k values (2-3x too high for dry_temperate)
 * 
 * Corrected k values for Gori (Dry Temperate):
 * - Food: 0.06 (was 0.185 - FIXED, now 3x lower)
 * - Paper: 0.04 (was 0.07 - FIXED, now correct)
 * - Wood: 0.02 (was 0.035 - FIXED, now correct)
 * 
 * New features:
 * - Waste composition table in PDF
 * - L0 and k values display
 * - Improved formatting
 */

const enhancedCalc = require('./fod-calculator-enhanced.js');
const baseCalc = require('./fod-calculator.js');
const pdfGenerator = require('./pdf-report-generator-v2.2.js');

console.log('\n' + '═'.repeat(80));
console.log('LANDFILL GAS CALCULATOR v2.2 - WITH WASTE COMPOSITION TABLE');
console.log('═'.repeat(80) + '\n');

// ============================================================================
// TEST SCENARIO
// ============================================================================

console.log('Setting up test scenario...\n');

// Define waste input over multiple years
const wasteInputData = [
    { year: 2013, amount: 316563 },
    { year: 2014, amount: 352333 },
    { year: 2015, amount: 388103 },
    { year: 2016, amount: 423873 },
    { year: 2017, amount: 459643 },
    { year: 2018, amount: 495413 },
    { year: 2019, amount: 531183 },
    { year: 2020, amount: 566953 },
    { year: 2021, amount: 602723 },
    { year: 2022, amount: 638493 },
    { year: 2023, amount: 674263 },
    { year: 2024, amount: 710013 },
    { year: 2025, amount: 745803 },
    { year: 2026, amount: 0 }
];

// Waste composition
const wasteComposition = {
    food_organic: 46.03,
    paper_cardboard: 12.32,
    wood: 1.07,
    textiles: 5.11,
    garden_park: 0,
    inert: 35.47
};

// Build waste history
const wasteHistory = wasteInputData.map(w => ({
    year: w.year,
    amount: w.amount,
    composition: wasteComposition
}));

// Complete input data
const inputData = {
    wasteHistory: wasteHistory,
    
    siteCharacteristics: {
        depth: 12,
        coverType: 'final',
        gasCollection: true,
        landfillMassHeight: 25,  // NEW: LMH in meters for MCF calculation
        topCoverQuality: 'good'  // NEW: 'good' or 'poor' (poor reduces MCF by 10-20%)
    },
    
    collectionSystem: {
        degreeCollectionPc: 50,
        startCollectionYear: 2026,
        engineEfficiency: 0.35,
        ch4Fraction: 0.5,
        flareAvailability: 0.95,  // standard 90..95% availability factor
        flareCombustionEfficiency: 0.99 // standard 99% efficiency with flue gas analyzer, otherwise if D:L <10 use 0.90
    },
    
    latitude: 42,                    // Gori coordinates
    meanAnnualTemperature: 13,       // NEW: Mean Annual Temperature (°C) - Required for climate zone
    precipitation: 500,              // mm/year (dry climate)
    projectionYears: 20,
    modelCorrectionFactor: 1.0  // Optional theta value
};

console.log('Input Parameters:');
console.log(`  Landfill: Gori Municipality, Georgia`);
console.log(`  Coordinates: 41.99°, 44.14°`);
console.log(`  Mean Annual Temperature: ${inputData.meanAnnualTemperature}°C`);
console.log(`  Precipitation: ${inputData.precipitation} mm/year`);
console.log(`  Waste Period: ${wasteInputData[0].year} - ${wasteInputData[wasteInputData.length - 1].year}`);
console.log(`  Total Waste: ${wasteInputData.reduce((sum, w) => sum + w.amount, 0).toLocaleString()} tonnes`);
console.log(`  Collection Efficiency: ${inputData.collectionSystem.degreeCollectionPc}%\n`);
console.log(`  Flare Combustion Efficiency: ${(inputData.collectionSystem.flareCombustionEfficiency * 100).toFixed(1)}%\n`);

// ============================================================================
// RUN CALCULATIONS
// ============================================================================

console.log('Running FOD calculation...\n');

const results = enhancedCalc.calculateLandfillGasEnhanced(inputData);

// Determine climate zone using temperature (IPCC method)
const climateZone = baseCalc.determineClimateZone(inputData.meanAnnualTemperature, inputData.precipitation);
const kValues = baseCalc.IPCC_CONSTANTS.k_values[climateZone];

console.log(`Climate Zone: ${climateZone}`);
console.log(`MCF: ${results.metadata.MCF}\n`);

// ============================================================================
// OPTIMIZE FLARE CONFIGURATION
// ============================================================================

console.log('Optimizing flare configuration...\n');

const flareAvailability = inputData.collectionSystem.flareAvailability || 1.0;
const flareConfig = pdfGenerator.optimizeFlareConfiguration(results.annual_results, 0.95, flareAvailability);

results.annual_results = flareConfig.annualFlared;
results.flareConfig = flareConfig;

// ============================================================================
// CALCULATE CARBON CREDITS
// ============================================================================

console.log('Calculating carbon credits...\n');

const flareCombustionEfficiency = inputData.collectionSystem.flareCombustionEfficiency || 0.99;
const carbonCredits = pdfGenerator.calculateCarbonCredits(results.annual_results, flareCombustionEfficiency);
results.carbonCredits = carbonCredits;

// ============================================================================
// DISPLAY RESULTS
// ============================================================================

console.log('═'.repeat(80));
console.log('RESULTS SUMMARY');
console.log('═'.repeat(80));

console.log('\n[FLARE SYSTEM]');
console.log(`  Number of Flares: ${flareConfig.flares.length}`);
flareConfig.flares.forEach((flare, idx) => {
    console.log(`  ${idx + 1}. ${flare.name}:`);
    console.log(`     Capacity: ${flare.capacity_min_nm3h.toLocaleString()} - ${flare.capacity_max_nm3h.toLocaleString()} Nm³/h`);
    console.log(`     Installation: ${flare.installation_year}`);
});
console.log(`  Total Capacity: ${flareConfig.totalCapacity.toLocaleString()} Nm³/h`);
console.log(`  Coverage: ${flareConfig.averageCoverage.toFixed(1)}%`);

console.log('\n[CARBON CREDITS]');
console.log(`  Total: ${carbonCredits.totalCredits.toLocaleString(undefined, {maximumFractionDigits: 0})} tCO₂eq`);
console.log(`  Average Annual: ${carbonCredits.averageAnnual.toLocaleString(undefined, {maximumFractionDigits: 0})} tCO₂eq/year`);

console.log('\n[ENERGY]');
console.log(`  Peak Power: ${results.summary.peak_power_kw.toFixed(0)} kW`);
console.log(`  Total Energy: ${results.summary.total_energy_gwh.toFixed(2)} GWh`);

// ============================================================================
// PREPARE GRAPH DATA
// ============================================================================

console.log('\n\nPreparing PDF report...');

const graphDataGasWaste = {
    ...enhancedCalc.extractGraphDataGasWaste(results),
    flared_lfg_nm3h: results.annual_results.map(r => r.flared_lfg_nm3h || 0)
};

const graphDataPowerEnergy = enhancedCalc.extractGraphDataPowerEnergy(results);

const graphData = {
    gasWaste: graphDataGasWaste,
    powerEnergy: graphDataPowerEnergy
};

// ============================================================================
// CALCULATE L0 VALUES FOR TABLE
// ============================================================================

// L0 (methane generation potential) = DOC × DOCf × F × (16/12)
// Where DOC = Degradable Organic Carbon, DOCf = 0.5, F = 0.5
const DOC_VALUES = baseCalc.IPCC_CONSTANTS.DOC;
const DOCf = baseCalc.IPCC_CONSTANTS.DOCf;
const F = baseCalc.IPCC_CONSTANTS.F;
const CONVERSION = 16/12;

const l0Values = {};
Object.keys(DOC_VALUES).forEach(wasteType => {
    // L0 in m³ CH4 per Mg waste = DOC × DOCf × F × (16/12) × (1000 kg/Mg) × (1/0.717 kg/m³)
    // Simplified: DOC × DOCf × F × 16/12 × 1000/0.717
    l0Values[wasteType] = DOC_VALUES[wasteType] * DOCf * F * CONVERSION * (1000 / 0.717) / 1000;
    // Further simplified for typical reporting (m³/Mg)
    l0Values[wasteType] = DOC_VALUES[wasteType] * 0.5 * 0.5 * 1.333 * 1.395;
});

// ============================================================================
// GENERATE PDF REPORT
// ============================================================================

const projectInfo = {
    landfillName: 'Gori Landfill',
    location: 'Gori Municipality, Shida Kartli region, Georgia',
    coordinates: {
        latitude: 41.99,
        longitude: 44.14
    },
    meanAnnualTemperature: 13,   // NEW: Mean Annual Temperature (°C)
    annualPrecipitation: 500,
    landfillMassHeight: 25,      // NEW: LMH for MCF calculation and PDF display
    flareCombustionEfficiency: inputData.collectionSystem.flareCombustionEfficiency || 0.99,
    modelCorrectionFactor: inputData.modelCorrectionFactor || 1.0,
    author: 'TrustVal GmbH',
    
    // NEW: Waste composition and parameters for table
    wasteComposition: wasteComposition,
    kValues: kValues,
    l0Values: l0Values
};

const outputPath = './landfill-gas-report-v2.2.pdf';
const logoPath = './trustval-logo.png';  // Optional

pdfGenerator.generatePDFReport(results, graphData, outputPath, projectInfo, logoPath)
    .then(path => {
        console.log('\n' + '═'.repeat(80));
        console.log('SUCCESS!');
        console.log('═'.repeat(80));
        console.log(`\nPDF report generated: ${path}`);
        console.log('\n✓ Improvements in v2.2:');
        console.log('  • Logo on right, company name on left');
        console.log('  • Waste composition table with L₀ and k values');
        console.log('  • Updated IPCC reference text');
        console.log('  • Left-aligned text, closer margins');
        console.log('  • Flare capacities rounded to nearest 100');
        console.log('  • Both charts on same page');
        console.log('  • Table with alternating row colors');
        console.log('  • Centered table headers and cells');
        console.log('  • Horizontal cell borders');
        console.log('\nOpen the PDF to see all improvements!\n');
        console.log('═'.repeat(80) + '\n');
    })
    .catch(error => {
    console.error('\n❌ ERROR:', error.message);
    console.error('\nFull error:');
    console.error(error);  // Show the complete error
    console.error('\nStack trace:');
    console.error(error.stack);  // Show where it happened
    console.error('\nTroubleshooting:');
    console.error('  1. Run: npm install');
    console.error('  2. Logo is optional (PDF works without it)');
    console.error('  3. Check file permissions\n');
});