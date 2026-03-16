# ANNUAL RESULTS TABLE - COLUMN EXPLANATIONS

## Table Columns Overview

The ANNUAL RESULTS table in the PDF report contains the following columns:

| Column | Unit | Meaning | Purpose |
|--------|------|---------|---------|
| **Year** | - | Calendar year | Timeline reference |
| **Waste** | tonnes | Waste deposited in that year | Input data |
| **LFG** | Nm³/h | Total landfill gas generated | Gross generation before collection |
| **Collect.** | Nm³/h | Collectable LFG (after collection efficiency) | What the collection system can capture |
| **Flared** | Nm³/h | LFG actually flared (after flare availability) | What goes to flare |
| **Power** | kW | Instantaneous power potential from collected gas | Engine capacity needed |
| **Blower** | kW | Blower power consumption (parasitic load) | Power used by gas collection system |
| **Energy** | MWh | Annual electricity production potential | Total energy output per year |
| **Credits** | tCO₂eq | Net carbon credits from flaring | Revenue from emissions reduction |

---

## Detailed Column Explanations

### 1. **LFG (Landfill Gas Generated)**
- **Formula:** Based on IPCC First-Order Decay model
- **What it means:** Total methane + CO2 generated in the landfill
- **Why important:** Shows gross gas generation potential
- **Typical range:** 0 to 4,000+ Nm³/h depending on waste volume

### 2. **Collect. (Collectable LFG)**
- **Formula:** `LFG × Collection Efficiency`
- **Collection Efficiency:** Typically 50-75% (in Georgia project: 50%)
- **What it means:** Amount of gas the collection system can actually capture
- **Why limited:** 
  - Not all gas reaches collection wells
  - Some escapes through cover cracks
  - Edge effects and uncovered areas
  - System inefficiencies

### 3. **Flared (Flared LFG)**
- **Formula:** `Collectable LFG × Flare Availability × Coverage`
- **Flare Availability:** Typically 95% (accounting for maintenance downtime)
- **Coverage:** Depends on flare sizing (typically 90-95%)
- **What it means:** Gas actually destroyed in flare
- **Why less than Collectable:**
  - Flare maintenance periods
  - Gas flow below flare minimum (can't operate efficiently)
  - Gas flow above flare maximum (excess capacity)

### 4. **Unflared (Previously shown, now removed)**
- **Formula:** `Collectable LFG - Flared LFG`
- **What it meant:** Gas collected but not flared
- **Why removed:** 
  - Confusing metric
  - Usually very small (<5-10% of collected gas)
  - Better shown in flare coverage percentage instead
- **Note:** This gas either:
  - Goes to engine (if energy generation enabled)
  - Gets vented (if outside flare operating range)

### 5. **Power (kW)**
- **Formula:** `(Collectable CH4 × LHV × Engine Efficiency × Availability) / Hours`
- **LHV:** Lower Heating Value of methane (≈35.8 MJ/Nm³)
- **Engine Efficiency:** 35% (typical for gas engines)
- **Engine Availability:** 75% (accounting for maintenance, 25% downtime)
- **What it means:** 
  - **Instantaneous power** the engine can produce
  - **Not** total energy (that's in Energy column)
- **Why important:** 
  - Determines engine size needed (kW capacity)
  - Shows power generation potential at any moment
  - Used for grid connection sizing
- **Example:** 
  - If Power = 2,000 kW
  - Means you need a 2 MW (2,000 kW) engine
  - This engine runs 24/7 (at 75% availability)
  - Producing varying amounts of energy throughout the year

### 6. **Blower (kW)**
- **Formula:** `P = (ΔP × Q × ρ) / (3600 × η) / 1000`
  - ΔP = Delta pressure (300 mbar for engine, 120 mbar for flare-only)
  - Q = Flow rate (Nm³/h)
  - ρ = Gas density (1.282 kg/m³)
  - η = Blower efficiency (0.8)
- **What it means:** Power consumed by blower to extract gas
- **Why important:** 
  - Parasitic load (uses electricity)
  - Reduces net electricity output
  - Causes grid emissions (if powered by grid)
- **Typical range:** 50-200 kW

### 7. **Energy (MWh)**
- **Formula:** `Power (kW) × Hours per year × Availability / 1000`
- **What it means:** **Total annual electricity production**
- **Why different from Power:**
  - Power = **instantaneous** capacity (kW)
  - Energy = **accumulated** over time (MWh/year)
- **Analogy:** 
  - Power is like speed (km/h)
  - Energy is like distance traveled (km)
- **Example:**
  - Power = 2,000 kW (engine capacity)
  - Running 75% of 8,760 hours/year = 6,570 hours
  - Energy = 2,000 kW × 6,570 hours = 13,140 MWh/year

### 8. **Credits (tCO₂eq)**
- **Formula:** 
  ```
  Gross Credits = (CH4 Destroyed × CH4 GWP) - (CO2 Emitted from combustion)
  Net Credits = Gross Credits - Blower Grid Emissions
  ```
- **CH4 GWP:** 28 for Georgia project (IPCC AR5)
- **What it means:** Carbon credits earned from destroying methane
- **Why valuable:**
  - Methane is 28× worse than CO2 for climate
  - Destroying it in flare prevents atmospheric release
  - Creates tradable carbon credits
- **Calculation details:**
  - Avoided emissions: CH4 destroyed × 28
  - Minus CO2 from combustion: CH4 destroyed × (44/16)
  - Minus blower grid emissions
  - Result: Net carbon credits

---

## Example Row Interpretation

**Year 2030:**
```
Year | Waste   | LFG    | Collect. | Flared | Power  | Blower | Energy | Credits
2030 | 500'000 | 3'500  | 1'750    | 1'663  | 2'200  | 150    | 14'454 | 85'000
```

**What this means:**
1. **500,000 tonnes** of waste deposited this year
2. **3,500 Nm³/h** of LFG generated total (from all waste ever deposited)
3. **1,750 Nm³/h** can be collected (50% efficiency)
4. **1,663 Nm³/h** actually flared (95% availability)
5. **2,200 kW** engine capacity needed
6. **150 kW** consumed by blower (parasitic load)
7. **14,454 MWh** electricity produced this year (net output)
8. **85,000 tonnes CO₂eq** carbon credits earned

**Financial perspective (example):**
- Electricity: 14,454 MWh × €80/MWh = €1,155,320/year
- Carbon credits: 85,000 t × €30/t = €2,550,000/year
- **Total revenue: €3,705,320/year**

---

## Why "Unflared" Column Was Removed

The "Unflared" column was confusing because:

1. **Not useful for decision-making:** 
   - Shows gas collected but not flared
   - Usually <5-10% of collected gas
   - Occurs when flow is outside flare operating range

2. **Better shown as percentage:**
   - "Flare Coverage: 95%" is clearer
   - Shown once in Flare System Configuration
   - Not needed in every row

3. **What happens to unflared gas:**
   - **If engine exists:** Goes to engine for electricity
   - **If no engine:** Gets vented (minimal amount)
   - **During startup:** Accumulates until flare can operate

4. **Replaced by Credits column:**
   - More valuable information
   - Shows economic benefit
   - Needed for project evaluation

---

## Flare System Configuration Section

This section (in FLARE SYSTEM) shows:

```
Recommended Flare Configuration:
  Primary Flare: 400 - 2,200 Nm³/h
  Total Capacity: 2,200 Nm³/h
  Average Coverage: 95.3%
```

**What this means:**
- **Primary Flare range:** 400-2,200 Nm³/h
  - Minimum: 400 Nm³/h (can't operate below this efficiently)
  - Maximum: 2,200 Nm³/h (capacity limit)
  - **Turndown ratio:** 1:5.5 (2200/400)

- **Total Capacity:** Sum of all flares (if multiple needed)

- **Average Coverage:** 95.3% of collected gas gets flared
  - Remaining 4.7% occurs when:
    - Flow < 400 Nm³/h (below minimum)
    - Flare maintenance (5% downtime already accounted for)
    - Early years when flow is very low

---

## Key Takeaways

1. **LFG Generated** = Total potential from landfill
2. **Collectable** = What you can actually capture (50%)
3. **Flared** = What you can actually destroy (95% of collectable)
4. **Power** = Engine size needed (kW **capacity**)
5. **Energy** = Annual electricity produced (MWh/**year**)
6. **Blower** = Parasitic load (reduces net output)
7. **Credits** = Revenue from methane destruction

**Most important for project evaluation:**
- **Energy (MWh):** Electricity sales revenue
- **Credits (tCO₂eq):** Carbon credit revenue
- **Power (kW):** Investment needed (engine size)

---

## Common Questions

**Q: Why is Collectable only 50% of LFG?**
A: Collection systems can't capture all gas due to cover imperfections, edge effects, and system limitations.

**Q: Why is Power in kW but Energy in MWh?**
A: Power is instantaneous capacity (like engine size), Energy is accumulated production over time.

**Q: Why do we need Blower column?**
A: Shows parasitic load - important for net electricity and grid emissions calculations.

**Q: What happened to Unflared column?**
A: Replaced by Credits column (more useful) and coverage percentage in Flare System section.

**Q: Why are Credits so valuable?**
A: Methane is 28× worse than CO2. Destroying it creates significant climate benefit worth money.
