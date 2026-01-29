# NEW FEATURES v2.3 - ENGINE AVAILABILITY & BLOWER CALCULATIONS

## Overview

Version 2.3 adds comprehensive energy system modeling with engine availability, blower parasitic load calculations, and grid emissions accounting. These enhancements provide more realistic energy production forecasts and accurate carbon credit calculations.

---

## 🆕 NEW VARIABLES

### 1. **Engine Availability** (`engineAvailability`)
- **Type:** Number (0-1 as fraction)
- **Default:** 0.75 (75%)
- **Purpose:** Accounts for engine downtime (maintenance, failures, shutdowns)
- **Location:** `energySystem.engineAvailability`
- **Impact:** Multiplies annual electricity production by availability factor

**Formula:**
```
Actual Electricity (kWh) = Potential Electricity × Engine Availability
```

**Example:**
```javascript
energySystem: {
    engineAvailability: 0.75  // 75% availability = 6,570 hours/year
}
```

**Typical Values:**
- New engines, good maintenance: 85-90%
- Average operation: 75-80%
- Older systems: 65-75%
- Poor maintenance: <65%

---

### 2. **Start Year Electricity Production** (`startYearElectricityProduction`)
- **Type:** Integer (year)
- **Default:** Same as `startCollectionYear`
- **Purpose:** Delays electricity production (e.g., infrastructure construction time)
- **Location:** `energySystem.startYearElectricityProduction`
- **Impact:** Sets electricity to 0 before this year, regardless of gas availability

**Example:**
```javascript
collectionSystem: {
    startCollectionYear: 2026  // Gas collection begins
},
energySystem: {
    startYearElectricityProduction: 2028  // Electricity starts 2 years later
}
```

**Use Cases:**
- Engine installation takes 1-2 years after gas collection
- Phased project development
- Grid connection delays
- Permitting timeline

---

### 3. **Energy Generation Toggle** (`energyGeneration`)
- **Type:** Boolean
- **Default:** `true`
- **Purpose:** Enable/disable all energy generation calculations
- **Location:** `energySystem.energyGeneration`
- **Impact:** 
  - If `false`: All electricity = 0, blower ΔP = 120 mbar
  - If `true`: Normal calculations, blower ΔP = 300 mbar

**Example:**
```javascript
energySystem: {
    energyGeneration: true   // Enable energy calculations
}
```

**When to Use:**
- Flare-only projects (no engine): set to `false`
- Engine projects: set to `true`
- Scenario comparison: run both and compare results

---

### 4. **Blower Delta Pressure** (`blowerDeltaPressure`)
- **Type:** Number (mbar)
- **Calculated Automatically**
- **Values:**
  - 300 mbar if `energyGeneration = true`
  - 120 mbar if `energyGeneration = false`
- **Purpose:** Different pressure requirements for engine vs. flare-only systems
- **Impact:** Determines blower power consumption

**Why Different Values?**
- **Engine systems (300 mbar):** Higher pressure to overcome engine + piping resistance
- **Flare-only (120 mbar):** Lower pressure, just piping + flare resistance

**Note:** This is AUTO-CALCULATED based on `energyGeneration` setting

---

### 5. **Blower Installed Power** (Calculated)
- **Type:** Number (kW)
- **Calculated:** Using pressure, flow, density, efficiency
- **Purpose:** Parasitic load for gas extraction system
- **Formula:**

```
P (kW) = (ΔP × 100 × Q × ρ / 3600 / η) / 1000

Where:
  ΔP = Delta pressure (mbar)
  Q = Flow rate (Nm³/h)
  ρ = Gas density = 1.282 kg/m³ (constant)
  η = Blower efficiency = 0.8 (constant)
```

**Example Calculation:**
```
Given:
  ΔP = 300 mbar
  Q = 1000 Nm³/h
  ρ = 1.282 kg/m³
  η = 0.8

P = (300 × 100 × 1000 × 1.282 / 3600 / 0.8) / 1000
P = (300 × 100 × 1000 × 1.282) / (3600 × 0.8 × 1000)
P = 38,460,000 / 2,880,000
P = 13.35 kW
```

---

### 6. **Grid Mix Grey Emissions** (`gridMixGreyEmissions`)
- **Type:** Number (g CO2eq/kWh)
- **Default:** 0 (must be specified in test file)
- **Example:** 135 g CO2eq/kWh for Georgia
- **Purpose:** Calculate CO2 emissions from blower electricity consumption
- **Location:** `energySystem.gridMixGreyEmissions`
- **Impact:** Deducted from gross carbon credits

**Formula:**
```
Blower Emissions (tonnes CO2eq) = Blower Energy (kWh) × Grid Mix (g/kWh) / 1,000,000
```

**Example:**
```javascript
energySystem: {
    gridMixGreyEmissions: 135  // Georgia grid mix
}

// If blower uses 500,000 kWh/year:
Emissions = 500,000 × 135 / 1,000,000
         = 67.5 tonnes CO2eq/year
```

**Country Examples (g CO2eq/kWh):**
- Iceland: ~20 (hydro/geothermal)
- France: ~60 (nuclear)
- UK: ~230
- Germany: ~340
- Poland: ~650 (coal)
- Georgia: ~135 (mix)

**Source:** IEA, national grid operators

---

## 📊 HOW NEW VARIABLES AFFECT CALCULATIONS

### Energy Production

**OLD (v2.2):**
```
Electricity (kWh) = Energy Potential × Engine Efficiency
```

**NEW (v2.3):**
```
Electricity (kWh) = Energy Potential × Engine Efficiency × Engine Availability

Conditions:
- If energyGeneration = false → Electricity = 0
- If year < startYearElectricityProduction → Electricity = 0
```

---

### Blower Power

**NEW in v2.3:**
```
ΔP = 300 mbar (if energyGeneration = true)
ΔP = 120 mbar (if energyGeneration = false)

Blower Power (kW) = (ΔP × 100 × Flow × 1.282 / 3600 / 0.8) / 1000

Annual Energy (kWh) = Blower Power (kW) × 8760 hours
```

---

### Carbon Credits

**OLD (v2.2):**
```
Net Credits = Avoided CH4 Emissions - Flare CO2 Emissions
```

**NEW (v2.3):**
```
Gross Credits = Avoided CH4 Emissions - Flare CO2 Emissions
Blower Emissions = Blower Energy × Grid Mix / 1,000,000
Net Credits = Gross Credits - Blower Emissions
```

**Impact:** More conservative, realistic credit calculation

---

## 💡 PRACTICAL EXAMPLES

### Example 1: Engine Project with 2-Year Delay

```javascript
collectionSystem: {
    startCollectionYear: 2026
},
energySystem: {
    energyGeneration: true,
    engineAvailability: 0.75,
    startYearElectricityProduction: 2028,  // 2-year delay
    gridMixGreyEmissions: 135
}
```

**Result:**
- 2026-2027: Gas collected, flared (no electricity)
- 2028+: Electricity generation begins
- Blower ΔP = 300 mbar (all years)
- Blower emissions deducted from credits

---

### Example 2: Flare-Only Project (No Engine)

```javascript
collectionSystem: {
    startCollectionYear: 2026
},
energySystem: {
    energyGeneration: false,  // No engine
    gridMixGreyEmissions: 135
}
```

**Result:**
- All years: Gas collected, flared (no electricity)
- Electricity = 0 (all years)
- Blower ΔP = 120 mbar (lower pressure)
- Lower blower power consumption
- Credits from flaring only

---

### Example 3: High-Availability Engine

```javascript
energySystem: {
    energyGeneration: true,
    engineAvailability: 0.90,  // Excellent availability
    startYearElectricityProduction: 2026,
    gridMixGreyEmissions: 60  // Clean grid (France)
}
```

**Result:**
- Higher electricity production (90% vs 75%)
- Lower grid emissions (60 vs 135 g/kWh)
- Higher net carbon credits

---

## 🎯 COMPARISON: v2.2 vs v2.3

### Sample Calculation (1000 Nm³/h LFG, 50% CH4)

**v2.2 Results:**
```
Electricity Potential: 1,535 MWh/year
Net Carbon Credits: 10,000 tonnes CO2eq/year
```

**v2.3 Results (75% availability, 135 g/kWh grid):**
```
Electricity Potential: 1,535 MWh/year (unchanged)
Actual Electricity: 1,151 MWh/year (× 0.75 availability)
Blower Energy: 117 MWh/year (at 300 mbar)
Blower Emissions: 15.8 tonnes CO2eq/year (117 MWh × 135 g/kWh)
Net Carbon Credits: 9,984 tonnes CO2eq/year (10,000 - 16)
```

**Changes:**
- ✓ More realistic electricity (25% reduction for downtime)
- ✓ Blower parasitic load accounted
- ✓ Slightly lower net credits (more conservative)

---

## 📈 IMPACT ON GORI LANDFILL

### Previous (v2.2):
```
Total Electricity: ~40,000 MWh
Carbon Credits: ~3,300,000 tonnes CO2eq
```

### New (v2.3):
```
Total Electricity: ~30,000 MWh (75% availability)
Blower Consumption: ~3,000 MWh
Blower Emissions: ~400 tonnes CO2eq (135 g/kWh)
Net Carbon Credits: ~3,299,600 tonnes CO2eq
```

**Difference:**
- Electricity: -25% (realistic for availability)
- Credits: -0.01% (minimal impact from blower)
- More conservative and defensible estimates

---

## 🔧 IMPLEMENTATION IN CODE

### Calculator (fod-calculator-enhanced-v2.3.js)

**New Constants:**
```javascript
BLOWER_GAS_DENSITY_KG_M3: 1.282
BLOWER_EFFICIENCY: 0.8
DEFAULT_ENGINE_AVAILABILITY: 0.75
```

**New Function:**
```javascript
calculateBlowerPower(deltaPressureMbar, flowRateNm3h, density, efficiency)
```

**Enhanced Calculation:**
```javascript
// Auto-determine blower pressure
const blowerDeltaPressure = energyGenerationEnabled ? 300 : 120;

// Calculate blower power
const blowerPower_kW = calculateBlowerPower(
    blowerDeltaPressure, 
    collectable_lfg_nm3h
);

// Apply availability to electricity
const electricityPotential_kWh = isProducingElectricity
    ? (energyPotential_MJ / 3.6) * engineEfficiency * engineAvailability
    : 0;

// Calculate grid emissions
const blowerGridEmissions_tCO2eq = (blowerEnergy_kWh * gridMixGreyEmissions) / 1000000;
```

---

### PDF Report (pdf-report-generator-v2.3.js)

**New Sections:**

1. **Flare System Parameters** (reorganized):
   - Flare Availability
   - Flare Combustion Efficiency
   - Blower Delta Pressure (for flare)

2. **Energy Utilization Parameters** (enhanced):
   - Energy Generation: Yes/No
   - Engine Availability
   - Engine Efficiency
   - Start Year Electricity Production
   - Blower Delta Pressure
   - Grid Mix Grey Emissions

3. **Annual Results Table** (new column):
   - Blower Power (kW)

4. **Carbon Credits** (enhanced):
   - Gross Credits
   - Blower Emissions (deduction)
   - Net Credits

---

## 📝 VALIDATION

### Test Cases

**1. Engine ON vs OFF:**
```javascript
// Test 1: Energy generation enabled
energySystem: { energyGeneration: true }
→ Electricity > 0, Blower ΔP = 300 mbar

// Test 2: Energy generation disabled
energySystem: { energyGeneration: false }
→ Electricity = 0, Blower ΔP = 120 mbar
```

**2. Availability Impact:**
```javascript
// Test 1: 100% availability (theoretical)
engineAvailability: 1.0
→ Maximum electricity

// Test 2: 75% availability (realistic)
engineAvailability: 0.75
→ 75% of maximum

// Test 3: 50% availability (poor)
engineAvailability: 0.50
→ 50% of maximum
```

**3. Production Delay:**
```javascript
startCollectionYear: 2026
startYearElectricityProduction: 2028

→ 2026-2027: Electricity = 0
→ 2028+: Electricity > 0
```

---

## ⚠️ IMPORTANT NOTES

### 1. **Blower Pressure is Auto-Calculated**
- Don't manually set `blowerDeltaPressure`
- It's determined by `energyGeneration` setting
- 300 mbar (engine) or 120 mbar (flare-only)

### 2. **Grid Mix Must Be Specified**
- No default value in code (set to 0)
- Must specify in test file
- Use country-specific or regional values
- Source from IEA or grid operator

### 3. **Engine Availability vs Flare Availability**
- **Engine:** Typical 75% (more complex equipment)
- **Flare:** Typical 95% (simpler, more reliable)
- Different parameters, different purposes

### 4. **Energy Generation Toggle**
- If `false`: Engine calculations disabled entirely
- Blower still runs (at lower pressure)
- Use for flare-only scenarios

### 5. **Start Year Flexibility**
- `startCollectionYear` ≠ `startYearElectricityProduction`
- Allows modeling construction/commissioning delays
- Realistic project timelines

---

## 🎓 BEST PRACTICES

### For Carbon Credit Projects:
```javascript
energySystem: {
    energyGeneration: true,
    engineAvailability: 0.70,  // Conservative
    gridMixGreyEmissions: [use regional value]
}
```

### For Feasibility Studies:
```javascript
energySystem: {
    energyGeneration: true,
    engineAvailability: 0.75,  // Realistic
    gridMixGreyEmissions: [use national average]
}
```

### For Flare-Only:
```javascript
energySystem: {
    energyGeneration: false,  // Disable engine
    gridMixGreyEmissions: [still needed for blower]
}
```

---

## 📚 FORMULAS REFERENCE

### Blower Power Formula
```
P_blower (kW) = (ΔP_mbar × 100 × Q_Nm3/h × ρ_kg/m3 / 3600 / η_blower) / 1000

Constants:
  ρ = 1.282 kg/m³ (LFG density at standard conditions)
  η = 0.8 (blower efficiency)
  ΔP = 300 mbar (engine) or 120 mbar (flare)
```

### Electricity Production Formula
```
E_actual (kWh/year) = E_potential (MJ/year) / 3.6 × η_engine × A_engine

Where:
  E_potential = Q_CH4 (Nm³/h) × LHV_CH4 (MJ/Nm³) × 8760 h/year
  η_engine = Engine electrical efficiency
  A_engine = Engine availability factor
```

### Grid Emissions Formula
```
Emissions_blower (tonnes CO2eq/year) = E_blower (kWh/year) × Grid_Mix (g/kWh) / 1,000,000
```

### Net Carbon Credits Formula
```
Credits_net = Credits_gross - Emissions_blower

Where:
  Credits_gross = CH4_avoided × 25 - CO2_flare
  Emissions_blower = Blower_Energy × Grid_Mix / 1,000,000
```

---

## 🚀 NEXT STEPS

1. **Test with your data:**
   ```bash
   node test-enhanced-v2.3.js
   ```

2. **Review PDF report:**
   - Check new parameters are displayed correctly
   - Verify blower power calculations
   - Confirm carbon credit deductions

3. **Adjust parameters:**
   - Fine-tune engine availability based on vendor specs
   - Use accurate grid mix for your region
   - Set realistic start year for electricity

4. **Compare scenarios:**
   - Run with `energyGeneration: true` vs `false`
   - Test different availability factors
   - Evaluate grid mix sensitivity

---

## ✅ CHECKLIST

Before running calculations:
- [ ] Set `engineAvailability` (typical 0.70-0.85)
- [ ] Set `startYearElectricityProduction` (realistic timeline)
- [ ] Set `energyGeneration` (true for engine, false for flare-only)
- [ ] Set `gridMixGreyEmissions` (country/region specific)
- [ ] Verify blower pressure is auto-calculated (don't set manually)
- [ ] Review flare availability separately (typical 0.95)

After calculations:
- [ ] Check electricity is reduced by availability factor
- [ ] Verify blower power scales with gas flow
- [ ] Confirm grid emissions are deducted from credits
- [ ] Review PDF shows all new parameters
- [ ] Validate results make sense (sanity check)

---

**Version 2.3 provides the most accurate and conservative modeling for landfill gas projects!** 🎯
