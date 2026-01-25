// my-custom-test.js
const calc = require('./fod-calculator.js');

// Helper function to create waste history with same composition
function createWasteHistory(yearAmountPairs, composition) {
    return yearAmountPairs.map(pair => ({
        year: pair.year,
        amount: pair.amount,
        composition: composition
    }));
}

// Define your waste amounts by year
const wasteAmounts = [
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
    { year: 2026, amount: 0 },
];

// Define composition (same for all years)
const standardComposition = {
    food_organic: 46.03,
    paper_cardboard: 12.32,
    wood: 1.07,
    textiles: 5.11,
    garden_park: 0,
    inert: 35.47
};

// Create the input
const myTestInput = {
    wasteHistory: createWasteHistory(wasteAmounts, standardComposition),
    siteCharacteristics: {
        depth: 10,
        coverType: 'final',
        gasCollection: true
    },
    latitude: 40,
    precipitation: 1200,
    projectionYears: 15
};

// Run calculation
const results = calc.calculateLandfillGas(myTestInput);

// Display results
console.log('\n' + '='.repeat(80));
console.log('MY CUSTOM TEST - Variable Waste Amounts');
console.log('='.repeat(80));

console.log('\nWaste Input Summary:');
wasteAmounts.forEach(w => {
    console.log(`  ${w.year}: ${w.amount.toLocaleString()} tonnes`);
});

console.log('\nResults:');
console.log(`  Climate Zone: ${results.metadata.climateZone}`);
console.log(`  MCF: ${results.metadata.MCF}`);
console.log(`  Peak LFG Production: ${results.summary.peak_lfg_nm3h.toFixed(2)} Nm³/h`);
console.log(`  Peak Year: ${results.summary.peak_year}`);
console.log(`  Total CH4: ${results.summary.total_ch4_tonnes.toFixed(2)} tonnes`);
console.log(`  Total CO2eq: ${results.summary.total_co2eq_tonnes.toFixed(2)} tonnes CO2eq`);

console.log('\nAnnual Production (First 10 Years):');
console.log('  Year | Waste Input (t) | LFG (Nm³/h) | CH4 (t/yr)');
console.log('  ' + '-'.repeat(60));
results.annual_results.slice(0, 10).forEach(r => {
    const wasteInput = wasteAmounts.find(w => w.year === r.year);
    const wasteStr = wasteInput ? wasteInput.amount.toLocaleString().padStart(15) : '          -';
    console.log(`  ${r.year} | ${wasteStr} | ${r.lfg_nm3_per_hour.toFixed(2).padStart(11)} | ${r.ch4_tonnes_per_year.toFixed(2).padStart(10)}`);
});

console.log('\n' + '='.repeat(80) + '\n');