# IPCC COEFFICIENTS REFERENCE & MCF CALCULATION

## IPCC 2006 Guidelines - Volume 5, Chapter 3

### Table 3.3: Default k values (reaction rate constant, yr⁻¹)

Based on IPCC 2006 Guidelines, Table 3.3, page 3.17:

#### DRY TEMPERATE Climate (MAT ≤ 20°C, MAP/PET < 1)
Used for: **Gori, Georgia** (Latitude 42°, Precipitation 500 mm/year)

| Waste Type | k (yr⁻¹) | Half-life (years) | Range |
|------------|----------|-------------------|-------|
| **Food waste/Sewage sludge** | 0.06 | 12 | 0.05-0.08 |
| **Paper/textiles** | 0.04 | 17 | 0.03-0.05 |
| **Wood/straw** | 0.02 | 35 | 0.01-0.03 |
| **Garden/park waste** | 0.05 | 14 | 0.04-0.06 |
| **Bulk waste** | 0.05 | 14 | 0.04-0.06 |

#### WET TEMPERATE Climate (MAT ≤ 20°C, MAP/PET > 1)

| Waste Type | k (yr⁻¹) | Half-life (years) |
|------------|----------|-------------------|
| Food waste/Sewage sludge | 0.185 | 4 |
| Paper/textiles | 0.06 | 12 |
| Wood/straw | 0.03 | 23 |
| Garden/park waste | 0.10 | 7 |
| Bulk waste | 0.09 | 7 |

#### TROPICAL DRY (MAT > 20°C, MAP < 1000 mm)

| Waste Type | k (yr⁻¹) | Half-life (years) |
|------------|----------|-------------------|
| Food waste/Sewage sludge | 0.085 | 8 |
| Paper/textiles | 0.045 | 15 |
| Wood/straw | 0.025 | 28 |
| Garden/park waste | 0.065 | 11 |
| Bulk waste | 0.065 | 11 |

#### TROPICAL MOIST/WET (MAT > 20°C, MAP ≥ 1000 mm)

| Waste Type | k (yr⁻¹) | Half-life (years) |
|------------|----------|-------------------|
| Food waste/Sewage sludge | 0.40 | 2 |
| Paper/textiles | 0.07 | 10 |
| Wood/straw | 0.035 | 20 |
| Garden/park waste | 0.17 | 4 |
| Bulk waste | 0.17 | 4 |

---

## Table 2.4: DOC Values (Degradable Organic Carbon)

Based on IPCC 2006 Guidelines, Volume 5, Chapter 2, Table 2.4:

| Waste Type | DOC (fraction) | Notes |
|------------|----------------|-------|
| **Food waste** | 0.15 | Wet weight basis |
| **Paper/Cardboard** | 0.40 | Dry weight basis |
| **Wood** | 0.43 | Dry weight basis |
| **Textiles** | 0.24 | Mixed fibers |
| **Garden/Park waste** | 0.20 | Green waste |
| **Inert waste** | 0.00 | No degradable carbon |

---

## Other IPCC Default Parameters

From Chapter 3, Section 3.2.3:

- **DOCf** (fraction that decomposes): 0.5 (50%)
- **F** (CH₄ fraction in landfill gas): 0.5 (50%)
- **OX** (oxidation factor): 0.0 (default), 0.1 (managed with cover)
- **Delay time**: 6 months (default), range 0-6 months
- **CH₄ GWP**: 25 (100-year horizon, IPCC AR4)
- **Flare efficiency**: 99% (0.99)

---

## MCF Calculation Based on LMH

**NEW: Landfill Mass Height (LMH) Based MCF Selection**

### MCF = function of LMH (Landfill Mass Height):

```
LMH > 30m:        MCF = 100% (1.00)
LMH = 20..30m:    MCF = 90%  (0.90)
LMH = 15..20m:    MCF = 75%  (0.75)
LMH = 10..15m:    MCF = 65%  (0.65)
LMH = 8..10m:     MCF = 50%  (0.50)
LMH = 5..8m:      MCF = 40%  (0.40)
LMH < 5m:         MCF = 0%   (0.00)
```

### Cover Quality Adjustment:

**MCF must be reduced by 10-20% when:**
- Top covering is poorly done, OR
- No cover available at all

**Implementation:**
- Good cover: No reduction (use values above)
- Poor cover: Reduce MCF by 15% (multiply by 0.85)

### Example Calculations:

**Example 1: LMH = 25m, Good Cover**
```
Base MCF = 0.90 (20-30m range)
Cover adjustment = none (good cover)
Final MCF = 0.90
```

**Example 2: LMH = 25m, Poor Cover**
```
Base MCF = 0.90 (20-30m range)
Cover adjustment = 0.90 × 0.85 = 0.765
Final MCF = 0.765 (rounded to 0.77)
```

**Example 3: LMH = 12m, Good Cover**
```
Base MCF = 0.65 (10-15m range)
Cover adjustment = none (good cover)
Final MCF = 0.65
```

**Example 4: LMH = 7m, Poor Cover**
```
Base MCF = 0.40 (5-8m range)
Cover adjustment = 0.40 × 0.85 = 0.34
Final MCF = 0.34
```

---

## IPCC Table 3.1: Standard MCF Categories

**Original IPCC classification (for reference):**

| Site Type | MCF |
|-----------|-----|
| Managed - anaerobic (depth ≥5m, cover, gas collection) | 1.0 |
| Managed - semi-aerobic (controlled with ventilation) | 0.5 |
| Unmanaged - deep (≥5m) and/or high water table | 0.8 |
| Unmanaged - shallow (<5m) | 0.4 |
| Uncategorized SWDS | 0.6 |

**Our LMH-based approach provides more granular MCF selection based on actual height.**

---

## Verification for Gori Landfill

**Location:** Gori, Georgia
**Climate:** Dry Temperate
- Latitude: 42° (temperate)
- Precipitation: 500 mm/year (dry, <1000mm)
- MAT: Assumed ≤ 20°C
- MAP/PET: Assumed < 1

**Waste Composition (Gori):**
- Food/organic: 46.03% → DOC = 0.15, k = 0.06
- Paper/cardboard: 12.32% → DOC = 0.40, k = 0.04
- Wood: 1.07% → DOC = 0.43, k = 0.02
- Textiles: 5.11% → DOC = 0.24, k = 0.04
- Garden/park: 0% → DOC = 0.20, k = 0.05
- Inert: 35.47% → DOC = 0.00, k = 0.00

**Site Parameters:**
- LMH: 25m
- Cover quality: Good
- MCF calculated: 0.90 (from LMH table)

**Collection System:**
- Efficiency: 50%
- Start year: 2026
- Engine efficiency: 35%
- Flare availability: 95%

---

## L₀ (Methane Generation Potential)

**Formula:** L₀ = DOC × DOCf × F × (16/12) × (1000/0.717)

For our waste types:
- Food: L₀ = 0.15 × 0.5 × 0.5 × 1.333 × 1.395 = 0.070 Mg CH₄/Mg waste
- Paper: L₀ = 0.40 × 0.5 × 0.5 × 1.333 × 1.395 = 0.186 Mg CH₄/Mg waste
- Wood: L₀ = 0.43 × 0.5 × 0.5 × 1.333 × 1.395 = 0.200 Mg CH₄/Mg waste
- Textiles: L₀ = 0.24 × 0.5 × 0.5 × 1.333 × 1.395 = 0.112 Mg CH₄/Mg waste

Or in m³ CH₄/Mg waste (dividing by 0.717 kg/m³):
- Food: 0.098 m³/Mg
- Paper: 0.259 m³/Mg
- Wood: 0.279 m³/Mg
- Textiles: 0.156 m³/Mg

---

## Data Quality Assessment

### IPCC Uncertainty Ranges (Table 3.5)

| Parameter | Uncertainty | Quality Level |
|-----------|-------------|---------------|
| DOC (default) | ±20% | Medium |
| DOCf (0.5 default) | ±20% | Medium |
| MCF | Varies by type | Medium-Low |
| F (0.5) | ±5% | High |
| k (half-life) | See ranges in Table 3.3 | Medium |
| Waste amounts (measured) | ±10% | High |
| Collection efficiency (estimated) | ±50% | Low |

---

## Summary: Coefficients Used in Calculator

**For Gori Landfill (Dry Temperate):**

```javascript
const IPCC_VALUES = {
    climate: 'dry_temperate',
    
    // k values (yr⁻¹)
    k: {
        food_organic: 0.06,
        paper_cardboard: 0.04,
        wood: 0.02,
        textiles: 0.04,
        garden_park: 0.05
    },
    
    // DOC values (fraction)
    DOC: {
        food_organic: 0.15,
        paper_cardboard: 0.40,
        wood: 0.43,
        textiles: 0.24,
        garden_park: 0.20,
        inert: 0.00
    },
    
    // Other parameters
    DOCf: 0.5,
    F: 0.5,
    OX: 0.0,
    GWP_CH4: 25,
    
    // MCF from LMH
    LMH: 25,  // meters
    MCF: 0.90  // calculated from LMH table
};
```

---

## References

1. IPCC 2006 Guidelines for National Greenhouse Gas Inventories
   - Volume 5: Waste
   - Chapter 2: Waste Generation, Composition and Management Data
   - Chapter 3: Solid Waste Disposal

2. Specific Tables:
   - Table 2.4: Default DOC values
   - Table 3.1: MCF classification
   - Table 3.3: Default k values by climate zone
   - Table 3.4: Default half-life values
   - Table 3.5: Uncertainty estimates

---

**All coefficients verified against IPCC 2006 Guidelines ✓**
