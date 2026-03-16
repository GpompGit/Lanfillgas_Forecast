/**
 * Test Enhanced FOD Calculator v2.3
 * Mar del Plata Landfill, Argentina - Complete Analysis with Engine Availability & Blower Calculations
 * 
 
 */

const enhancedCalc = require('./fod-calculator-enhanced-v2.3.js');
const pdfGenerator = require('./pdf-report-generator-v2.3.js');

console.log('═'.repeat(80));
console.log('LANDFILL GAS CALCULATOR v2.3 - ENGINE AVAILABILITY & BLOWER CALCULATIONS');
console.log('═'.repeat(80));

// ============================================================================
// MAR DEL PLATA LANDFILL INPUT DATA
// ============================================================================

console.log('\nSetting up test scenario...');

// Waste composition (percentages must sum to 100)
// Based on actual Mar del Plata landfill characterization
const wasteComposition = {
    food_organic: 40.0,
    paper_cardboard: 10,
    wood: 15,
    textiles: 5,
    inert: 30
};
// Total: 100.0%

// Annual waste deposits (2013-2026)
const wasteDeposits = [
    { year: 2018, amount: 403200, composition: wasteComposition },
    { year: 2019, amount: 411264, composition: wasteComposition },
    { year: 2020, amount: 419489, composition: wasteComposition },
    { year: 2021, amount: 427879, composition: wasteComposition },
    { year: 2022, amount: 436437, composition: wasteComposition },
    { year: 2023, amount: 445165, composition: wasteComposition },
    { year: 2024, amount: 454069, composition: wasteComposition },
    { year: 2025, amount: 504000, composition: wasteComposition },
    { year: 2026, amount: 514080, composition: wasteComposition },
    { year: 2027, amount: 524362, composition: wasteComposition },
    { year: 2028, amount: 534489, composition: wasteComposition },
    { year: 2029, amount: 546455, composition: wasteComposition },
    { year: 2030, amount: 556457, composition: wasteComposition },
    { year: 2031, amount: 567586, composition: wasteComposition },
    { year: 2032, amount: 578940, composition: wasteComposition },
    { year: 2033, amount: 590519, composition: wasteComposition },
    { year: 2034, amount: 602329, composition: wasteComposition },
    { year: 2035, amount: 614376, composition: wasteComposition },
    { year: 2036, amount: 626663, composition: wasteComposition },
    { year: 2037, amount: 639196, composition: wasteComposition },
    { year: 2038, amount: 651980, composition: wasteComposition }
];

// Complete input data with NEW parameters
const inputData = {
    location: {
        name: 'Polo Ambiental Mar del Plata',
        country: 'Argentina',
        latitude: -38.00,
        longitude: -57.54,
        meanAnnualTemperature: 14.8,  // °C
        annualPrecipitation: 865   // mm/year
    },
    
    // NEW: Direct IPCC management classification selection
    // Options: 'managed_anaerobic', 'managed_semi_aerobic', 'unmanaged_deep', 'unmanaged_shallow'
    managementClassification: 'managed_anaerobic',  // MCF = 1.0
    
    // CH4 Global Warming Potential (100-year)
    // IPCC AR4: 25, IPCC AR5: 28, IPCC AR6: 27.9
    ch4GWP: 27.9,  // Using AR5 value 
    
    wasteData: wasteDeposits,
    projectionYears: 20,
    
    collectionSystem: {
        degreeCollectionPc: 50,           // 50% collection efficiency
        startCollectionYear: 2027,        // Start gas collection
        engineEfficiency: 0.35,           // 35% electrical efficiency
        ch4Fraction: 0.5,                 // 50% CH4 in LFG
        flareAvailability: 0.95,          // 95% flare uptime
        flareCombustionEfficiency: 0.90   // 99% CH4 destruction
    },
    
    // Crediting period filter (only these years shown in PDF/CSV)
    creditingPeriod: {
        start: 2027,
        end: 2046
    },

    // NEW: Energy system parameters
    energySystem: {
        energyGeneration: false,                    // Enable energy generation
        engineAvailability: 0.75,                  // 75% engine availability
        startYearElectricityProduction: 2033,      // Start electricity in 2028
        gridMixGreyEmissions: 800                  // g CO2eq/kWh
        // blowerDeltaPressure calculated automatically: 300 mbar if energyGeneration=true, 120 if false
    }
};

// ============================================================================
// DISPLAY INPUT PARAMETERS
// ============================================================================

console.log('\nInput Parameters:');
console.log(`  Landfill: ${inputData.location.name}, ${inputData.location.country}`);
console.log(`  Coordinates: ${inputData.location.latitude}°, ${inputData.location.longitude}°`);
console.log(`  Mean Annual Temperature: ${inputData.location.meanAnnualTemperature}°C`);
console.log(`  Precipitation: ${inputData.location.annualPrecipitation} mm/year`);
console.log(`  Waste Period: ${wasteDeposits[0].year} - ${wasteDeposits[wasteDeposits.length-1].year}`);
console.log(`  Total Waste: ${wasteDeposits.reduce((sum, w) => sum + w.amount, 0).toLocaleString('en-US')} tonnes`);
console.log(`  Collection Efficiency: ${inputData.collectionSystem.degreeCollectionPc}%`);
console.log(`  Flare Combustion Efficiency: ${(inputData.collectionSystem.flareCombustionEfficiency * 100).toFixed(1)}%`);
console.log(`  Flare Availability: ${(inputData.collectionSystem.flareAvailability * 100).toFixed(1)}%`);

// NEW: Display new parameters
console.log(`\n  NEW PARAMETERS:`);
console.log(`  Energy Generation: ${inputData.energySystem.energyGeneration ? 'YES' : 'NO'}`);
console.log(`  Engine Availability: ${(inputData.energySystem.engineAvailability * 100).toFixed(1)}%`);
console.log(`  Start Year Electricity Production: ${inputData.energySystem.startYearElectricityProduction}`);
console.log(`  Blower Delta Pressure: ${inputData.energySystem.energyGeneration ? '300' : '120'} mbar (auto-calculated)`);
console.log(`  Grid Mix Grey Emissions: ${inputData.energySystem.gridMixGreyEmissions} g CO2eq/kWh`);
console.log(`  Crediting Period: ${inputData.creditingPeriod.start} - ${inputData.creditingPeriod.end}`);

// ============================================================================
// RUN CALCULATION
// ============================================================================

console.log('\nRunning FOD calculation...');
const results = enhancedCalc.calculateLandfillGas(inputData);

console.log(`Climate Zone: ${results.metadata.climateZone}`);
console.log(`Management Classification: ${results.metadata.MCFName}`);
console.log(`MCF: ${results.metadata.MCF}`);
console.log(`CH4 GWP (100-year): ${results.metadata.ch4GWP}`);
console.log(`Blower Delta Pressure: ${results.metadata.blowerDeltaPressure_mbar} mbar`);

// ============================================================================
// DISPLAY SUMMARY RESULTS
// ============================================================================

console.log('\n' + '─'.repeat(80));
console.log('SUMMARY RESULTS');
console.log('─'.repeat(80));

console.log('\nTotal Methane Generation:');
console.log(`  Total CH4 Generated: ${results.totals.total_ch4_tonnes.toFixed(0).toLocaleString('en-US')} tonnes`);
console.log(`  Total Collectable CH4: ${results.totals.total_collectable_ch4_tonnes.toFixed(0).toLocaleString('en-US')} tonnes`);
console.log(`  Collection Efficiency: ${results.metadata.collectionEfficiency_pc.toFixed(1)}%`);

console.log('\nEnergy Potential (with Engine Availability):');
console.log(`  Total Electricity: ${results.totals.total_electricity_MWh.toFixed(0).toLocaleString('en-US')} MWh`);
console.log(`  Engine Efficiency: ${results.metadata.engineEfficiency_pc.toFixed(1)}%`);
console.log(`  Engine Availability: ${results.metadata.engineAvailability_pc.toFixed(1)}% (NEW)`);
console.log(`  Start Year Production: ${results.metadata.startYearElectricityProduction} (NEW)`);

console.log('\nBlower Parasitic Load (NEW):');
console.log(`  Total Blower Energy: ${(results.totals.total_blower_energy_kWh / 1000).toFixed(0).toLocaleString('en-US')} MWh`);
console.log(`  Blower Grid Emissions: ${results.totals.total_blower_emissions_tCO2eq.toFixed(0).toLocaleString('en-US')} tonnes CO2eq`);
console.log(`  Grid Mix Factor: ${results.metadata.gridMixGreyEmissions_gCO2kWh} g CO2eq/kWh`);

const peakLFG = Math.max(...results.annual_results.map(r => r.lfg_generated_nm3h));
const peakYear = results.annual_results.find(r => r.lfg_generated_nm3h === peakLFG).year;

console.log('\nPeak Gas Generation:');
console.log(`  Peak Year: ${peakYear}`);
console.log(`  Peak LFG Flow: ${peakLFG.toFixed(2)} Nm³/h`);

// ============================================================================
// OPTIMIZE FLARE CONFIGURATION
// ============================================================================

console.log('\nOptimizing flare configuration...');
const flareConfig = pdfGenerator.optimizeFlareConfiguration(
    results.annual_results,
    inputData.collectionSystem.flareAvailability
);

console.log('\nRecommended Flare Configuration:');
flareConfig.flares.forEach((flare, idx) => {
    console.log(`  Flare ${idx + 1}:`);
    console.log(`    Capacity: ${flare.capacity.toFixed(0)} Nm³/h`);
    console.log(`    Operating Range: ${flare.minFlow.toFixed(0)} - ${flare.capacity.toFixed(0)} Nm³/h`);
    console.log(`    Active Period: ${flare.activeYears[0]} - ${flare.activeYears[flare.activeYears.length-1]}`);
});

console.log(`\n  Total Flare Capacity: ${flareConfig.totalCapacity.toFixed(0)} Nm³/h`);
console.log(`  Average Gas Captured: ${(flareConfig.averageCoverage * 100).toFixed(1)}%`);

// Update results with flared gas
results.annual_results = flareConfig.annualFlared;

// ============================================================================
// CALCULATE CARBON CREDITS
// ============================================================================

console.log('\nCalculating carbon credits...');

const flareCombustionEfficiency = inputData.collectionSystem.flareCombustionEfficiency || 0.99;
const carbonCredits = pdfGenerator.calculateCarbonCredits(
    results.annual_results,
    flareCombustionEfficiency,
    results.totals.total_blower_emissions_tCO2eq,
    { energyGeneration: inputData.energySystem.energyGeneration }
);

console.log('\nCarbon Credits Summary:');
console.log(`  Total Raw Credits: ${carbonCredits.totalRawCredits.toFixed(0).toLocaleString('en-US')} tonnes CO2eq`);
if (carbonCredits.indaApplied) {
    console.log(`  PACM INDA Adjustment: -${carbonCredits.totalINDAadjustment.toFixed(0).toLocaleString('en-US')} tonnes CO2eq (flare-only, 2% compounding from 2031)`);
}
console.log(`  Total Gross Credits: ${carbonCredits.totalGrossCredits.toFixed(0).toLocaleString('en-US')} tonnes CO2eq`);
console.log(`  Blower Emissions (Deducted): ${results.totals.total_blower_emissions_tCO2eq.toFixed(0).toLocaleString('en-US')} tonnes CO2eq`);
console.log(`  Total Net Credits: ${carbonCredits.totalNetCredits.toFixed(0).toLocaleString('en-US')} tonnes CO2eq`);
console.log(`  Average Annual Credits: ${carbonCredits.avgAnnualCredits.toFixed(0).toLocaleString('en-US')} tonnes CO2eq/year`);

// ============================================================================
// APPLY CREDITING PERIOD FILTER
// ============================================================================

const cpStart = inputData.creditingPeriod.start;
const cpEnd = inputData.creditingPeriod.end;
console.log(`\nFiltering results to crediting period: ${cpStart} - ${cpEnd}`);

// Filter annual results to crediting period
results.annual_results = results.annual_results.filter(r => r.year >= cpStart && r.year <= cpEnd);

// Filter carbon credits to crediting period
carbonCredits.annualCredits = carbonCredits.annualCredits.filter(c => c.year >= cpStart && c.year <= cpEnd);
carbonCredits.totalRawCredits = carbonCredits.annualCredits.reduce((sum, c) => sum + c.raw_carbon_credits_tco2eq, 0);
carbonCredits.totalINDAadjustment = carbonCredits.annualCredits.reduce((sum, c) => sum + c.inda_adjustment_tco2eq, 0);
carbonCredits.totalGrossCredits = carbonCredits.annualCredits.reduce((sum, c) => sum + c.gross_carbon_credits_tco2eq, 0);
carbonCredits.totalNetCredits = carbonCredits.annualCredits.reduce((sum, c) => sum + c.net_carbon_credits_tco2eq, 0);
carbonCredits.avgAnnualCredits = carbonCredits.annualCredits.length > 0
    ? carbonCredits.totalNetCredits / carbonCredits.annualCredits.length : 0;

console.log(`  Filtered to ${results.annual_results.length} years`);
console.log(`  Crediting Period Net Credits: ${carbonCredits.totalNetCredits.toFixed(0)} tonnes CO2eq`);

// ============================================================================
// EXPORT ANNUAL RESULTS TO CSV
// ============================================================================

console.log('\n\nExporting annual results to CSV...');

const fs = require('fs');

// Prepare CSV data with carbon credits (already filtered to crediting period)
const csvData = results.annual_results.map(row => {
    const creditData = carbonCredits.annualCredits.find(c => c.year === row.year);
    const entry = {
        Year: row.year,
        'Waste (tonnes)': row.waste_deposited_tonnes,
        'LFG (Nm3/h)': row.lfg_generated_nm3h.toFixed(0),
        'Collectable (Nm3/h)': row.collectable_lfg_nm3h.toFixed(0),
        'Flared (Nm3/h)': (row.flared_lfg_nm3h || 0).toFixed(0),
        'Max Potential Power [kW]': row.power_potential_kW.toFixed(0),
        'Blower (kW)': row.blower_power_kW.toFixed(1),
        'Energy (MWh)': (row.electricity_potential_kWh / 1000).toFixed(0),
        'Raw Credits (tCO2eq)': (creditData?.raw_carbon_credits_tco2eq || 0).toFixed(0)
    };
    if (carbonCredits.indaApplied) {
        entry['INDA Factor'] = creditData?.inda_factor > 0 ? `${(creditData.inda_factor * 100).toFixed(0)}%` : '0%';
        entry['INDA Adjustment (tCO2eq)'] = (creditData?.inda_adjustment_tco2eq || 0).toFixed(0);
    }
    entry['Net Credits (tCO2eq)'] = (creditData?.net_carbon_credits_tco2eq || 0).toFixed(0);
    return entry;
});

// Create CSV content
const csvHeaders = Object.keys(csvData[0]).join(',');
const csvRows = csvData.map(row => Object.values(row).join(',')).join('\n');
const csvContent = csvHeaders + '\n' + csvRows;

// Write CSV file
const csvPath = './landfill-gas-annual-results-v2.3.csv';
fs.writeFileSync(csvPath, csvContent, 'utf8');

console.log(`\n✓ CSV exported successfully: ${csvPath}`);
console.log(`  Contains ${csvData.length} rows of annual data`);

// ============================================================================
// DISPLAY SAMPLE ANNUAL DATA
// ============================================================================

console.log('\n' + '─'.repeat(80));
console.log(`ANNUAL DATA - CREDITING PERIOD (${cpStart}-${cpEnd})`);
console.log('─'.repeat(80));

console.log('\n  Year | Collect. | Flared | Unflared | Power | Blower | Credits');
console.log('       | (Nm³/h)  | (Nm³/h)| (Nm³/h)  | (kW)  | (kW)   | (tCO₂eq)');
console.log('  ' + '─'.repeat(70));

results.annual_results
    .forEach(r => {
        const credit = carbonCredits.annualCredits.find(c => c.year === r.year);
        console.log(
            `  ${r.year} | ` +
            `${r.collectable_lfg_nm3h.toFixed(0).padStart(8)} | ` +
            `${(r.flared_lfg_nm3h || 0).toFixed(0).padStart(6)} | ` +
            `${(r.unflared_lfg_nm3h || 0).toFixed(0).padStart(8)} | ` +
            `${r.power_potential_kW.toFixed(0).padStart(5)} | ` +
            `${r.blower_power_kW.toFixed(1).padStart(6)} | ` +  // NEW: Show blower power
            `${(credit?.net_carbon_credits_tco2eq || 0).toFixed(0).padStart(7)}`
        );
    });

// ============================================================================
// PREPARE GRAPH DATA
// ============================================================================

console.log('\n\nPreparing graph data...');

const graphDataGasWaste = {
    ...enhancedCalc.extractGraphDataGasWaste(results),
    flared_lfg_nm3h: results.annual_results.map(r => r.flared_lfg_nm3h || 0)
};

const graphDataPowerEnergy = enhancedCalc.extractGraphDataPowerEnergy(results);

const graphData = {
    gasWaste: graphDataGasWaste,
    powerEnergy: graphDataPowerEnergy
};

// Add flare config and carbon credits to results
results.flareConfig = flareConfig;
results.carbonCredits = carbonCredits;

// ============================================================================
// GET K VALUES AND L0 VALUES FOR PDF
// ============================================================================

const kValues = results.k_values;
const l0Values = {};

// Calculate L0 values for each waste type
for (const [wasteType, doc] of Object.entries(enhancedCalc.DOC_VALUES)) {
    // L0 = DOC × DOCf × F × 16/12
    const DOCf = 0.5;
    const F = 0.5;
    const molecularRatio = 16/12;
    l0Values[wasteType] = doc * DOCf * F * molecularRatio;
}

// ============================================================================
// GENERATE PDF REPORT
// ============================================================================

console.log('Generating PDF report...\n');

const projectInfo = {
    landfillName: inputData.location.name + ' Landfill',
    location: inputData.location.country,
    coordinates: {
        latitude: inputData.location.latitude,
        longitude: inputData.location.longitude
    },
    meanAnnualTemperature: inputData.location.meanAnnualTemperature,
    annualPrecipitation: inputData.location.annualPrecipitation,
    author: 'TrustVal GmbH',
    wasteComposition: wasteComposition,
    kValues: kValues,
    l0Values: l0Values,
    // Management classification
    managementClassification: results.metadata.managementClassification,
    managementClassificationName: results.metadata.MCFName,
    MCF: results.metadata.MCF,
    // Flare parameters
    flareAvailability: inputData.collectionSystem.flareAvailability,
    flareCombustionEfficiency: flareCombustionEfficiency,
    // Crediting period
    creditingPeriod: inputData.creditingPeriod,
    // NEW: Energy system parameters
    energyGenerationEnabled: inputData.energySystem.energyGeneration,
    engineAvailability: inputData.energySystem.engineAvailability,
    startYearElectricityProduction: inputData.energySystem.startYearElectricityProduction,
    blowerDeltaPressure: results.metadata.blowerDeltaPressure_mbar,
    gridMixGreyEmissions: inputData.energySystem.gridMixGreyEmissions
};

const outputPath = './landfill-gas-report-v2.3.pdf';
const logoPath = './trustval-logo.png';  // Optional

pdfGenerator.generatePDFReport(results, graphData, outputPath, projectInfo, logoPath)
    .then(path => {
        console.log('\n' + '═'.repeat(80));
        console.log('SUCCESS! PDF Report Generated');
        console.log('═'.repeat(80));
        console.log(`\nReport saved to: ${path}`);
        console.log('\nKey Features in Report:');
        console.log('  ✓ Engine availability parameter (75%)');
        console.log('  ✓ Start year for electricity production (2028)');
        console.log('  ✓ Energy generation toggle (enabled)');
        console.log('  ✓ Blower delta pressure (300 mbar)');
        console.log('  ✓ Blower installed power calculations');
        console.log('  ✓ Grid emissions from blower parasitic load');
        console.log('  ✓ Net carbon credits (after blower deduction)');
        console.log('  ✓ Waste composition table');
        console.log('  ✓ Flare configuration optimization');
        console.log('  ✓ Carbon credit calculations');
        console.log('  ✓ Professional charts and tables');
        console.log('\n' + '═'.repeat(80));
    })
    .catch(error => {
        console.error('Error generating PDF:', error);
    });
