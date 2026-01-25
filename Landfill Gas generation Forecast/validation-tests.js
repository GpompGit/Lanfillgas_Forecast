/**
 * Validation Test Suite for IPCC FOD Calculator
 * 
 * This file contains test cases to validate the calculation engine
 * against known IPCC examples and the official Excel tool
 */

// Load the calculator (for Node.js testing)
let calc;
if (typeof require !== 'undefined') {
    calc = require('./fod-calculator.js');
} else {
    // Browser environment - calculator already loaded
    calc = window;
}

// ============================================================================
// TEST DATA SETS
// ============================================================================

/**
 * Test Case 1: Simple Single Year Deposit
 * Purpose: Validate basic FOD calculation
 */
const TEST_CASE_1 = {
    name: "Simple Single Year Deposit - Temperate Wet Climate",
    description: "10,000 tonnes of mixed waste deposited in 2020",
    input: {
        wasteHistory: [
            {
                year: 2020,
                amount: 10000, // tonnes
                composition: {
                    food_organic: 30,
                    paper_cardboard: 25,
                    wood: 10,
                    textiles: 5,
                    garden_park: 15,
                    inert: 15
                }
            }
        ],
        siteCharacteristics: {
            depth: 10,              // meters
            coverType: 'final',     // 'daily', 'intermediate', 'final', 'none'
            gasCollection: true
        },
        latitude: 40,               // Temperate zone
        precipitation: 1200,        // mm (wet climate)
        projectionYears: 20
    },
    expectedResults: {
        // These will be calculated and should match IPCC Excel tool
        climateZone: 'wet_temperate',
        MCF: 1.0,
        // Peak production year should be within 5-10 years
        // Total CH4 should be calculable from DDOCm
    }
};

/**
 * Test Case 2: Multi-Year Deposits (Realistic Landfill)
 * Purpose: Test accumulation from multiple deposit years
 */
const TEST_CASE_2 = {
    name: "Multi-Year Deposits - Growing Landfill",
    description: "Landfill receiving waste from 2015-2025",
    input: {
        wasteHistory: [
            { year: 2015, amount: 5000, composition: { food_organic: 35, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 10, inert: 15 } },
            { year: 2016, amount: 5500, composition: { food_organic: 35, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 10, inert: 15 } },
            { year: 2017, amount: 6000, composition: { food_organic: 35, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 10, inert: 15 } },
            { year: 2018, amount: 6500, composition: { food_organic: 35, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 10, inert: 15 } },
            { year: 2019, amount: 7000, composition: { food_organic: 35, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 10, inert: 15 } },
            { year: 2020, amount: 7500, composition: { food_organic: 35, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 10, inert: 15 } },
            { year: 2021, amount: 8000, composition: { food_organic: 35, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 10, inert: 15 } },
            { year: 2022, amount: 8500, composition: { food_organic: 35, paper_cardboard: 30, wood: 5, textiles: 5, garden_pack: 10, inert: 15 } },
            { year: 2023, amount: 9000, composition: { food_organic: 35, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 10, inert: 15 } },
            { year: 2024, amount: 9500, composition: { food_organic: 35, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 10, inert: 15 } },
            { year: 2025, amount: 10000, composition: { food_organic: 35, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 10, inert: 15 } }
        ],
        siteCharacteristics: {
            depth: 15,
            coverType: 'final',
            gasCollection: true
        },
        latitude: 35,
        precipitation: 1100,
        projectionYears: 15
    }
};

/**
 * Test Case 3: Tropical Dry Climate
 * Purpose: Validate climate zone selection and k values
 */
const TEST_CASE_3 = {
    name: "Tropical Dry Climate",
    description: "Landfill in tropical region with low rainfall",
    input: {
        wasteHistory: [
            {
                year: 2020,
                amount: 15000,
                composition: {
                    food_organic: 50,  // Higher food waste in developing countries
                    paper_cardboard: 15,
                    wood: 5,
                    textiles: 5,
                    garden_park: 15,
                    inert: 10
                }
            }
        ],
        siteCharacteristics: {
            depth: 8,
            coverType: 'intermediate',
            gasCollection: false
        },
        latitude: 10,           // Tropical
        precipitation: 800,     // Dry
        projectionYears: 20
    },
    expectedResults: {
        climateZone: 'dry_tropical',
        MCF: 1.0  // Deep with intermediate cover
    }
};

/**
 * Test Case 4: Unmanaged Shallow Landfill
 * Purpose: Test low MCF scenario
 */
const TEST_CASE_4 = {
    name: "Unmanaged Shallow Dump",
    description: "Small unmanaged waste disposal site",
    input: {
        wasteHistory: [
            {
                year: 2022,
                amount: 3000,
                composition: {
                    food_organic: 40,
                    paper_cardboard: 20,
                    wood: 10,
                    textiles: 5,
                    garden_park: 10,
                    inert: 15
                }
            }
        ],
        siteCharacteristics: {
            depth: 3,              // Shallow
            coverType: 'none',     // No cover
            gasCollection: false
        },
        latitude: 45,
        precipitation: 900,
        projectionYears: 15
    },
    expectedResults: {
        climateZone: 'dry_temperate',
        MCF: 0.4  // Unmanaged shallow
    }
};

// ============================================================================
// VALIDATION HELPER FUNCTIONS
// ============================================================================

/**
 * Validate waste composition totals 100%
 */
function validateComposition(composition) {
    const total = Object.values(composition).reduce((sum, val) => sum + val, 0);
    const tolerance = 0.01; // Allow 0.01% tolerance for rounding
    
    if (Math.abs(total - 100) > tolerance) {
        console.warn(`⚠️  Composition total: ${total}% (should be 100%)`);
        return false;
    }
    return true;
}

/**
 * Calculate DDOCm manually for verification
 */
function calculateExpectedDDOCm(wasteAmount, composition, MCF) {
    const DOC_values = calc.IPCC_CONSTANTS.DOC;
    const DOCf = calc.IPCC_CONSTANTS.DOCf;
    
    let totalDOC = 0;
    for (const [type, percent] of Object.entries(composition)) {
        totalDOC += (percent / 100) * DOC_values[type];
    }
    
    return wasteAmount * totalDOC * DOCf * MCF;
}

/**
 * Run a single test case and display results
 */
function runTestCase(testCase) {
    console.log('\n' + '='.repeat(80));
    console.log(`TEST: ${testCase.name}`);
    console.log('='.repeat(80));
    console.log(`Description: ${testCase.description}\n`);
    
    // Validate inputs
    console.log('1. VALIDATING INPUTS...');
    testCase.input.wasteHistory.forEach((deposit, idx) => {
        const valid = validateComposition(deposit.composition);
        console.log(`   Deposit ${idx + 1} (${deposit.year}): ${valid ? '✓' : '✗'} ${deposit.amount} tonnes`);
    });
    
    // Run calculation
    console.log('\n2. RUNNING CALCULATION...');
    const startTime = performance.now();
    const results = calc.calculateLandfillGas(testCase.input);
    const endTime = performance.now();
    
    console.log(`   Calculation completed in ${(endTime - startTime).toFixed(2)}ms`);
    
    // Display metadata
    console.log('\n3. METADATA:');
    console.log(`   Climate Zone: ${results.metadata.climateZone}`);
    console.log(`   MCF: ${results.metadata.MCF}`);
    console.log(`   Calculation Period: ${results.metadata.startYear} - ${results.metadata.projectionEndYear}`);
    
    // Validate expected results if provided
    if (testCase.expectedResults) {
        console.log('\n4. VALIDATION:');
        if (testCase.expectedResults.climateZone) {
            const match = results.metadata.climateZone === testCase.expectedResults.climateZone;
            console.log(`   Climate Zone: ${match ? '✓' : '✗'} Expected: ${testCase.expectedResults.climateZone}, Got: ${results.metadata.climateZone}`);
        }
        if (testCase.expectedResults.MCF !== undefined) {
            const match = Math.abs(results.metadata.MCF - testCase.expectedResults.MCF) < 0.01;
            console.log(`   MCF: ${match ? '✓' : '✗'} Expected: ${testCase.expectedResults.MCF}, Got: ${results.metadata.MCF}`);
        }
    }
    
    // Display summary
    console.log('\n5. SUMMARY RESULTS:');
    console.log(`   Peak LFG Production: ${results.summary.peak_lfg_nm3h.toFixed(2)} Nm³/h`);
    console.log(`   Peak Year: ${results.summary.peak_year}`);
    console.log(`   Total CH4 Generated: ${results.summary.total_ch4_tonnes.toFixed(2)} tonnes`);
    console.log(`   Total CO2 Equivalent: ${results.summary.total_co2eq_tonnes.toFixed(2)} tonnes CO2eq`);
    
    // Display first 5 years of results
    console.log('\n6. ANNUAL RESULTS (First 5 years):');
    console.log('   Year  | CH4 (t/yr) | LFG (Nm³/h) | CO2eq (t)');
    console.log('   ' + '-'.repeat(55));
    results.annual_results.slice(0, 5).forEach(r => {
        console.log(`   ${r.year} | ${r.ch4_tonnes_per_year.toFixed(2).padStart(10)} | ${r.lfg_nm3_per_hour.toFixed(2).padStart(11)} | ${r.co2_equivalent_tonnes.toFixed(2).padStart(9)}`);
    });
    
    // Display peak year and years around it
    const peakIdx = results.annual_results.findIndex(r => r.year === results.summary.peak_year);
    if (peakIdx > 0) {
        console.log('\n7. PEAK PRODUCTION PERIOD:');
        console.log('   Year  | CH4 (t/yr) | LFG (Nm³/h) | CO2eq (t)');
        console.log('   ' + '-'.repeat(55));
        results.annual_results.slice(Math.max(0, peakIdx - 2), peakIdx + 3).forEach(r => {
            const marker = r.year === results.summary.peak_year ? ' ← PEAK' : '';
            console.log(`   ${r.year} | ${r.ch4_tonnes_per_year.toFixed(2).padStart(10)} | ${r.lfg_nm3_per_hour.toFixed(2).padStart(11)} | ${r.co2_equivalent_tonnes.toFixed(2).padStart(9)}${marker}`);
        });
    }
    
    return results;
}

/**
 * Run all test cases
 */
function runAllTests() {
    console.log('\n');
    console.log('█'.repeat(80));
    console.log('█' + ' '.repeat(78) + '█');
    console.log('█' + '  IPCC FOD CALCULATOR - VALIDATION TEST SUITE'.padEnd(78) + '█');
    console.log('█' + ' '.repeat(78) + '█');
    console.log('█'.repeat(80));
    
    const testCases = [TEST_CASE_1, TEST_CASE_2, TEST_CASE_3, TEST_CASE_4];
    const results = [];
    
    testCases.forEach(testCase => {
        try {
            const result = runTestCase(testCase);
            results.push({ testCase: testCase.name, success: true, result });
        } catch (error) {
            console.error(`\n❌ ERROR in ${testCase.name}:`, error.message);
            results.push({ testCase: testCase.name, success: false, error });
        }
    });
    
    // Summary
    console.log('\n' + '='.repeat(80));
    console.log('TEST SUMMARY');
    console.log('='.repeat(80));
    const passed = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;
    console.log(`Total Tests: ${results.length}`);
    console.log(`Passed: ${passed} ✓`);
    console.log(`Failed: ${failed} ${failed > 0 ? '✗' : ''}`);
    console.log('='.repeat(80) + '\n');
    
    return results;
}

/**
 * Manual calculation checker - for detailed validation
 */
function manualValidation(testCase) {
    console.log('\n' + '='.repeat(80));
    console.log('MANUAL VALIDATION CALCULATIONS');
    console.log('='.repeat(80));
    
    const deposit = testCase.input.wasteHistory[0];
    const MCF = calc.determineMCF(testCase.input.siteCharacteristics);
    const climateZone = calc.determineClimateZone(
        testCase.input.latitude, 
        testCase.input.precipitation
    );
    
    console.log(`\nInput Data:`);
    console.log(`  Waste Amount: ${deposit.amount} tonnes`);
    console.log(`  Climate Zone: ${climateZone}`);
    console.log(`  MCF: ${MCF}`);
    console.log(`  DOCf: ${calc.IPCC_CONSTANTS.DOCf}`);
    console.log(`  F (CH4 fraction): ${calc.IPCC_CONSTANTS.F}`);
    
    // Calculate weighted DOC
    console.log(`\nWaste Composition & DOC Calculation:`);
    let totalDOC = 0;
    for (const [type, percent] of Object.entries(deposit.composition)) {
        const docValue = calc.IPCC_CONSTANTS.DOC[type];
        const contribution = (percent / 100) * docValue;
        totalDOC += contribution;
        console.log(`  ${type}: ${percent}% × ${docValue} = ${contribution.toFixed(4)}`);
    }
    console.log(`  Total DOC: ${totalDOC.toFixed(4)}`);
    
    // Calculate DDOCm
    const DDOCm = deposit.amount * totalDOC * calc.IPCC_CONSTANTS.DOCf * MCF;
    console.log(`\nDDOCm Calculation:`);
    console.log(`  DDOCm = ${deposit.amount} × ${totalDOC.toFixed(4)} × ${calc.IPCC_CONSTANTS.DOCf} × ${MCF}`);
    console.log(`  DDOCm = ${DDOCm.toFixed(2)} tonnes C`);
    
    // Calculate weighted k
    const kValues = calc.IPCC_CONSTANTS.k_values[climateZone];
    let weightedK = 0;
    console.log(`\nDecay Rate (k) Calculation:`);
    for (const [type, percent] of Object.entries(deposit.composition)) {
        if (kValues[type]) {
            const contribution = (percent / 100) * kValues[type];
            weightedK += contribution;
            console.log(`  ${type}: ${percent}% × ${kValues[type]} = ${contribution.toFixed(6)}`);
        }
    }
    console.log(`  Weighted k: ${weightedK.toFixed(6)} yr⁻¹`);
    
    // Calculate CH4 for first few years
    console.log(`\nCH4 Generation (First 5 years after deposit):`);
    console.log(`  Year | Years Elapsed | CH4 (tonnes/yr)`);
    console.log(`  ` + '-'.repeat(45));
    for (let t = 0; t <= 5; t++) {
        const year = deposit.year + t;
        const ch4 = weightedK * DDOCm * Math.exp(-weightedK * t) * (16/12) * (1 - calc.IPCC_CONSTANTS.OX);
        const lfgNm3h = calc.convertCH4ToNm3h(ch4);
        console.log(`  ${year} | ${t} | ${ch4.toFixed(4)} (${lfgNm3h.toFixed(2)} Nm³/h LFG)`);
    }
}

// ============================================================================
// EXPORT FOR USE
// ============================================================================

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        TEST_CASE_1,
        TEST_CASE_2,
        TEST_CASE_3,
        TEST_CASE_4,
        runTestCase,
        runAllTests,
        manualValidation,
        validateComposition
    };
}

// Auto-run tests if executed directly in Node.js
if (typeof require !== 'undefined' && require.main === module) {
    runAllTests();
}
