# ENHANCED CALCULATOR - Installation & Usage Guide

## What's New in Version 2.0

### ✅ New Features Added:

1. **Collection Efficiency (DegreeCollectionPc)** - Realistic gas collection modeling
2. **Collectable Gas Quantities** - Actual recoverable gas vs. total generated
3. **Power Potential (kW)** - Electrical generation capacity from gas engines
4. **Energy Potential (GWh)** - Annual and cumulative energy generation
5. **Cumulative Values** - Running totals for gas and energy
6. **Dual-Axis Charts** - Professional visualizations
7. **PDF Report Generation** - Complete analysis reports with charts and tables

---

## Installation

### Step 1: Navigate to Your Project Folder

```bash
cd "C:\Users\GuillermoPomphile\TrustVal Gmbh\TrustVal - Documents\8000 Software\Github repository Trustval\Landfill Gas generation Forecast"
```

### Step 2: Install Required Packages

```bash
npm install
```

This will install:
- **pdfkit** - For PDF generation
- **chartjs-node-canvas** - For creating charts

**Note:** This step requires an internet connection and may take 1-2 minutes.

### Step 3: Verify Installation

```bash
node test-enhanced.js
```

If successful, you'll see calculation results and a PDF will be generated!

---

## Quick Start

### Run the Enhanced Test

```bash
node test-enhanced.js
```

**Output:**
- Console display with all results
- `landfill-gas-report.pdf` file created in the same folder

### Open the PDF

The generated PDF includes:
- **Page 1:** Summary statistics and project information
- **Page 2:** Chart 1 - Gas Generation vs Waste Input (dual axis)
- **Page 3:** Chart 2 - Power Potential vs Cumulative Energy (dual axis)
- **Page 4+:** Complete annual data table

---

## New Input Parameters

### Collection System Configuration

```javascript
collectionSystem: {
    degreeCollectionPc: 75,           // Collection efficiency % (0-100)
    startCollectionYear: 2025,        // When gas collection starts
    engineEfficiency: 0.38,           // Engine efficiency (0-1, typically 0.35-0.42)
    ch4Fraction: 0.5                  // CH4 fraction in LFG (default 0.5 = 50%)
}
```

### Complete Example

```javascript
const enhancedCalc = require('./fod-calculator-enhanced.js');

const inputData = {
    // Waste history (same as before)
    wasteHistory: [
        {
            year: 2023,
            amount: 100000,  // tonnes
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
    
    // Site characteristics (same as before)
    siteCharacteristics: {
        depth: 10,
        coverType: 'final',
        gasCollection: true
    },
    
    // NEW: Collection system parameters
    collectionSystem: {
        degreeCollectionPc: 75,        // 75% collection efficiency
        startCollectionYear: 2025,     // Start in 2025
        engineEfficiency: 0.38,        // 38% engine efficiency
        ch4Fraction: 0.5               // 50% CH4 in LFG
    },
    
    // Location (same as before)
    latitude: 40,
    precipitation: 1200,
    projectionYears: 20
};

// Run calculation
const results = enhancedCalc.calculateLandfillGasEnhanced(inputData);

// Access new results
console.log('Peak Collectable:', results.summary.peak_collectable_lfg_nm3h, 'Nm³/h');
console.log('Peak Power:', results.summary.peak_power_kw, 'kW');
console.log('Total Energy:', results.summary.total_energy_gwh, 'GWh');
```

---

## New Output Structure

### Enhanced Summary Object

```javascript
{
    summary: {
        // Original values (still available)
        peak_lfg_nm3h: Number,              // Total generated gas
        total_ch4_tonnes: Number,
        total_co2eq_tonnes: Number,
        
        // NEW: Collectable gas
        peak_collectable_lfg_nm3h: Number,  // Peak collectable gas
        peak_collectable_year: Number,
        total_collectable_gas_nm3: Number,
        total_collectable_gas_million_nm3: Number,
        
        // NEW: Power and energy
        peak_power_kw: Number,              // Peak power potential
        peak_power_year: Number,
        average_power_kw: Number,
        total_energy_kwh: Number,
        total_energy_gwh: Number,
        total_energy_mwh: Number,
        
        // NEW: Final cumulative values
        final_cumulative_gas_million_nm3: Number,
        final_cumulative_energy_gwh: Number
    }
}
```

### Enhanced Annual Results

Each year now includes:

```javascript
{
    year: 2025,
    
    // Original values
    ch4_tonnes_per_year: 213.90,
    ch4_nm3_per_hour: 34.06,
    lfg_nm3_per_hour: 68.11,          // Total generated
    co2_equivalent_tonnes: 5347.50,
    
    // NEW: Waste input
    waste_input_mtonnes: 0.100000,     // Million tonnes
    
    // NEW: Collectable quantities
    collectable_lfg_nm3h: 51.08,       // After collection efficiency
    collectable_ch4_nm3h: 25.54,
    
    // NEW: Power and energy
    power_potential_kw: 96.55,         // Electrical power
    energy_potential_kwh: 845,860,     // Annual energy
    energy_potential_gwh: 0.8459,
    
    // NEW: Cumulative values
    cumulative_gas_nm3: 3,247,892,
    cumulative_gas_million_nm3: 3.248,
    cumulative_energy_gwh: 2.547
}
```

---

## Generate Custom PDF Reports

```javascript
const enhancedCalc = require('./fod-calculator-enhanced.js');
const pdfGenerator = require('./pdf-report-generator.js');

// Run calculation
const results = enhancedCalc.calculateLandfillGasEnhanced(inputData);

// Extract graph data
const graphData = {
    gasWaste: enhancedCalc.extractGraphDataGasWaste(results),
    powerEnergy: enhancedCalc.extractGraphDataPowerEnergy(results)
};

// Generate PDF
const projectInfo = {
    title: 'My Landfill Project',
    name: 'Site ABC Analysis',
    location: 'Switzerland',
    author: 'Your Name'
};

pdfGenerator.generatePDFReport(
    results, 
    graphData, 
    './my-report.pdf',
    projectInfo
).then(path => {
    console.log('PDF generated:', path);
});
```

---

## Understanding the Charts

### Chart 1: Gas Generation vs Waste Input

**Left Y-axis:** Gas Flow (Nm³/h)
- **Gray dashed line:** Total generated LFG (before collection)
- **Cyan filled area:** Collectable LFG (after collection efficiency)

**Right Y-axis:** Waste Input (Mtonnes)
- **Orange bars:** Annual waste deposited

**X-axis:** Years

**Key Insights:**
- Shows when gas collection starts (collectable line begins)
- Visualizes relationship between waste input and gas generation
- Peak generation typically occurs few years after peak waste input

---

### Chart 2: Power Potential vs Cumulative Energy

**Left Y-axis:** Power Potential (kW)
- **Blue line:** Instantaneous electrical power generation capacity
- Follows the shape of collectable gas

**Right Y-axis:** Cumulative Energy (GWh)
- **Red line:** Total energy generated over time
- Continuously increasing (cumulative)

**X-axis:** Years

**Key Insights:**
- Shows energy generation capacity over project lifetime
- Cumulative energy useful for revenue projections
- Power potential indicates required engine capacity

---

## Typical Collection Efficiencies

| Site Type | Collection Efficiency | Notes |
|-----------|---------------------|-------|
| Well-designed modern landfill | 75-90% | Active extraction, good cover |
| Average managed landfill | 60-75% | Standard systems |
| Older/basic systems | 40-60% | Limited infrastructure |
| Passive collection | 20-40% | No active extraction |

---

## Typical Engine Efficiencies

| Engine Type | Electrical Efficiency | Notes |
|-------------|---------------------|-------|
| Modern gas engines | 38-42% | Best performance |
| Standard gas engines | 35-38% | Most common |
| Gas turbines | 25-35% | Better for larger flows |
| Combined cycle | 50-60% | With heat recovery |

---

## Example Scenarios

### Scenario 1: Immediate Collection (Conservative)

```javascript
collectionSystem: {
    degreeCollectionPc: 60,           // Conservative efficiency
    startCollectionYear: 2023,        // Start immediately
    engineEfficiency: 0.35            // Standard engine
}
```

### Scenario 2: Delayed Collection (Optimistic)

```javascript
collectionSystem: {
    degreeCollectionPc: 80,           // High efficiency
    startCollectionYear: 2027,        // Wait for sufficient gas
    engineEfficiency: 0.40            // High-efficiency engine
}
```

### Scenario 3: Comparison Analysis

Run multiple calculations with different `degreeCollectionPc` values to see impact:
- 50% efficiency
- 75% efficiency  
- 90% efficiency

---

## Troubleshooting

### Error: "Cannot find module 'pdfkit'"

**Solution:** Install dependencies
```bash
npm install
```

### Error: "Cannot find module './fod-calculator.js'"

**Solution:** Make sure all files are in the same folder
```bash
# List files to verify
dir  # Windows
ls   # Mac/Linux
```

### PDF not generating but no error

**Solution:** Check if file exists
```bash
dir landfill-gas-report.pdf
```

The file should be in the same folder as your scripts.

### Charts look wrong

**Solution:** Verify your data - check that:
- `startCollectionYear` is within your data range
- `degreeCollectionPc` is between 0-100
- `engineEfficiency` is between 0-1 (not 0-100)

---

## Next Steps

### Option A: Customize Your Analysis

Edit `test-enhanced.js`:
1. Change waste amounts
2. Adjust collection parameters
3. Try different scenarios
4. Run: `node test-enhanced.js`

### Option B: Build Web Interface

Once you're happy with the calculations, we can:
1. Create HTML input forms
2. Add interactive charts (Chart.js in browser)
3. Allow users to download PDF reports
4. Deploy to AWS S3

---

## Files Structure

```
Your Folder/
├── fod-calculator.js              # Original calculator
├── fod-calculator-enhanced.js     # NEW: Enhanced with energy
├── pdf-report-generator.js        # NEW: PDF generation
├── test-enhanced.js               # NEW: Test with PDF output
├── package.json                   # NEW: Dependencies
├── validation-tests.js            # Original tests
├── examples.js                    # Original examples
└── README.md                      # Documentation
```

---

## Ready to Test?

Run this command to generate your first PDF report:

```bash
npm install && node test-enhanced.js
```

Then open `landfill-gas-report.pdf` to see the results!

---

**Questions or issues? Just let me know!**
