/**
 * PRACTICAL EXAMPLES - IPCC FOD Calculator
 * 
 * This file contains practical, real-world examples of using the calculator
 */

const calc = require('./fod-calculator.js');

console.log('\n╔═══════════════════════════════════════════════════════════════════════════╗');
console.log('║                  IPCC FOD CALCULATOR - PRACTICAL EXAMPLES                 ║');
console.log('╚═══════════════════════════════════════════════════════════════════════════╝\n');

// ============================================================================
// EXAMPLE 1: Small Municipal Landfill (Developed Country)
// ============================================================================

console.log('\n' + '='.repeat(80));
console.log('EXAMPLE 1: Small Municipal Landfill - Developed Country');
console.log('='.repeat(80));
console.log('Scenario: A well-managed landfill in Europe');
console.log('  - 50,000 tonnes/year waste for 5 years (2018-2022)');
console.log('  - Typical developed country composition');
console.log('  - Good management practices\n');

const example1 = {
    wasteHistory: [
        { year: 2018, amount: 50000, composition: { food_organic: 20, paper_cardboard: 35, wood: 5, textiles: 5, garden_park: 10, inert: 25 } },
        { year: 2019, amount: 52000, composition: { food_organic: 20, paper_cardboard: 35, wood: 5, textiles: 5, garden_park: 10, inert: 25 } },
        { year: 2020, amount: 54000, composition: { food_organic: 20, paper_cardboard: 35, wood: 5, textiles: 5, garden_park: 10, inert: 25 } },
        { year: 2021, amount: 56000, composition: { food_organic: 20, paper_cardboard: 35, wood: 5, textiles: 5, garden_park: 10, inert: 25 } },
        { year: 2022, amount: 58000, composition: { food_organic: 20, paper_cardboard: 35, wood: 5, textiles: 5, garden_park: 10, inert: 25 } }
    ],
    siteCharacteristics: {
        depth: 15,
        coverType: 'final',
        gasCollection: true
    },
    latitude: 50,        // Northern Europe
    precipitation: 800,  // Dry temperate
    projectionYears: 20
};

const results1 = calc.calculateLandfillGas(example1);

console.log('RESULTS:');
console.log(`  Climate Zone: ${results1.metadata.climateZone}`);
console.log(`  MCF: ${results1.metadata.MCF}`);
console.log(`  Peak LFG Production: ${results1.summary.peak_lfg_nm3h.toFixed(2)} Nm³/h`);
console.log(`  Peak Year: ${results1.summary.peak_year}`);
console.log(`  Total CH4 (20 years): ${results1.summary.total_ch4_tonnes.toFixed(2)} tonnes`);
console.log(`  Total CO2eq: ${results1.summary.total_co2eq_tonnes.toFixed(2)} tonnes`);

console.log('\n  First 5 Years of Production:');
console.log('  Year | LFG (Nm³/h) | CH4 (t/yr)');
console.log('  ' + '-'.repeat(35));
results1.annual_results.slice(0, 5).forEach(r => {
    console.log(`  ${r.year} | ${r.lfg_nm3_per_hour.toFixed(2).padStart(11)} | ${r.ch4_tonnes_per_year.toFixed(2).padStart(10)}`);
});

// ============================================================================
// EXAMPLE 2: Large Developing Country Landfill (Tropical)
// ============================================================================

console.log('\n' + '='.repeat(80));
console.log('EXAMPLE 2: Large Developing Country Landfill - Tropical Climate');
console.log('='.repeat(80));
console.log('Scenario: A landfill in Southeast Asia');
console.log('  - 200,000 tonnes/year');
console.log('  - High food waste content (typical for developing countries)');
console.log('  - Limited management\n');

const example2 = {
    wasteHistory: [
        {
            year: 2020,
            amount: 200000,
            composition: {
                food_organic: 60,    // High organic content
                paper_cardboard: 15,
                wood: 3,
                textiles: 4,
                garden_park: 8,
                inert: 10
            }
        },
        {
            year: 2021,
            amount: 210000,
            composition: {
                food_organic: 60,
                paper_cardboard: 15,
                wood: 3,
                textiles: 4,
                garden_park: 8,
                inert: 10
            }
        },
        {
            year: 2022,
            amount: 220000,
            composition: {
                food_organic: 60,
                paper_cardboard: 15,
                wood: 3,
                textiles: 4,
                garden_park: 8,
                inert: 10
            }
        }
    ],
    siteCharacteristics: {
        depth: 8,
        coverType: 'intermediate',
        gasCollection: false
    },
    latitude: 5,          // Tropical
    precipitation: 2500,  // Wet tropical
    projectionYears: 15
};

const results2 = calc.calculateLandfillGas(example2);

console.log('RESULTS:');
console.log(`  Climate Zone: ${results2.metadata.climateZone}`);
console.log(`  MCF: ${results2.metadata.MCF}`);
console.log(`  Peak LFG Production: ${results2.summary.peak_lfg_nm3h.toFixed(2)} Nm³/h`);
console.log(`  Peak Year: ${results2.summary.peak_year}`);
console.log(`  Total CH4 (15 years): ${results2.summary.total_ch4_tonnes.toFixed(2)} tonnes`);
console.log(`  CO2eq Reduction Potential: ${results2.summary.total_co2eq_tonnes.toFixed(2)} tonnes`);

console.log('\n  Peak Production Period:');
const peakIdx2 = results2.annual_results.findIndex(r => r.year === results2.summary.peak_year);
console.log('  Year | LFG (Nm³/h) | CH4 (t/yr)');
console.log('  ' + '-'.repeat(35));
results2.annual_results.slice(Math.max(0, peakIdx2 - 2), peakIdx2 + 3).forEach(r => {
    const marker = r.year === results2.summary.peak_year ? ' ← PEAK' : '';
    console.log(`  ${r.year} | ${r.lfg_nm3_per_hour.toFixed(2).padStart(11)} | ${r.ch4_tonnes_per_year.toFixed(2).padStart(10)}${marker}`);
});

// ============================================================================
// EXAMPLE 3: Closed Landfill - Declining Production
// ============================================================================

console.log('\n' + '='.repeat(80));
console.log('EXAMPLE 3: Closed Landfill - Monitoring Declining Production');
console.log('='.repeat(80));
console.log('Scenario: Landfill closed in 2015, monitoring gas production');
console.log('  - Historical deposits 2005-2015');
console.log('  - Projecting to 2030\n');

const example3 = {
    wasteHistory: [
        { year: 2005, amount: 30000, composition: { food_organic: 25, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 15, inert: 20 } },
        { year: 2006, amount: 32000, composition: { food_organic: 25, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 15, inert: 20 } },
        { year: 2007, amount: 34000, composition: { food_organic: 25, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 15, inert: 20 } },
        { year: 2008, amount: 36000, composition: { food_organic: 25, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 15, inert: 20 } },
        { year: 2009, amount: 38000, composition: { food_organic: 25, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 15, inert: 20 } },
        { year: 2010, amount: 40000, composition: { food_organic: 25, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 15, inert: 20 } },
        { year: 2011, amount: 42000, composition: { food_organic: 25, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 15, inert: 20 } },
        { year: 2012, amount: 44000, composition: { food_organic: 25, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 15, inert: 20 } },
        { year: 2013, amount: 46000, composition: { food_organic: 25, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 15, inert: 20 } },
        { year: 2014, amount: 48000, composition: { food_organic: 25, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 15, inert: 20 } },
        { year: 2015, amount: 50000, composition: { food_organic: 25, paper_cardboard: 30, wood: 5, textiles: 5, garden_park: 15, inert: 20 } }
    ],
    siteCharacteristics: {
        depth: 20,
        coverType: 'final',
        gasCollection: true
    },
    latitude: 35,
    precipitation: 1100,
    projectionYears: 15  // Project to 2030
};

const results3 = calc.calculateLandfillGas(example3);

console.log('RESULTS:');
console.log(`  Closure Year: 2015`);
console.log(`  Current Year (2026): ${results3.annual_results.find(r => r.year === 2026)?.lfg_nm3_per_hour.toFixed(2) || 'N/A'} Nm³/h`);
console.log(`  Production in 2030: ${results3.annual_results.find(r => r.year === 2030)?.lfg_nm3_per_hour.toFixed(2) || 'N/A'} Nm³/h`);

console.log('\n  Decline Pattern (2025-2030):');
console.log('  Year | LFG (Nm³/h) | % of Peak');
console.log('  ' + '-'.repeat(40));
const peak_lfg = results3.summary.peak_lfg_nm3h;
results3.annual_results.filter(r => r.year >= 2025 && r.year <= 2030).forEach(r => {
    const pct = (r.lfg_nm3_per_hour / peak_lfg * 100).toFixed(1);
    console.log(`  ${r.year} | ${r.lfg_nm3_per_hour.toFixed(2).padStart(11)} | ${pct.padStart(7)}%`);
});

// ============================================================================
// EXAMPLE 4: Comparative Analysis - Management Scenarios
// ============================================================================

console.log('\n' + '='.repeat(80));
console.log('EXAMPLE 4: Comparative Analysis - Effect of Management Practices');
console.log('='.repeat(80));
console.log('Scenario: Same waste, different management approaches\n');

const baseInput = {
    wasteHistory: [
        {
            year: 2023,
            amount: 100000,
            composition: {
                food_organic: 30,
                paper_cardboard: 25,
                wood: 8,
                textiles: 7,
                garden_park: 15,
                inert: 15
            }
        }
    ],
    latitude: 40,
    precipitation: 1000,
    projectionYears: 10
};

// Scenario A: Well-managed with gas collection
const scenarioA = calc.calculateLandfillGas({
    ...baseInput,
    siteCharacteristics: { depth: 12, coverType: 'final', gasCollection: true }
});

// Scenario B: Managed but no gas collection
const scenarioB = calc.calculateLandfillGas({
    ...baseInput,
    siteCharacteristics: { depth: 12, coverType: 'intermediate', gasCollection: false }
});

// Scenario C: Unmanaged dump
const scenarioC = calc.calculateLandfillGas({
    ...baseInput,
    siteCharacteristics: { depth: 4, coverType: 'none', gasCollection: false }
});

console.log('  Scenario | MCF | Peak LFG (Nm³/h) | Total CH4 (tonnes)');
console.log('  ' + '-'.repeat(65));
console.log(`  A: Well-managed         | ${scenarioA.metadata.MCF.toFixed(1)} | ${scenarioA.summary.peak_lfg_nm3h.toFixed(2).padStart(16)} | ${scenarioA.summary.total_ch4_tonnes.toFixed(2).padStart(18)}`);
console.log(`  B: Managed (no gas)     | ${scenarioB.metadata.MCF.toFixed(1)} | ${scenarioB.summary.peak_lfg_nm3h.toFixed(2).padStart(16)} | ${scenarioB.summary.total_ch4_tonnes.toFixed(2).padStart(18)}`);
console.log(`  C: Unmanaged dump       | ${scenarioC.metadata.MCF.toFixed(1)} | ${scenarioC.summary.peak_lfg_nm3h.toFixed(2).padStart(16)} | ${scenarioC.summary.total_ch4_tonnes.toFixed(2).padStart(18)}`);

console.log('\n  Key Insight: Better management (higher MCF) = MORE gas generation');
console.log('  Why? Anaerobic conditions promote CH4 production');
console.log('  But: Managed sites can CAPTURE and USE/FLARE the gas (reduces emissions)\n');

// ============================================================================
// EXAMPLE 5: GHG Reduction Project
// ============================================================================

console.log('\n' + '='.repeat(80));
console.log('EXAMPLE 5: Carbon Credit Potential - CDM/VCS Project');
console.log('='.repeat(80));
console.log('Scenario: Calculate carbon credits from gas collection project\n');

const project = calc.calculateLandfillGas({
    wasteHistory: [
        { year: 2020, amount: 80000, composition: { food_organic: 35, paper_cardboard: 25, wood: 5, textiles: 5, garden_park: 15, inert: 15 } },
        { year: 2021, amount: 85000, composition: { food_organic: 35, paper_cardboard: 25, wood: 5, textiles: 5, garden_park: 15, inert: 15 } },
        { year: 2022, amount: 90000, composition: { food_organic: 35, paper_cardboard: 25, wood: 5, textiles: 5, garden_park: 15, inert: 15 } },
        { year: 2023, amount: 95000, composition: { food_organic: 35, paper_cardboard: 25, wood: 5, textiles: 5, garden_park: 15, inert: 15 } },
    ],
    siteCharacteristics: {
        depth: 10,
        coverType: 'final',
        gasCollection: true
    },
    latitude: 20,
    precipitation: 1800,
    projectionYears: 10
});

// Calculate 10-year carbon credit potential
const totalCO2eq = project.summary.total_co2eq_tonnes;
const creditsAt10USD = totalCO2eq * 10;
const creditsAt20USD = totalCO2eq * 20;

console.log('PROJECT RESULTS (2020-2033):');
console.log(`  Total CH4 Generated: ${project.summary.total_ch4_tonnes.toFixed(2)} tonnes`);
console.log(`  Total CO2 Equivalent: ${totalCO2eq.toFixed(2)} tonnes CO2eq`);
console.log(`\nCARBON CREDIT REVENUE POTENTIAL:`);
console.log(`  At $10/tCO2eq: $${creditsAt10USD.toLocaleString('en-US', {maximumFractionDigits: 0})}`);
console.log(`  At $20/tCO2eq: $${creditsAt20USD.toLocaleString('en-US', {maximumFractionDigits: 0})}`);

console.log('\n\n' + '═'.repeat(80));
console.log('END OF EXAMPLES');
console.log('═'.repeat(80) + '\n');
