/**
 * Test Enhanced Calculator with Flare Optimization
 * Version 2.1
 * 
 * Features demonstrated:
 * - Flare optimization (1:5 turndown ratio)
 * - Carbon credits from flaring
 * - Company branding
 * - Landfill details
 * - Professional disclaimer
 */

const enhancedCalc = require('./fod-calculator-enhanced.js');
const pdfGenerator = require('./pdf-report-generator-v2.js');

console.log('\n' + '═'.repeat(80));
console.log('LANDFILL GAS CALCULATOR WITH FLARE OPTIMIZATION - v2.1');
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
        gasCollection: true
    },
    
    collectionSystem: {
        degreeCollectionPc: 50,
        startCollectionYear: 2026,
        engineEfficiency: 0.35,
        ch4Fraction: 0.5
    },
    
    latitude: 42,      // coordinates
    precipitation: 500,
    projectionYears: 20
};

console.log('Input Parameters:');
console.log(`  Waste Period: ${wasteInputData[0].year} - ${wasteInputData[wasteInputData.length - 1].year}`);
console.log(`  Total Waste: ${wasteInputData.reduce((sum, w) => sum + w.amount, 0).toLocaleString()} tonnes`);
console.log(`  Collection Efficiency: ${inputData.collectionSystem.degreeCollectionPc}%`);
console.log(`  Collection Start: ${inputData.collectionSystem.startCollectionYear}`);
console.log(`  Projection End: ${wasteInputData[wasteInputData.length - 1].year + inputData.projectionYears}\n`);

// ============================================================================
// RUN ENHANCED CALCULATION
// ============================================================================

console.log('Running enhanced FOD calculation...\n');

const results = enhancedCalc.calculateLandfillGasEnhanced(inputData);

// ============================================================================
// OPTIMIZE FLARE CONFIGURATION
// ============================================================================

console.log('Optimizing flare configuration...\n');

const flareConfig = pdfGenerator.optimizeFlareConfiguration(results.annual_results, 0.95);

// Update results with flared gas data
results.annual_results = flareConfig.annualFlared;
results.flareConfig = flareConfig;

// ============================================================================
// CALCULATE CARBON CREDITS
// ============================================================================

console.log('Calculating carbon credits from flared gas...\n');

const carbonCredits = pdfGenerator.calculateCarbonCredits(results.annual_results);
results.carbonCredits = carbonCredits;

// ============================================================================
// DISPLAY RESULTS
// ============================================================================

console.log('═'.repeat(80));
console.log('CALCULATION RESULTS');
console.log('═'.repeat(80));

console.log('\n[GAS GENERATION & COLLECTION]');
console.log(`  Peak Generated: ${results.summary.peak_lfg_nm3h.toFixed(2)} Nm³/h (Year ${results.summary.peak_year})`);
console.log(`  Peak Collectable: ${results.summary.peak_collectable_lfg_nm3h.toFixed(2)} Nm³/h (Year ${results.summary.peak_collectable_year})`);
console.log(`  Total Collectable: ${results.summary.total_collectable_gas_million_nm3.toFixed(3)} million Nm³`);

console.log('\n[FLARE SYSTEM OPTIMIZATION]');
console.log(`  Number of Flares: ${flareConfig.flares.length}`);
console.log(`  Total Flare Capacity: ${flareConfig.totalCapacity.toLocaleString()} Nm³/h`);
console.log(`  Average Flare Coverage: ${flareConfig.averageCoverage.toFixed(1)}% of collectable gas`);
console.log(`  Peak Gas Flow: ${flareConfig.peakFlow.toFixed(2)} Nm³/h`);

console.log('\n  Flare Configuration:');
flareConfig.flares.forEach((flare, idx) => {
    console.log(`  ${idx + 1}. ${flare.name}:`);
    console.log(`     Capacity Range: ${flare.capacity_min_nm3h.toLocaleString()} - ${flare.capacity_max_nm3h.toLocaleString()} Nm³/h`);
    console.log(`     Turndown Ratio: 1:${flare.turndown_ratio}`);
    console.log(`     Installation Year: ${flare.installation_year}`);
});

console.log('\n[CARBON CREDITS FROM FLARING]');
console.log(`  Total Carbon Credits: ${carbonCredits.totalCredits.toLocaleString(undefined, {maximumFractionDigits: 0})} tCO₂eq`);
console.log(`  Average Annual Credits: ${carbonCredits.averageAnnual.toLocaleString(undefined, {maximumFractionDigits: 0})} tCO₂eq/year`);

console.log('\n[ENERGY GENERATION]');
console.log(`  Peak Power: ${results.summary.peak_power_kw.toFixed(2)} kW`);
console.log(`  Total Energy: ${results.summary.total_energy_gwh.toFixed(3)} GWh`);

// Display sample data
console.log('\n[SAMPLE ANNUAL DATA - Years 2025-2035]');
console.log('  Year | Collect. | Flared | Unflared | Power | Credits');
console.log('       | (Nm³/h)  | (Nm³/h)| (Nm³/h)  | (kW)  | (tCO₂eq)');
console.log('  ' + '-'.repeat(68));

results.annual_results
    .filter(r => r.year >= 2025 && r.year <= 2035)
    .forEach(r => {
        const credit = carbonCredits.annualCredits.find(c => c.year === r.year);
        console.log(
            `  ${r.year} | ` +
            `${r.collectable_lfg_nm3h.toFixed(0).padStart(8)} | ` +
            `${(r.flared_lfg_nm3h || 0).toFixed(0).padStart(6)} | ` +
            `${(r.unflared_lfg_nm3h || 0).toFixed(0).padStart(8)} | ` +
            `${r.power_potential_kw.toFixed(0).padStart(5)} | ` +
            `${(credit?.net_carbon_credits_tco2eq || 0).toFixed(0).padStart(7)}`
        );
    });

// ============================================================================
// PREPARE GRAPH DATA
// ============================================================================

console.log('\n\nPreparing graph data with flared gas...');

// Extract enhanced graph data including flared gas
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
// GENERATE PDF REPORT
// ============================================================================

console.log('Generating PDF report with flare optimization...\n');

const projectInfo = {
    landfillName: 'Gori Landfill',
    location: 'Gori Municipality, Shida Kartli region, Georgia',
    coordinates: {
        latitude: 41.99,    // Your latitude
        longitude: 44.14     // Your longitude
    },
    annualPrecipitation: 500,  // mm/year
    author: 'TrustVal GmbH'
};

const outputPath = './landfill-gas-report-v2.pdf';
const logoPath = './trustval-logo.png';  // Optional: provide path to logo file

pdfGenerator.generatePDFReport(results, graphData, outputPath, projectInfo, logoPath)
    .then(path => {
        console.log('\n' + '═'.repeat(80));
        console.log('SUCCESS!');
        console.log('═'.repeat(80));
        console.log(`\nPDF report generated successfully: ${path}`);
        console.log('\nThe report includes:');
        console.log('  ✓ Landfill details (name, coordinates, precipitation)');
        console.log('  ✓ Company branding (TrustVal logo and name)');
        console.log('  ✓ Flare optimization (1:5 turndown ratio)');
        console.log('  ✓ Flare configuration recommendation (1-3 flares)');
        console.log('  ✓ Chart 1: Gas Generation, Collection & Flaring vs Waste');
        console.log('  ✓ Chart 2: Power Potential vs Cumulative Energy');
        console.log('  ✓ Complete data table with flared gas column');
        console.log('  ✓ Carbon credits from flaring');
        console.log('  ✓ Professional disclaimer');
        console.log('\nOpen the PDF to view the complete analysis!\n');
        console.log('═'.repeat(80) + '\n');
        
        // Summary
        console.log('FLARE SYSTEM SUMMARY:');
        console.log(`  Recommended Flares: ${flareConfig.flares.length}`);
        console.log(`  Total Capacity: ${flareConfig.totalCapacity.toLocaleString()} Nm³/h`);
        console.log(`  Flare Coverage: ${flareConfig.averageCoverage.toFixed(1)}%`);
        console.log(`  Carbon Credits: ${carbonCredits.totalCredits.toLocaleString(undefined, {maximumFractionDigits: 0})} tCO₂eq`);
        console.log();
    })
    .catch(error => {
        console.error('\n❌ ERROR generating PDF:', error.message);
        console.error('\nPossible issues:');
        console.error('  1. Dependencies not installed - Run: npm install');
        console.error('  2. Logo file not found - Logo is optional, PDF will generate without it');
        console.error('  3. Insufficient disk space\n');
    });
