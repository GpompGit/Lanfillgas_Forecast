/**
 * Manual Validation Tool
 * Use this to perform step-by-step validation against IPCC Excel tool
 */

const calc = require('./fod-calculator.js');

/**
 * Perform detailed manual calculation breakdown
 * This allows you to verify each step matches IPCC Excel
 */
function detailedValidation(testInput) {
    console.log('\n' + '='.repeat(80));
    console.log('DETAILED STEP-BY-STEP VALIDATION');
    console.log('Compare these values with IPCC Excel Tool');
    console.log('='.repeat(80));
    
    const deposit = testInput.wasteHistory[0];
    
    // Step 1: Climate Zone
    console.log('\n[STEP 1] CLIMATE ZONE DETERMINATION');
    console.log('-'.repeat(80));
    console.log(`Input:`);
    console.log(`  Latitude: ${testInput.latitude}°`);
    console.log(`  Precipitation: ${testInput.precipitation} mm/year`);
    
    const climateZone = calc.determineClimateZone(testInput.latitude, testInput.precipitation);
    console.log(`\nResult:`);
    console.log(`  Climate Zone: ${climateZone}`);
    console.log(`  Logic: ${Math.abs(testInput.latitude) < 23.5 ? 'Tropical' : 'Temperate'}, ${testInput.precipitation >= 1000 ? 'Wet' : 'Dry'}`);
    
    // Step 2: MCF Determination
    console.log('\n\n[STEP 2] METHANE CORRECTION FACTOR (MCF)');
    console.log('-'.repeat(80));
    console.log(`Input:`);
    console.log(`  Waste Depth: ${testInput.siteCharacteristics.depth} m`);
    console.log(`  Cover Type: ${testInput.siteCharacteristics.coverType}`);
    console.log(`  Gas Collection: ${testInput.siteCharacteristics.gasCollection ? 'Yes' : 'No'}`);
    
    const MCF = calc.determineMCF(testInput.siteCharacteristics);
    console.log(`\nResult:`);
    console.log(`  MCF: ${MCF}`);
    console.log(`\nIPCC Default MCF Values for Reference:`);
    console.log(`  Managed Anaerobic: ${calc.IPCC_CONSTANTS.MCF.managed_anaerobic}`);
    console.log(`  Managed Semi-Aerobic: ${calc.IPCC_CONSTANTS.MCF.managed_semi_aerobic}`);
    console.log(`  Unmanaged Deep (>5m): ${calc.IPCC_CONSTANTS.MCF.unmanaged_deep}`);
    console.log(`  Unmanaged Shallow (<5m): ${calc.IPCC_CONSTANTS.MCF.unmanaged_shallow}`);
    
    // Step 3: DOC Calculation
    console.log('\n\n[STEP 3] DEGRADABLE ORGANIC CARBON (DOC) CALCULATION');
    console.log('-'.repeat(80));
    console.log(`Waste Composition:`);
    
    let totalDOC = 0;
    const docBreakdown = [];
    
    for (const [wasteType, percentage] of Object.entries(deposit.composition)) {
        const docValue = calc.IPCC_CONSTANTS.DOC[wasteType];
        const contribution = (percentage / 100) * docValue;
        totalDOC += contribution;
        docBreakdown.push({
            type: wasteType,
            percentage: percentage,
            doc: docValue,
            contribution: contribution
        });
    }
    
    // Sort by contribution for clarity
    docBreakdown.sort((a, b) => b.contribution - a.contribution);
    
    console.log(`\n  Waste Type          | % of Waste | DOC Value | Contribution to Total DOC`);
    console.log(`  ${'-'.repeat(76)}`);
    docBreakdown.forEach(item => {
        console.log(`  ${item.type.padEnd(19)} | ${item.percentage.toString().padStart(10)}% | ${item.doc.toFixed(2).padStart(9)} | ${item.contribution.toFixed(6)}`);
    });
    console.log(`  ${'-'.repeat(76)}`);
    console.log(`  TOTAL WEIGHTED DOC:                              ${totalDOC.toFixed(6)}`);
    
    // Step 4: DDOCm Calculation
    console.log('\n\n[STEP 4] DDOCm (Degradable DOC Deposited) CALCULATION');
    console.log('-'.repeat(80));
    console.log(`Formula: DDOCm = W × DOC × DOCf × MCF`);
    console.log(`\nInputs:`);
    console.log(`  W (Waste Amount): ${deposit.amount} tonnes`);
    console.log(`  DOC (Weighted Average): ${totalDOC.toFixed(6)}`);
    console.log(`  DOCf (Fraction Decomposable): ${calc.IPCC_CONSTANTS.DOCf}`);
    console.log(`  MCF (Methane Correction Factor): ${MCF}`);
    
    const DDOCm = deposit.amount * totalDOC * calc.IPCC_CONSTANTS.DOCf * MCF;
    
    console.log(`\nCalculation:`);
    console.log(`  DDOCm = ${deposit.amount} × ${totalDOC.toFixed(6)} × ${calc.IPCC_CONSTANTS.DOCf} × ${MCF}`);
    console.log(`  DDOCm = ${DDOCm.toFixed(2)} tonnes of Carbon`);
    
    // Step 5: k values
    console.log('\n\n[STEP 5] DECAY RATE CONSTANT (k) CALCULATION');
    console.log('-'.repeat(80));
    console.log(`Climate Zone: ${climateZone}`);
    
    const kValues = calc.IPCC_CONSTANTS.k_values[climateZone];
    let weightedK = 0;
    const kBreakdown = [];
    
    for (const [wasteType, percentage] of Object.entries(deposit.composition)) {
        const kValue = kValues[wasteType] || 0;
        const contribution = (percentage / 100) * kValue;
        weightedK += contribution;
        kBreakdown.push({
            type: wasteType,
            percentage: percentage,
            k: kValue,
            contribution: contribution
        });
    }
    
    kBreakdown.sort((a, b) => b.contribution - a.contribution);
    
    console.log(`\n  Waste Type          | % of Waste | k Value (yr⁻¹) | Contribution`);
    console.log(`  ${'-'.repeat(72)}`);
    kBreakdown.forEach(item => {
        console.log(`  ${item.type.padEnd(19)} | ${item.percentage.toString().padStart(10)}% | ${item.k.toFixed(6).padStart(14)} | ${item.contribution.toFixed(8)}`);
    });
    console.log(`  ${'-'.repeat(72)}`);
    console.log(`  TOTAL WEIGHTED k:                                 ${weightedK.toFixed(8)} yr⁻¹`);
    
    // Step 6: CH4 Generation Over Time
    console.log('\n\n[STEP 6] METHANE GENERATION OVER TIME (First 10 Years)');
    console.log('-'.repeat(80));
    console.log(`Formula: CH4(t) = k × DDOCm × e^(-k×t) × (16/12) × (1-OX)`);
    console.log(`\nConstants:`);
    console.log(`  k (decay rate): ${weightedK.toFixed(8)} yr⁻¹`);
    console.log(`  DDOCm: ${DDOCm.toFixed(2)} tonnes C`);
    console.log(`  16/12 (CH4/C ratio): ${calc.IPCC_CONSTANTS.MOLECULAR_WEIGHT_RATIO.toFixed(4)}`);
    console.log(`  OX (oxidation factor): ${calc.IPCC_CONSTANTS.OX}`);
    console.log(`  F (CH4 fraction in LFG): ${calc.IPCC_CONSTANTS.F}`);
    
    console.log(`\n  Year | t | e^(-kt)  | CH4 (t/yr) | CH4 (Nm³/h) | LFG (Nm³/h) | CO2eq (t)`);
    console.log(`  ${'-'.repeat(84)}`);
    
    for (let t = 0; t <= 10; t++) {
        const year = deposit.year + t;
        const expTerm = Math.exp(-weightedK * t);
        const ch4Tonnes = weightedK * DDOCm * expTerm * calc.IPCC_CONSTANTS.MOLECULAR_WEIGHT_RATIO * (1 - calc.IPCC_CONSTANTS.OX);
        const ch4Nm3h = calc.convertCH4ToNm3h(ch4Tonnes);
        const lfgNm3h = calc.convertCH4ToTotalLFG(ch4Nm3h);
        const co2eq = calc.convertCH4ToCO2eq(ch4Tonnes);
        
        console.log(`  ${year} | ${t.toString().padStart(2)} | ${expTerm.toFixed(6)} | ${ch4Tonnes.toFixed(4).padStart(10)} | ${ch4Nm3h.toFixed(4).padStart(11)} | ${lfgNm3h.toFixed(4).padStart(11)} | ${co2eq.toFixed(2).padStart(10)}`);
    }
    
    // Step 7: Unit Conversions
    console.log('\n\n[STEP 7] UNIT CONVERSION VERIFICATION');
    console.log('-'.repeat(80));
    
    const ch4Year0 = weightedK * DDOCm * calc.IPCC_CONSTANTS.MOLECULAR_WEIGHT_RATIO * (1 - calc.IPCC_CONSTANTS.OX);
    
    console.log(`Example: Year 0 (${deposit.year}) CH4 = ${ch4Year0.toFixed(4)} tonnes/year`);
    console.log(`\nConversion to Nm³/hour:`);
    console.log(`  1. Convert tonnes to kg: ${ch4Year0.toFixed(4)} t × 1000 = ${(ch4Year0 * 1000).toFixed(2)} kg/yr`);
    console.log(`  2. Convert to Nm³: ${(ch4Year0 * 1000).toFixed(2)} kg ÷ ${calc.IPCC_CONSTANTS.CH4_DENSITY} kg/Nm³ = ${(ch4Year0 * 1000 / calc.IPCC_CONSTANTS.CH4_DENSITY).toFixed(2)} Nm³/yr`);
    console.log(`  3. Convert to hourly: ${(ch4Year0 * 1000 / calc.IPCC_CONSTANTS.CH4_DENSITY).toFixed(2)} Nm³/yr ÷ ${calc.IPCC_CONSTANTS.HOURS_PER_YEAR} hr/yr = ${calc.convertCH4ToNm3h(ch4Year0).toFixed(4)} Nm³/h`);
    
    console.log(`\nConversion to Total LFG (assuming ${calc.IPCC_CONSTANTS.F * 100}% CH4):`);
    console.log(`  CH4: ${calc.convertCH4ToNm3h(ch4Year0).toFixed(4)} Nm³/h`);
    console.log(`  Total LFG: ${calc.convertCH4ToNm3h(ch4Year0).toFixed(4)} Nm³/h ÷ ${calc.IPCC_CONSTANTS.F} = ${calc.convertCH4ToTotalLFG(calc.convertCH4ToNm3h(ch4Year0)).toFixed(4)} Nm³/h`);
    
    console.log(`\nConversion to CO2 equivalent (GWP = 25):`);
    console.log(`  CH4: ${ch4Year0.toFixed(4)} tonnes`);
    console.log(`  CO2eq: ${ch4Year0.toFixed(4)} t × 25 = ${calc.convertCH4ToCO2eq(ch4Year0).toFixed(2)} tonnes CO2eq`);
    
    console.log('\n' + '='.repeat(80));
    console.log('VALIDATION COMPLETE');
    console.log('='.repeat(80));
    console.log('\nNEXT STEPS:');
    console.log('1. Open IPCC Waste Model Excel Tool');
    console.log('2. Input the same parameters');
    console.log('3. Compare each step above with Excel calculations');
    console.log('4. Verify DDOCm, k values, and CH4 generation match');
    console.log('='.repeat(80) + '\n');
    
    return {
        climateZone,
        MCF,
        totalDOC,
        DDOCm,
        weightedK,
        ch4Year0
    };
}

// Example usage
if (require.main === module) {
    const TEST_CASE_1 = require('./validation-tests.js').TEST_CASE_1;
    detailedValidation(TEST_CASE_1.input);
}

module.exports = { detailedValidation };
