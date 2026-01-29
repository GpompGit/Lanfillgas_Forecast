# PDF REPORT MODIFICATIONS FOR v2.3

## Overview

The PDF report needs to be reorganized to properly display the new engine availability and blower calculation parameters. This guide shows exactly where to add each new variable and how to reorganize existing sections.

---

## 📋 REQUIRED PDF SECTIONS (Reorganized)

### **SECTION 1: SITE PARAMETERS** (Existing, no changes)
```
Location Information:
  - Landfill Name
  - Location
  - Coordinates (lat, lon)
  - Mean Annual Temperature
  - Annual Precipitation
  - Climate Zone
  - MCF (Methane Correction Factor)
```

---

### **SECTION 2: COLLECTION SYSTEM** (Existing, no changes)
```
Gas Collection:
  - Collection Efficiency: XX%
  - Start Collection Year: YYYY
  - CH4 Fraction in LFG: XX%
```

---

### **SECTION 3: FLARE SYSTEM** ⚠️ **REORGANIZED**

**Current layout** (scattered parameters):
```
❌ OLD:
  - Some parameters here
  - Some in other sections
  - Inconsistent organization
```

**NEW layout** (consolidated):
```
✅ NEW:
Flare System Configuration:
  - Flare Availability: XX% ← Move here from wherever it was
  - Flare Combustion Efficiency: XX% ← Move here from wherever it was
  - Blower Delta Pressure (Flare Mode): XXX mbar ← NEW (only if energyGeneration = false)
  
Recommended Flare Configuration:
  - Number of Flares: X
  - Flare 1: XXX - XXXX Nm³/h
  - Flare 2: XXX - XXXX Nm³/h (if applicable)
  - Total Capacity: XXXX Nm³/h
  - Average Coverage: XX%
```

**Implementation:**
```javascript
// Around line 550 in PDF generator

doc.fontSize(11).text('FLARE SYSTEM', 30, yPos, { underline: true });
yPos += 20;

doc.fontSize(9);
doc.text(`Flare Availability: ${(projectInfo.flareAvailability * 100).toFixed(1)}%`, 35, yPos);
yPos += 15;

doc.text(`Flare Combustion Efficiency: ${(projectInfo.flareCombustionEfficiency * 100).toFixed(1)}%`, 35, yPos);
yPos += 15;

// Only show this if energy generation is disabled
if (!projectInfo.energyGenerationEnabled) {
    doc.text(`Blower Delta Pressure (Flare Mode): ${projectInfo.blowerDeltaPressure} mbar`, 35, yPos);
    yPos += 15;
}

// ... rest of flare configuration display
```

---

### **SECTION 4: ENERGY UTILIZATION** ⚠️ **NEW/ENHANCED**

**This is the main section for NEW parameters:**

```
✅ NEW SECTION:
Energy Generation System:
  - Energy Generation: YES / NO ← NEW
  - Engine Availability: XX% ← NEW
  - Engine Efficiency: XX% (existing)
  - Start Year Electricity Production: YYYY ← NEW
  - Blower Delta Pressure (Engine Mode): XXX mbar ← NEW (only if energyGeneration = true)
  - Grid Mix Grey Emissions: XXX g CO2eq/kWh ← NEW
  
Notes:
  - If "Energy Generation: NO" → show only relevant parameters
  - Blower Delta Pressure is auto-calculated (300 mbar for engine, 120 mbar for flare)
```

**Implementation:**
```javascript
// Add after Flare System section (around line 590)

doc.fontSize(11).text('ENERGY UTILIZATION', 30, yPos, { underline: true });
yPos += 20;

doc.fontSize(9);

// Energy Generation Status
const energyStatus = projectInfo.energyGenerationEnabled ? 'YES' : 'NO';
doc.text(`Energy Generation: ${energyStatus}`, 35, yPos);
yPos += 15;

if (projectInfo.energyGenerationEnabled) {
    // Show engine parameters only if energy generation is enabled
    
    doc.text(`Engine Availability: ${(projectInfo.engineAvailability * 100).toFixed(1)}%`, 35, yPos);
    yPos += 15;
    
    doc.text(`Engine Efficiency: ${results.metadata.engineEfficiency_pc.toFixed(1)}%`, 35, yPos);
    yPos += 15;
    
    doc.text(`Start Year Electricity Production: ${projectInfo.startYearElectricityProduction}`, 35, yPos);
    yPos += 15;
    
    doc.text(`Blower Delta Pressure (Engine Mode): ${projectInfo.blowerDeltaPressure} mbar`, 35, yPos);
    yPos += 15;
}

doc.text(`Grid Mix Grey Emissions: ${projectInfo.gridMixGreyEmissions} g CO2eq/kWh`, 35, yPos);
yPos += 25;

// Add explanation note
doc.fontSize(8).fillColor('#666666');
doc.text('Note: Engine availability represents operational uptime accounting for maintenance and downtime.', 35, yPos, {
    width: 520,
    align: 'left'
});
yPos += 20;

doc.text('Blower delta pressure is automatically calculated: 300 mbar for engine systems, 120 mbar for flare-only systems.', 35, yPos, {
    width: 520,
    align: 'left'
});
yPos += 25;

doc.fillColor('#000000');
doc.fontSize(9);
```

---

### **SECTION 5: ANNUAL RESULTS TABLE** ⚠️ **MODIFIED**

**Add new column for Blower Power:**

**Current columns:**
```
Year | Waste | LFG | Collectable | Flared | Unflared | Power | Energy
```

**NEW columns:**
```
Year | Waste | LFG | Collectable | Flared | Unflared | Power | Blower | Energy
                                                              ↑ NEW  
```

**Implementation:**
```javascript
// Around line 650 in PDF generator

// Define columns (add blower column)
const columns = [
    { header: 'Year', width: 50, key: 'year', format: (v) => v },
    { header: 'Waste\n(tonnes)', width: 70, key: 'waste_deposited_tonnes', format: (v) => formatNumber(v, 0) },
    { header: 'LFG\n(Nm³/h)', width: 65, key: 'lfg_generated_nm3h', format: (v) => formatNumber(v, 0) },
    { header: 'Collect.\n(Nm³/h)', width: 70, key: 'collectable_lfg_nm3h', format: (v) => formatNumber(v, 0) },
    { header: 'Flared\n(Nm³/h)', width: 65, key: 'flared_lfg_nm3h', format: (v) => formatNumber(v || 0, 0) },
    { header: 'Unflared\n(Nm³/h)', width: 70, key: 'unflared_lfg_nm3h', format: (v) => formatNumber(v || 0, 0) },
    { header: 'Power\n(kW)', width: 60, key: 'power_potential_kW', format: (v) => formatNumber(v, 0) },
    { header: 'Blower\n(kW)', width: 60, key: 'blower_power_kW', format: (v) => formatNumber(v, 1) },  // ← NEW
    { header: 'Energy\n(MWh)', width: 70, key: 'electricity_potential_kWh', format: (v) => formatNumber(v/1000, 0) }
];
```

---

### **SECTION 6: SUMMARY RESULTS** ⚠️ **MODIFIED**

**Add blower energy and emissions to summary:**

**Current summary:**
```
Total Methane Generated: XXX tonnes
Total Electricity: XXX MWh
Total Carbon Credits: XXX tonnes CO2eq
```

**NEW summary:**
```
Total Methane Generated: XXX tonnes
Total Electricity: XXX MWh ← (Now accounts for availability)
Total Blower Energy Consumption: XXX MWh ← NEW
Total Blower Grid Emissions: XXX tonnes CO2eq ← NEW
Gross Carbon Credits: XXX tonnes CO2eq ← RENAMED
Blower Emissions Deduction: XXX tonnes CO2eq ← NEW
Net Carbon Credits: XXX tonnes CO2eq ← NEW
```

**Implementation:**
```javascript
// Around line 200 in PDF generator

doc.fontSize(11).text('SUMMARY RESULTS', 30, yPos, { underline: true });
yPos += 20;

doc.fontSize(9);

// Methane
doc.text(`Total CH4 Generated: ${formatNumber(results.totals.total_ch4_tonnes, 0)} tonnes`, 35, yPos);
yPos += 15;

doc.text(`Total Collectable CH4: ${formatNumber(results.totals.total_collectable_ch4_tonnes, 0)} tonnes`, 35, yPos);
yPos += 20;

// Energy (with availability note)
doc.text(`Total Electricity Potential: ${formatNumber(results.totals.total_electricity_MWh, 0)} MWh`, 35, yPos);
yPos += 12;

doc.fontSize(8).fillColor('#666666');
doc.text(`(Includes ${results.metadata.engineAvailability_pc.toFixed(0)}% engine availability factor)`, 35, yPos);
yPos += 18;

doc.fontSize(9).fillColor('#000000');

// NEW: Blower consumption
doc.text(`Total Blower Energy Consumption: ${formatNumber(results.totals.total_blower_energy_kWh / 1000, 0)} MWh`, 35, yPos);
yPos += 15;

doc.text(`Total Blower Grid Emissions: ${formatNumber(results.totals.total_blower_emissions_tCO2eq, 0)} tonnes CO2eq`, 35, yPos);
yPos += 20;

// Carbon Credits (with breakdown)
if (results.carbonCredits) {
    doc.text(`Gross Carbon Credits: ${formatNumber(results.carbonCredits.totalGrossCredits, 0)} tonnes CO2eq`, 35, yPos);
    yPos += 15;
    
    doc.text(`Blower Emissions (Deducted): ${formatNumber(results.totals.total_blower_emissions_tCO2eq, 0)} tonnes CO2eq`, 35, yPos);
    yPos += 15;
    
    doc.fontSize(10).fillColor('#0066CC');
    doc.text(`Net Carbon Credits: ${formatNumber(results.carbonCredits.totalNetCredits, 0)} tonnes CO2eq`, 35, yPos);
    yPos += 20;
    
    doc.fontSize(9).fillColor('#000000');
}
```

---

### **SECTION 7: CARBON CREDITS DETAIL** ⚠️ **MODIFIED**

**Update carbon credits calculation to show deduction:**

**Current:**
```
Carbon Credits Calculation:
- CH4 Avoided: XXX tonnes CO2eq
- CO2 from Flaring: XXX tonnes CO2eq
- Net Credits: XXX tonnes CO2eq
```

**NEW:**
```
Carbon Credits Calculation:
- CH4 Avoided (from flaring): XXX tonnes CO2eq
- CO2 Emitted (from flaring): XXX tonnes CO2eq
- Gross Credits from Flaring: XXX tonnes CO2eq ← NEW line
- Blower Grid Emissions (deducted): XXX tonnes CO2eq ← NEW
- Net Carbon Credits: XXX tonnes CO2eq ← FINAL
```

**Implementation:**
```javascript
// In calculateCarbonCredits function (around line 240)

function calculateCarbonCredits(annualFlared, flareCombustionEfficiency = 0.99, totalBlowerEmissions = 0) {
    // ... existing calculation ...
    
    // Calculate gross credits (from flaring only)
    const totalGrossCredits = totalCredits;  // Rename for clarity
    
    // Deduct blower emissions to get net credits
    const totalNetCredits = totalGrossCredits - totalBlowerEmissions;
    
    return {
        totalGrossCredits: totalGrossCredits,  // NEW
        blowerEmissionsDeduction: totalBlowerEmissions,  // NEW
        totalNetCredits: totalNetCredits,  // MODIFIED
        avgAnnualCredits: totalNetCredits / annualCredits.length,
        annualCredits: annualCredits.map(c => ({
            ...c,
            gross_carbon_credits_tco2eq: c.net_carbon_credits_tco2eq,  // Before deduction
            blower_emissions_tco2eq: totalBlowerEmissions / annualCredits.length,  // Prorated
            net_carbon_credits_tco2eq: c.net_carbon_credits_tco2eq - (totalBlowerEmissions / annualCredits.length)
        }))
    };
}
```

---

## 🎨 VISUAL LAYOUT RECOMMENDATION

### Page 1: Project Information
```
┌─────────────────────────────────────┐
│ HEADER (Logo + Company Name)        │
├─────────────────────────────────────┤
│ SITE PARAMETERS                     │
│  - Location info                    │
│  - Climate zone                     │
│  - MCF                              │
├─────────────────────────────────────┤
│ COLLECTION SYSTEM                   │
│  - Collection efficiency            │
│  - Start year                       │
│  - CH4 fraction                     │
├─────────────────────────────────────┤
│ FLARE SYSTEM ← REORGANIZED          │
│  - Flare availability               │
│  - Combustion efficiency            │
│  - Blower ΔP (if flare-only)        │
│  - Configuration details            │
├─────────────────────────────────────┤
│ ENERGY UTILIZATION ← NEW/ENHANCED   │
│  - Energy generation: YES/NO        │
│  - Engine availability ← NEW        │
│  - Engine efficiency                │
│  - Start year elec. prod. ← NEW     │
│  - Blower ΔP (if engine) ← NEW      │
│  - Grid emissions ← NEW             │
├─────────────────────────────────────┤
│ SUMMARY RESULTS ← MODIFIED          │
│  - Total CH4                        │
│  - Total electricity (w/ avail.)    │
│  - Blower consumption ← NEW         │
│  - Blower emissions ← NEW           │
│  - Gross credits                    │
│  - Net credits ← MODIFIED           │
├─────────────────────────────────────┤
│ WASTE COMPOSITION TABLE             │
└─────────────────────────────────────┘
```

### Page 2: Charts
```
┌─────────────────────────────────────┐
│ LANDFILL GAS & WASTE CHART          │
│ (with flared gas line)              │
├─────────────────────────────────────┤
│ POWER & ENERGY CHART                │
│ (shows reduced output from avail.)  │
└─────────────────────────────────────┘
```

### Page 3+: Annual Results Table
```
┌────┬──────┬─────┬──────┬──────┬─────┬──────┬──────┬──────┐
│Year│Waste │ LFG │Coll. │Flare │Unfl.│Power │Blower│Energy│
│    │      │     │      │      │     │      │← NEW │      │
└────┴──────┴─────┴──────┴──────┴─────┴──────┴──────┴──────┘
```

---

## 📝 CHECKLIST FOR PDF MODIFICATIONS

### Reorganization Tasks:
- [ ] Move flare availability to Flare System section
- [ ] Move flare combustion efficiency to Flare System section
- [ ] Create new Energy Utilization section
- [ ] Add conditional blower ΔP display (different for engine vs flare)

### New Parameters to Add:
- [ ] Energy Generation (YES/NO toggle)
- [ ] Engine Availability (%)
- [ ] Start Year Electricity Production
- [ ] Blower Delta Pressure (in both sections, conditional)
- [ ] Grid Mix Grey Emissions (g CO2eq/kWh)

### Table Modifications:
- [ ] Add "Blower (kW)" column to annual results table
- [ ] Update table width calculations for new column

### Summary Modifications:
- [ ] Add note about engine availability on electricity line
- [ ] Add total blower energy consumption
- [ ] Add total blower grid emissions
- [ ] Rename "Total Credits" to "Gross Credits"
- [ ] Add "Blower Emissions (Deducted)" line
- [ ] Add "Net Carbon Credits" line

### Calculation Modifications:
- [ ] Update calculateCarbonCredits to accept blower emissions
- [ ] Deduct blower emissions from gross credits
- [ ] Return both gross and net credits
- [ ] Update annual credit records with deductions

---

## 🔧 FUNCTION SIGNATURE UPDATES

### In test file (test-enhanced-v2.3.js):

```javascript
// Pass blower emissions to carbon credits calculation
const carbonCredits = pdfGenerator.calculateCarbonCredits(
    results.annual_results, 
    flareCombustionEfficiency,
    results.totals.total_blower_emissions_tCO2eq  // ← NEW parameter
);
```

### In PDF generator (pdf-report-generator-v2.3.js):

```javascript
// Update function signature
function calculateCarbonCredits(annualFlared, flareCombustionEfficiency = 0.99, totalBlowerEmissions = 0) {
    // ... calculation ...
    
    const totalGrossCredits = totalCredits;
    const totalNetCredits = totalGrossCredits - totalBlowerEmissions;
    
    return {
        totalGrossCredits,      // NEW
        totalNetCredits,        // MODIFIED
        blowerEmissionsDeduction: totalBlowerEmissions,  // NEW
        avgAnnualCredits: totalNetCredits / annualCredits.length,
        annualCredits: // ... with gross and net per year
    };
}
```

### In PDF generation call:

```javascript
// Update projectInfo to include all new parameters
const projectInfo = {
    // ... existing ...
    energyGenerationEnabled: inputData.energySystem.energyGeneration,
    engineAvailability: inputData.energySystem.engineAvailability,
    startYearElectricityProduction: inputData.energySystem.startYearElectricityProduction,
    blowerDeltaPressure: results.metadata.blowerDeltaPressure_mbar,
    gridMixGreyEmissions: inputData.energySystem.gridMixGreyEmissions,
    flareAvailability: inputData.collectionSystem.flareAvailability,
    flareCombustionEfficiency: inputData.collectionSystem.flareCombustionEfficiency
};
```

---

## ⚠️ IMPORTANT NOTES

### Conditional Display:
- **Blower ΔP in Flare section:** Only show if `energyGeneration = false`
- **Blower ΔP in Energy section:** Only show if `energyGeneration = true`
- **Engine parameters:** Only show if `energyGeneration = true`
- **Grid emissions:** Always show (blower runs regardless)

### Value Sources:
- `projectInfo.energyGenerationEnabled` - from input
- `projectInfo.engineAvailability` - from input
- `projectInfo.startYearElectricityProduction` - from input
- `projectInfo.blowerDeltaPressure` - from results.metadata (calculated)
- `projectInfo.gridMixGreyEmissions` - from input
- `results.totals.total_blower_energy_kWh` - from calculation
- `results.totals.total_blower_emissions_tCO2eq` - from calculation

### Error Prevention:
- Always check if `energyGenerationEnabled` exists before using
- Provide defaults for optional parameters
- Handle `undefined` gracefully in display logic
- Validate blower emissions is not negative

---

## 🎯 EXPECTED OUTPUT

### For Engine Project (energyGeneration = true):

```
ENERGY UTILIZATION
  Energy Generation: YES
  Engine Availability: 75.0%
  Engine Efficiency: 35.0%
  Start Year Electricity Production: 2028
  Blower Delta Pressure (Engine Mode): 300 mbar
  Grid Mix Grey Emissions: 135 g CO2eq/kWh

SUMMARY RESULTS
  Total Electricity Potential: 30,145 MWh
    (Includes 75% engine availability factor)
  Total Blower Energy Consumption: 3,245 MWh
  Total Blower Grid Emissions: 438 tonnes CO2eq
  Gross Carbon Credits: 3,300,000 tonnes CO2eq
  Blower Emissions (Deducted): 438 tonnes CO2eq
  Net Carbon Credits: 3,299,562 tonnes CO2eq
```

### For Flare-Only Project (energyGeneration = false):

```
FLARE SYSTEM
  Flare Availability: 95.0%
  Flare Combustion Efficiency: 99.0%
  Blower Delta Pressure (Flare Mode): 120 mbar

ENERGY UTILIZATION
  Energy Generation: NO
  Grid Mix Grey Emissions: 135 g CO2eq/kWh

SUMMARY RESULTS
  Total Electricity Potential: 0 MWh
  Total Blower Energy Consumption: 1,298 MWh
  Total Blower Grid Emissions: 175 tonnes CO2eq
  Gross Carbon Credits: 3,300,000 tonnes CO2eq
  Blower Emissions (Deducted): 175 tonnes CO2eq
  Net Carbon Credits: 3,299,825 tonnes CO2eq
```

---

## ✅ VERIFICATION CHECKLIST

After making modifications, verify:

- [ ] All new parameters display correctly
- [ ] Conditional display works (engine vs flare-only)
- [ ] Blower ΔP shows correct value for mode
- [ ] Table includes blower column
- [ ] Summary shows gross and net credits
- [ ] Blower emissions properly deducted
- [ ] Layout fits on pages without overflow
- [ ] Numbers format correctly (Swiss format)
- [ ] All units are correct (kW, MWh, mbar, g/kWh)
- [ ] Formulas in notes are accurate

---

**This guide provides complete specification for updating the PDF report to v2.3!** 📄
