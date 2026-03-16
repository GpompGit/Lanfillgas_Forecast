# LANDFILL GAS CALCULATOR v2.1 - Complete Guide

## What's New in Version 2.1

### ✅ Major Enhancements:

1. **Flare Optimization Algorithm**
   - Automatic sizing based on 1:5 turndown ratio
   - Recommends 1-3 flares for optimal coverage
   - Accounts for declining gas production
   - Maximizes gas capture efficiency

2. **Carbon Credits from Flaring**
   - Calculates CO₂eq credits from destroyed CH₄
   - Annual and cumulative credit tracking
   - 99% flare destruction efficiency assumed
   - GWP-based calculations (CH₄ = 25, CO₂ = 1)

3. **Enhanced PDF Report**
   - Company branding (TrustVal logo & name)
   - Landfill details (name, coordinates, precipitation)
   - Flare configuration recommendations
   - Professional disclaimer
   - Flared gas in charts and tables

4. **Additional Data Column**
   - "Flared Amount of Gas" (Nm³/h)
   - Shows what's actually burned in flares
   - Separate from total collectable gas

---

## Installation

### Download New Files

You need these **3 NEW/UPDATED** files (download from outputs):

1. `pdf-report-generator-v2.js` (NEW - replaces pdf-report-generator.js)
2. `test-enhanced-v2.js` (NEW - updated test file)
3. `FLARE_OPTIMIZATION_GUIDE.md` (THIS FILE)

### File Structure

```
Your Folder/
├── fod-calculator.js                  # Original calculator
├── fod-calculator-enhanced.js         # Enhanced calculator (v2.0)
├── pdf-report-generator-v2.js         # NEW: v2.1 PDF generator
├── test-enhanced-v2.js                # NEW: v2.1 test file
├── package.json                       # Dependencies
├── trustval-logo.png                  # OPTIONAL: Your logo
└── ... (other files)
```

### Dependencies (Same as Before)

```bash
npm install
```

No new dependencies needed!

---

## Quick Start

### Run the Test

```bash
node test-enhanced-v2.js
```

**Output:**
- Console shows all results including flare configuration
- `landfill-gas-report-v2.pdf` is created
- Open PDF to see complete analysis

---

## Flare Optimization Explained

### The Challenge

Landfill gas production:
- **Rises** as waste decomposes (peak after 5-10 years)
- **Falls** over time (exponential decay)

Traditional approach:
- Size flare for peak → **Oversized** for 80% of project life
- Size flare for average → **Undersized** at peak (loses gas)

### Our Solution: Smart Multi-Flare System

**Key Principles:**

1. **1:5 Turndown Ratio**
   - Flare can operate from 20% to 100% of max capacity
   - Example: 500 Nm³/h flare works from 100-500 Nm³/h
   - Below 100 Nm³/h → flare cannot operate efficiently

2. **Optimize for 85% of Peak**
   - Primary flare sized for 85% of peak (not 100%)
   - Captures most gas without extreme oversizing
   - Remains useful throughout project life

3. **Add Secondary Flares as Needed**
   - Secondary flare for peak period (if needed)
   - Tertiary flare for tail period (if needed)
   - Maximum 3 flares total

### Example Calculation

**Scenario:**
- Peak collectable gas: 2,000 Nm³/h
- Early years: 300-500 Nm³/h
- Late years: 50-200 Nm³/h

**Algorithm Decision:**

**Option 1: Single Flare**
```
Primary Flare: 1,700 Nm³/h (85% of peak)
  Range: 340 - 1,700 Nm³/h (1:5 ratio)
  
Problem: Can't handle full peak (2,000 Nm³/h)
         Loses ~300 Nm³/h at peak
```

**Option 2: Two Flares (RECOMMENDED)**
```
Primary Flare: 1,700 Nm³/h
  Range: 340 - 1,700 Nm³/h
  
Secondary Flare: 400 Nm³/h
  Range: 80 - 400 Nm³/h
  Install when gas > 1,700 Nm³/h
  
Result: Handles 2,100 Nm³/h total
        Captures >95% of gas over project life
```

**Option 3: Three Flares (If Needed)**
```
Primary: 1,700 Nm³/h (340-1,700)
Secondary: 400 Nm³/h (80-400)
Tertiary: 100 Nm³/h (20-100)  ← For tail period

Result: Handles declining production
        Operates efficiently even at 50 Nm³/h
```

---

## Carbon Credits Calculation

### How It Works

**Flaring converts CH₄ to CO₂:**
```
CH₄ + 2O₂ → CO₂ + 2H₂O
```

**Global Warming Potential (GWP):**
- CH₄ = 25 times worse than CO₂ (100-year horizon)
- CO₂ = 1 (baseline)

**Carbon Credit Formula:**
```
Credits (tCO₂eq) = CH₄_flared × Efficiency × (GWP_CH4 - GWP_CO2)
                 = CH₄_flared × 0.99 × (25 - 1)
                 = CH₄_flared × 23.76
```

**Example:**
- Flared CH₄: 1,000 tonnes/year
- Credits: 1,000 × 23.76 = **23,760 tCO₂eq/year**
- At $25/tCO₂eq = **$594,000/year revenue**

### What's Included

✅ CH₄ destroyed by flaring (99% efficiency)
✅ Avoided CH₄ emissions (25× GWP)
❌ Minus CO₂ emitted from combustion
= **Net carbon credits**

---

## PDF Report Structure (v2.1)

### Page 1: Title & Summary
- **TrustVal branding** (logo + company name)
- **Landfill Information:**
  - Name
  - Coordinates (latitude, longitude)
  - Location
  - Annual precipitation (mm/year)
  - Report date
- **Site Parameters**
- **Summary Results:**
  - Generated gas
  - Collectable gas
  - **Flare configuration** ← NEW
  - **Carbon credits** ← NEW
  - Energy potential

### Page 2: Flare Optimization Details (NEW)
- Optimization methodology
- Recommended flare configuration (1-3 flares)
- Each flare specifications:
  - Maximum capacity
  - Minimum capacity
  - Operating range
  - Turndown ratio
  - Installation year
- Performance summary

### Page 3: Chart 1 - Gas vs Waste
**Enhanced with 4 datasets:**
1. Generated LFG (gray dashed line)
2. Collectable LFG (cyan filled area)
3. **Flared LFG** (red filled area) ← NEW
4. Waste Input (orange bars)

### Page 4: Chart 2 - Power vs Energy
(Same as before)

### Page 5+: Data Table
**9 columns (added 1 new):**
1. Year
2. Waste (Mto)
3. Generated LFG (Nm³/h)
4. Collectable LFG (Nm³/h)
5. **Flared LFG (Nm³/h)** ← NEW
6. Cumulative Gas (million Nm³)
7. Power (kW)
8. Energy (GWh)
9. **Carbon Credits (tCO₂eq)** ← NEW

### Last Page: Disclaimer
**Professional disclaimer text:**
"Simulation done by TrustVal GmbH. This gas production forecast is an estimate based on available data and standard modelling assumptions. Actual landfill gas generation may vary, and the results must be verified and refined through on-site sampling and gas extraction pumping trials. Accordingly, no liability is accepted for decisions made solely on the basis of this preliminary forecast."

**Footer:**
- TrustVal GmbH
- Report generation timestamp
- IPCC reference

---

## Adding Your Logo

### Option 1: Provide Logo File

1. Save your logo as `trustval-logo.png` in the project folder
2. Supported formats: PNG, JPG
3. Recommended size: 300x100 pixels (or similar ratio)
4. The script will automatically include it

### Option 2: No Logo

- Script works without logo
- Just shows "TrustVal" text header
- No errors if logo file missing

### In test-enhanced-v2.js:

```javascript
const logoPath = './trustval-logo.png';  // Path to your logo
// OR
const logoPath = null;  // No logo
```

---

## Project Information Setup

### In test-enhanced-v2.js, edit this section:

```javascript
const projectInfo = {
    landfillName: 'Your Landfill Name Here',
    location: 'City, Country',
    coordinates: {
        latitude: 46.9479,    // Your latitude
        longitude: 7.4474     // Your longitude
    },
    annualPrecipitation: 1100,  // mm/year
    author: 'TrustVal GmbH'
};
```

---

## Understanding the Output

### Console Output

```
[FLARE SYSTEM OPTIMIZATION]
  Number of Flares: 2
  Total Flare Capacity: 2,100 Nm³/h
  Average Flare Coverage: 96.3% of collectable gas
  Peak Gas Flow: 2,456.82 Nm³/h

  Flare Configuration:
  1. Primary Flare:
     Capacity Range: 380 - 1,900 Nm³/h
     Turndown Ratio: 1:5
     Installation Year: 2025
     
  2. Secondary Flare:
     Capacity Range: 50 - 250 Nm³/h
     Turndown Ratio: 1:5
     Installation Year: 2028

[CARBON CREDITS FROM FLARING]
  Total Carbon Credits: 458,234 tCO₂eq
  Average Annual Credits: 18,329 tCO₂eq/year
```

### What This Means

**Flare Coverage 96.3%:**
- 96.3% of collectable gas will be flared
- 3.7% is lost (when gas < minimum flare capacity)

**Total Capacity 2,100 Nm³/h:**
- Sum of all flare maximum capacities
- Handles peak and decline periods

**Installation Years:**
- Install flares when needed
- Staggered installation reduces upfront cost

**Carbon Credits:**
- Total over project life: 458,234 tCO₂eq
- At $25/tCO₂eq = **$11.5 million revenue**
- At $15/tCO₂eq = **$6.9 million revenue**

---

## Customization Options

### Change Target Flare Coverage

Default is 95%. To change:

```javascript
// In test-enhanced-v2.js, after running calculation:
const flareConfig = pdfGenerator.optimizeFlareConfiguration(
    results.annual_results, 
    0.90  // Change to 90% coverage (or any value 0.8-0.99)
);
```

### Force Specific Number of Flares

The algorithm decides automatically, but you can override:

```javascript
// Example: Force 3 flares (modify pdf-report-generator-v2.js)
// Not recommended - let algorithm optimize
```

### Adjust Turndown Ratio

Default is 1:5. For different flares:

```javascript
// In pdf-report-generator-v2.js, line ~45:
const primaryFlareMin = primaryFlareMax / 5;  // Change 5 to your ratio
```

Typical turndown ratios:
- Basic flares: 1:3
- Standard flares: 1:5 ← **Default**
- High-performance: 1:10

---

## Comparison: v2.0 vs v2.1

| Feature | v2.0 | v2.1 |
|---------|------|------|
| Collection efficiency | ✅ | ✅ |
| Power & energy | ✅ | ✅ |
| Cumulative values | ✅ | ✅ |
| PDF reports | ✅ | ✅ |
| **Flare optimization** | ❌ | ✅ **NEW** |
| **Flared gas tracking** | ❌ | ✅ **NEW** |
| **Carbon credits** | ❌ | ✅ **NEW** |
| **Company branding** | ❌ | ✅ **NEW** |
| **Landfill details** | ❌ | ✅ **NEW** |
| **Professional disclaimer** | ❌ | ✅ **NEW** |

---

## Typical Results

### Small Landfill (50,000 t/year)
- Peak gas: ~600 Nm³/h
- **Recommended:** 1 flare (500 Nm³/h)
- Coverage: ~92%
- Carbon credits: ~150,000 tCO₂eq total

### Medium Landfill (100,000 t/year)
- Peak gas: ~1,200 Nm³/h
- **Recommended:** 1-2 flares (1,000 + 300 Nm³/h)
- Coverage: ~95%
- Carbon credits: ~300,000 tCO₂eq total

### Large Landfill (200,000 t/year)
- Peak gas: ~2,400 Nm³/h
- **Recommended:** 2 flares (1,900 + 600 Nm³/h)
- Coverage: ~96%
- Carbon credits: ~600,000 tCO₂eq total

---

## Economic Analysis

### Revenue Streams

**1. Carbon Credits**
```
Revenue = Total_Credits × Credit_Price
Example: 458,234 tCO₂eq × $20/t = $9,164,680
```

**2. Electricity Sales**
```
Revenue = Total_Energy_GWh × 1,000 × Price_per_MWh
Example: 45.3 GWh × 1,000 × $80/MWh = $3,624,000
```

**3. Total Project Revenue**
```
Total = Carbon_Credits + Electricity
Example: $9.2M + $3.6M = $12.8M
```

### Capital Costs (Estimate)

**Flare System:**
- Primary flare: $150,000 - $300,000
- Secondary flare: $100,000 - $200,000
- Installation: $50,000 - $100,000
- **Total:** ~$300,000 - $600,000

**Gas Collection:**
- Wells & piping: $500,000 - $1,500,000
- Blowers: $100,000 - $200,000

**Generation (if applicable):**
- Gas engines: $1,000 - $1,500 per kW
- For 500 kW: $500,000 - $750,000

---

## Troubleshooting

### "No flares recommended"

**Cause:** Collection doesn't start or gas is too low

**Solution:** Check `startCollectionYear` and `degreeCollectionPc`

### "Coverage is only 70%"

**Cause:** Gas flow varies too much for turndown ratio

**Solution:** Algorithm will suggest 2-3 flares automatically

### "Too many flares (>3)"

**Cause:** Algorithm limited to max 3 flares

**Solution:** This is by design - more than 3 is impractical

### PDF missing flare details

**Cause:** Flare optimization not run before PDF generation

**Solution:** Ensure you call `optimizeFlareConfiguration()` before PDF

---

## Next Steps

### Immediate
1. Download 3 new files
2. Run `node test-enhanced-v2.js`
3. Review generated PDF
4. Verify flare recommendations

### Customize
1. Add your landfill details
2. Add your company logo
3. Adjust waste amounts
4. Try different scenarios

### Advanced
1. Compare different collection efficiencies
2. Evaluate economic feasibility
3. Generate reports for multiple sites
4. Build web interface (coming next)

---

## Support

**Common Questions:**

**Q: Why not size flare for 100% of peak?**
A: Would be oversized for most of project life. 85% captures most gas while staying practical.

**Q: Can I have just 1 flare?**
A: Yes! For smaller sites, algorithm often recommends single flare.

**Q: Are carbon credits guaranteed?**
A: No - prices vary, certification required, market dependent. These are estimates.

**Q: What if my flare has 1:10 turndown?**
A: Edit the code (see Customization Options above)

**Q: Can I export flare config to Excel?**
A: Not yet - coming in next version with economic analysis

---

## What's Next? (Future Enhancements)

**Coming Soon:**
- [ ] Economic analysis module (NPV, IRR, payback)
- [ ] Gas engine optimization
- [ ] Combined heat & power (CHP) calculations
- [ ] Multi-scenario comparison tool
- [ ] Excel export of all data
- [ ] Web-based user interface

**Ready to Test?**

```bash
node test-enhanced-v2.js
```

Open `landfill-gas-report-v2.pdf` to see your optimized flare system!
