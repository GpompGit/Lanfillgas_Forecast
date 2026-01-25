/**
 * Test Enhanced Landfill Gas Calculator with PDF Report Generation
 * 
 * This demonstrates:
 * - Collection efficiency (DegreeCollectionPc)
 * - Power and energy calculations
 * - Cumulative values
 * - PDF report with dual-axis charts
 */

const enhancedCalc = require('./fod-calculator-enhanced.js');
const pdfGenerator = require('./pdf-report-generator.js');

console.log('\n' + '═'.repeat(80));
console.log('ENHANCED LANDFILL GAS CALCULATOR - DEMONSTRATION');
console.log('═'.repeat(80) + '\n');

// ============================================================================
// TEST SCENARIO: REALISTIC LANDFILL PROJECT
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
    { year: 2026, amount: 0 },   // Last year of waste input
];

// Standard waste composition (same for all years)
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
        depth: 12,                  // 12 meters
        coverType: 'final',         // Final cover
        gasCollection: true         // Gas collection system installed
    },
    
    collectionSystem: {
        degreeCollectionPc: 75,           // 75% collection efficiency
        startCollectionYear: 2026,        // Start collecting in 2026
        engineEfficiency: 0.38,           // 38% electrical efficiency
        ch4Fraction: 0.5                  // 50% CH4 in LFG
    },
    
    latitude: 42,                   // Temperate zone
    precipitation: 550,            // Dry climate (<1000mm)
    projectionYears: 20             // Project 20 years after last waste input
};

console.log('Input Parameters:');
console.log(`  Waste Period: ${wasteInputData[0].year} - ${wasteInputData[wasteInputData.length - 1].year}`);
console.log(`  Total Waste: ${wasteInputData.reduce((sum, w) => sum + w.amount, 0).toLocaleString()} tonnes`);
console.log(`  Collection Efficiency: ${inputData.collectionSystem.degreeCollectionPc}%`);
console.log(`  Collection Start: ${inputData.collectionSystem.startCollectionYear}`);
console.log(`  Engine Efficiency: ${inputData.collectionSystem.engineEfficiency * 100}%`);
console.log(`  Projection End: ${wasteInputData[wasteInputData.length - 1].year + inputData.projectionYears}`);
console.log();

// ============================================================================
// RUN ENHANCED CALCULATION
// ============================================================================

console.log('Running enhanced FOD calculation...\n');

const results = enhancedCalc.calculateLandfillGasEnhanced(inputData);

// ============================================================================
// DISPLAY RESULTS
// ============================================================================

console.log('═'.repeat(80));
console.log('CALCULATION RESULTS');
console.log('═'.repeat(80));

console.log('\n[METADATA]');
console.log(`  Climate Zone: ${results.metadata.climateZone}`);
console.log(`  MCF: ${results.metadata.MCF}`);
console.log(`  Collection Efficiency: ${results.metadata.collection_efficiency_pc}%`);
console.log(`  Engine Efficiency: ${results.metadata.engine_efficiency_pc.toFixed(1)}%`);

console.log('\n[GENERATED GAS - Total Production]');
console.log(`  Peak Generation: ${results.summary.peak_lfg_nm3h.toFixed(2)} Nm³/h`);
console.log(`  Peak Year: ${results.summary.peak_year}`);
console.log(`  Total CH₄: ${results.summary.total_ch4_tonnes.toFixed(2)} tonnes`);
console.log(`  Total CO₂eq: ${results.summary.total_co2eq_tonnes.toLocaleString()} tonnes`);

console.log('\n[COLLECTABLE GAS - After Collection Efficiency]');
console.log(`  Peak Collectable: ${results.summary.peak_collectable_lfg_nm3h.toFixed(2)} Nm³/h`);
console.log(`  Peak Year: ${results.summary.peak_collectable_year}`);
console.log(`  Total Collectable: ${results.summary.total_collectable_gas_million_nm3.toFixed(3)} million Nm³`);
console.log(`  Final Cumulative: ${results.summary.final_cumulative_gas_million_nm3.toFixed(3)} million Nm³`);

console.log('\n[ENERGY GENERATION POTENTIAL]');
console.log(`  Peak Power: ${results.summary.peak_power_kw.toFixed(2)} kW`);
console.log(`  Peak Power Year: ${results.summary.peak_power_year}`);
console.log(`  Average Power: ${results.summary.average_power_kw.toFixed(2)} kW`);
console.log(`  Total Energy: ${results.summary.total_energy_gwh.toFixed(3)} GWh`);
console.log(`  Total Energy: ${results.summary.total_energy_mwh.toFixed(2)} MWh`);
console.log(`  Final Cumulative: ${results.summary.final_cumulative_energy_gwh.toFixed(3)} GWh`);

// Display sample annual data
console.log('\n[SAMPLE ANNUAL DATA - Years 2025-2035]');
console.log('  Year | Waste(Mto) | Gen.LFG | Collect. | Cum.Gas | Power | Energy | Cum.Energy');
console.log('       |            | (Nm³/h) | (Nm³/h)  | (M·Nm³) | (kW)  | (GWh)  | (GWh)');
console.log('  ' + '-'.repeat(85));

results.annual_results
    .filter(r => r.year >= 2025 && r.year <= 2035)
    .forEach(r => {
        console.log(
            `  ${r.year} | ` +
            `${r.waste_input_mtonnes.toFixed(6).padStart(10)} | ` +
            `${r.lfg_nm3_per_hour.toFixed(1).padStart(7)} | ` +
            `${r.collectable_lfg_nm3h.toFixed(1).padStart(8)} | ` +
            `${r.cumulative_gas_million_nm3.toFixed(3).padStart(7)} | ` +
            `${r.power_potential_kw.toFixed(1).padStart(5)} | ` +
            `${r.energy_potential_gwh.toFixed(4).padStart(6)} | ` +
            `${r.cumulative_energy_gwh.toFixed(3).padStart(10)}`
        );
    });

// ============================================================================
// PREPARE GRAPH DATA
// ============================================================================

console.log('\n\nPreparing graph data...');

const graphDataGasWaste = enhancedCalc.extractGraphDataGasWaste(results);
const graphDataPowerEnergy = enhancedCalc.extractGraphDataPowerEnergy(results);

const graphData = {
    gasWaste: graphDataGasWaste,
    powerEnergy: graphDataPowerEnergy
};

// ============================================================================
// GENERATE PDF REPORT
// ============================================================================

console.log('Generating PDF report...\n');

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

const outputPath = './landfill-gas-report.pdf';

pdfGenerator.generatePDFReport(results, graphData, outputPath, projectInfo)
    .then(path => {
        console.log('\n' + '═'.repeat(80));
        console.log('SUCCESS!');
        console.log('═'.repeat(80));
        console.log(`\nPDF report generated successfully: ${path}`);
        console.log('\nThe report includes:');
        console.log('  ✓ Project summary and metadata');
        console.log('  ✓ Complete statistics (generated & collectable gas)');
        console.log('  ✓ Chart 1: Gas Generation vs Waste Input (dual axis)');
        console.log('  ✓ Chart 2: Power Potential vs Cumulative Energy (dual axis)');
        console.log('  ✓ Complete annual data table');
        console.log('\nOpen the PDF to view the complete analysis!\n');
        console.log('═'.repeat(80) + '\n');
    })
    .catch(error => {
        console.error('\n❌ ERROR generating PDF:', error.message);
        console.error('\nThis might be because required npm packages are not installed.');
        console.error('To install dependencies, run:');
        console.error('  npm install pdfkit chartjs-node-canvas\n');
    });
