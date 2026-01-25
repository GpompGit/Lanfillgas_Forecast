/**
 * IPCC First-Order Decay (FOD) Model for Landfill Gas Generation
 * Based on: 2006 IPCC Guidelines for National Greenhouse Gas Inventories
 * Volume 5: Waste, Chapter 3
 * 
 * @version 1.0.0
 * @author Landfill Gas Calculator
 */

// ============================================================================
// IPCC DEFAULT VALUES AND CONSTANTS
// ============================================================================

const IPCC_CONSTANTS = {
    // Degradable Organic Carbon (DOC) values by waste type
    // Source: IPCC 2006, Table 2.4
    DOC: {
        food_organic: 0.15,        // Food waste
        paper_cardboard: 0.40,      // Paper and cardboard
        wood: 0.43,                 // Wood
        textiles: 0.24,             // Textiles
        garden_park: 0.20,          // Garden and park waste
        nappies: 0.24,              // Nappies (disposable)
        rubber_leather: 0.39,       // Rubber and leather
        inert: 0.00                 // Inert waste (no degradation)
    },
    
    // Decay rate constant (k) values by climate and waste type
    // Source: IPCC 2006, Table 3.3 (page 3.17)
    // Units: yr^-1
    k_values: {
        // Boreal and Temperate - Dry (MAP/PET < 1)
        // CORRECTED: Previous values were wrong (using tropical values)
        dry_temperate: {
            food_organic: 0.06,          // FIXED: was 0.185 (3x too high)
            paper_cardboard: 0.04,       // FIXED: was 0.07 (1.75x too high)
            wood: 0.02,                  // FIXED: was 0.035 (1.75x too high)
            textiles: 0.04,              // FIXED: was 0.07 (1.75x too high)
            garden_park: 0.05,           // FIXED: was 0.07 (1.4x too high)
            nappies: 0.04,               // FIXED: was 0.07
            rubber_leather: 0.04,        // FIXED: was 0.07
            inert: 0.00                  // No degradation
        },
        // Boreal and Temperate - Wet (MAP/PET > 1)
        wet_temperate: {
            food_organic: 0.185,         // half-life ~4 years
            paper_cardboard: 0.06,       // FIXED: was 0.07
            wood: 0.03,                  // FIXED: was 0.035
            textiles: 0.06,              // FIXED: was 0.07
            garden_park: 0.10,           // FIXED: was 0.07
            nappies: 0.06,               // FIXED: was 0.07
            rubber_leather: 0.06,        // FIXED: was 0.07
            inert: 0.00                  // No degradation
        },
        // Tropical - Dry (MAP < 1000mm)
        dry_tropical: {
            food_organic: 0.085,         // FIXED: was 0.185
            paper_cardboard: 0.045,      // FIXED: was 0.07
            wood: 0.025,                 // FIXED: was 0.035
            textiles: 0.045,             // FIXED: was 0.07
            garden_park: 0.065,          // FIXED: was 0.17
            nappies: 0.045,              // FIXED: was 0.07
            rubber_leather: 0.045,       // FIXED: was 0.07
            inert: 0.00                  // No degradation
        },
        // Tropical - Moist/Wet (MAP >= 1000mm)
        wet_tropical: {
            food_organic: 0.40,          // half-life ~2 years
            paper_cardboard: 0.07,
            wood: 0.035,
            textiles: 0.07,
            garden_park: 0.17,
            nappies: 0.07,
            rubber_leather: 0.07,
            inert: 0.00                  // No degradation
        }
    },
    
    // Fraction of DOC that can decompose (DOCf)
    // Source: IPCC 2006, Section 3.3.2
    DOCf: 0.5,  // Default value: 50% of DOC is ultimately degradable
    
    // Fraction of CH4 in generated landfill gas (F)
    // Source: IPCC 2006, Section 3.3.3
    F: 0.5,     // Default value: 50% CH4, 50% CO2
    
    // Methane Correction Factor (MCF) by landfill type
    // Source: IPCC 2006, Table 3.1
    MCF: {
        managed_anaerobic: 1.0,           // Managed anaerobic (covered, >5m waste)
        managed_semi_aerobic: 0.5,        // Managed semi-aerobic
        unmanaged_deep: 0.8,              // Unmanaged deep (>5m waste)
        unmanaged_shallow: 0.4,           // Unmanaged shallow (<5m waste)
        uncategorized: 0.6                // Uncategorized solid waste disposal sites
    },
    
    // Oxidation factor (fraction of CH4 oxidized in cover soil)
    // Source: IPCC 2006, Section 3.3.4
    OX: 0.1,    // Default: 10% oxidation (0 = no oxidation, 0.1 = 10% oxidation)
    
    // Physical constants
    MOLECULAR_WEIGHT_RATIO: 16/12,  // CH4/C ratio (16g CH4 per 12g C)
    HOURS_PER_YEAR: 8760,           // 365 * 24
    CH4_DENSITY: 0.717,              // kg/Nm3 at standard conditions (0°C, 1 atm)

    // Model correction factor (default = 1.0)
    // Source: IPCC Waste Model Excel Tool (optional user adjustment)
    // Range: typically 0.5 - 1.5
    // θ = 1.0 means no correction
    // θ < 1.0 for conservative estimates
    // θ > 1.0 if model underestimates
    theta: 1.0  // Default: no correction "The model correction factor (θ) can be used to adjust the model
                //results based on measured data or expert judgment. The default
                //value of 1.0 means no correction is applied."
};

// ============================================================================
// CLIMATE ZONE DETERMINATION
// ============================================================================

/**
 * Determines climate zone based on temperature and precipitation
 * Following IPCC 2006 Guidelines, Volume 5, Chapter 3, Table 3.3
 * 
 * @param {number} temperature - Mean Annual Temperature (MAT) in °C
 * @param {number} precipitation - Mean Annual Precipitation (MAP) in mm
 * @returns {string} Climate zone key for k_values lookup
 */
function determineClimateZone(temperature, precipitation) {
    // IPCC classification uses Mean Annual Temperature (MAT)
    // Tropical: MAT > 20°C
    // Temperate/Boreal: MAT ≤ 20°C
    const isTropical = temperature > 20;
    
    if (isTropical) {
        // Tropical zones use absolute precipitation threshold
        // Dry: MAP < 1000mm
        // Moist/Wet: MAP ≥ 1000mm
        const isWet = precipitation >= 1000;
        return isWet ? 'wet_tropical' : 'dry_tropical';
    } else {
        // Temperate/Boreal zones use precipitation threshold
        // Note: IPCC recommends MAP/PET ratio, but we use simplified threshold
        // Dry: MAP < 1000mm (approximates MAP/PET < 1)
        // Wet: MAP ≥ 1000mm (approximates MAP/PET > 1)
        const isWet = precipitation >= 1000;
        return isWet ? 'wet_temperate' : 'dry_temperate';
    }
}

// ============================================================================
// MCF CALCULATION BASED ON SITE CHARACTERISTICS
// ============================================================================

/**
 * Determines MCF based on landfill management practices
 * @param {Object} siteCharacteristics
 * @param {number} siteCharacteristics.depth - Average waste depth in meters
 * @param {string} siteCharacteristics.coverType - 'daily', 'intermediate', 'final', 'none'
 * @param {boolean} siteCharacteristics.gasCollection - Whether gas collection system exists
 * @returns {number} MCF value (0 to 1)
 */
function determineMCF(siteCharacteristics) {
    const { depth, coverType, gasCollection } = siteCharacteristics;
    
    // Managed anaerobic: deep + good cover + gas collection
    if (depth >= 5 && (coverType === 'final' || coverType === 'intermediate') && gasCollection) {
        return IPCC_CONSTANTS.MCF.managed_anaerobic;
    }
    
    // Managed semi-aerobic: good management but aerobic conditions
    if (coverType === 'daily' || (depth < 5 && coverType !== 'none')) {
        return IPCC_CONSTANTS.MCF.managed_semi_aerobic;
    }
    
    // Unmanaged deep
    if (depth >= 5 && coverType === 'none') {
        return IPCC_CONSTANTS.MCF.unmanaged_deep;
    }
    
    // Unmanaged shallow
    if (depth < 5 && coverType === 'none') {
        return IPCC_CONSTANTS.MCF.unmanaged_shallow;
    }
    
    // Default: uncategorized
    return IPCC_CONSTANTS.MCF.uncategorized;
}

// ============================================================================
// CORE FOD CALCULATION FUNCTIONS
// ============================================================================

/**
 * Calculate DDOCm (Decomposable DOC deposited) for a specific year
 * This is the core equation from IPCC 2006, Equation 3.4
 * 
 * DDOCm = W × DOC × DOCf × MCF
 * 
 * @param {number} wasteAmount - Amount of waste deposited in tonnes
 * @param {Object} composition - Waste composition percentages (must sum to 100)
 * @param {number} MCF - Methane Correction Factor
 * @returns {number} DDOCm in tonnes C
 */
function calculateDDOCm(wasteAmount, composition, MCF) {
    let totalDOC = 0;
    
    // Calculate weighted average DOC based on waste composition
    for (const [wasteType, percentage] of Object.entries(composition)) {
        const fraction = percentage / 100;
        const docValue = IPCC_CONSTANTS.DOC[wasteType];
        
        if (docValue === undefined) {
            console.warn(`Warning: Unknown waste type "${wasteType}". Using DOC = 0.`);
            continue;
        }
        
        totalDOC += fraction * docValue;
    }
    
    // DDOCm = W × DOC × DOCf × MCF
    const DDOCm = wasteAmount * totalDOC * IPCC_CONSTANTS.DOCf * MCF;
    
    return DDOCm;
}

/**
 * Calculate CH4 generated in a specific year from a specific deposit year
 * This implements IPCC 2006, Equation 3.1
 * 
 * CH4 generated (T,x) = k × DDOCm(x) × e^(-k×(T-x)) × (16/12) × (1-OX)
 * 
 * @param {number} DDOCm - Decomposable DOC deposited (tonnes C)
 * @param {number} k - Decay rate constant (yr^-1)
 * @param {number} depositYear - Year waste was deposited
 * @param {number} currentYear - Year for which to calculate generation
 * @param {number} OX - Oxidation factor (default from IPCC_CONSTANTS)
 * @returns {number} CH4 generated in tonnes
 */
function calculateCH4_SingleDeposit(DDOCm, k, depositYear, currentYear, OX = IPCC_CONSTANTS.OX) {
    const timeDelta = currentYear - depositYear;
    
    // No generation before waste is deposited
    if (timeDelta < 0) {
        return 0;
    }
    
    // First-Order Decay equation
    const CH4_generated = k * DDOCm * Math.exp(-k * timeDelta) * 
                          IPCC_CONSTANTS.MOLECULAR_WEIGHT_RATIO * 
                          (1 - OX)  * IPCC_CONSTANTS.theta;
    
    return CH4_generated;
}

/**
 * Calculate total CH4 generation for a specific year from all historical deposits
 * @param {Array} wasteHistory - Array of waste deposit objects
 * @param {Object} kValues - Decay rate constants by waste type
 * @param {number} currentYear - Year for which to calculate generation
 * @param {number} MCF - Methane Correction Factor
 * @param {number} OX - Oxidation factor
 * @returns {number} Total CH4 generated in tonnes
 */
function calculateCH4_TotalYear(wasteHistory, kValues, currentYear, MCF, OX = IPCC_CONSTANTS.OX) {
    let totalCH4 = 0;
    
    // Sum CH4 generation from each historical deposit
    wasteHistory.forEach(deposit => {
        // Calculate weighted average k based on composition
        let weightedK = 0;
        for (const [wasteType, percentage] of Object.entries(deposit.composition)) {
            const fraction = percentage / 100;
            const kValue = kValues[wasteType];
            
            if (kValue === undefined) {
                console.warn(`Warning: Unknown waste type "${wasteType}" for k value.`);
                continue;
            }
            
            weightedK += fraction * kValue;
        }
        
        // Calculate DDOCm for this deposit
        const DDOCm = calculateDDOCm(deposit.amount, deposit.composition, MCF);
        
        // Calculate CH4 from this deposit in current year
        const CH4 = calculateCH4_SingleDeposit(DDOCm, weightedK, deposit.year, currentYear, OX);
        
        totalCH4 += CH4;
    });
    
    return totalCH4;
}

// ============================================================================
// UNIT CONVERSION FUNCTIONS
// ============================================================================

/**
 * Convert CH4 from tonnes/year to Nm3/hour
 * @param {number} ch4TonnesPerYear - CH4 in tonnes/year
 * @returns {number} Gas flow in Nm3/hour
 */
function convertCH4ToNm3h(ch4TonnesPerYear) {
    // Convert tonnes to kg
    const ch4KgPerYear = ch4TonnesPerYear * 1000;
    
    // Convert to Nm3 using density
    const ch4Nm3PerYear = ch4KgPerYear / IPCC_CONSTANTS.CH4_DENSITY;
    
    // Convert to hourly rate
    const ch4Nm3PerHour = ch4Nm3PerYear / IPCC_CONSTANTS.HOURS_PER_YEAR;
    
    return ch4Nm3PerHour;
}

/**
 * Convert Nm3/h to total LFG (assuming 50% CH4, 50% CO2)
 * @param {number} ch4Nm3h - CH4 flow in Nm3/hour
 * @returns {number} Total LFG flow in Nm3/hour
 */
function convertCH4ToTotalLFG(ch4Nm3h) {
    return ch4Nm3h / IPCC_CONSTANTS.F;
}

/**
 * Convert CH4 to CO2 equivalent
 * @param {number} ch4Tonnes - CH4 in tonnes
 * @param {number} GWP - Global Warming Potential of CH4 (default 25 for 100-year)
 * @returns {number} CO2 equivalent in tonnes
 */
function convertCH4ToCO2eq(ch4Tonnes, GWP = 25) {
    return ch4Tonnes * GWP;
}

// ============================================================================
// MAIN CALCULATION FUNCTION
// ============================================================================

/**
 * Main function to calculate landfill gas generation over time
 * 
 * @param {Object} inputData - Complete input data object
 * @param {Array} inputData.wasteHistory - Historical waste deposits
 * @param {Object} inputData.siteCharacteristics - Landfill characteristics
 * @param {number} inputData.latitude - Latitude of landfill
 * @param {number} inputData.precipitation - Annual precipitation (mm)
 * @param {number} inputData.projectionYears - Years to project after last deposit
 * @returns {Object} Complete calculation results
 */
function calculateLandfillGas(inputData) {
    const {
        wasteHistory,
        siteCharacteristics,
        latitude,
        meanAnnualTemperature,  // NEW: Required for climate zone determination
        precipitation,
        projectionYears = 15
    } = inputData;
    
    // Validate inputs
    if (!wasteHistory || wasteHistory.length === 0) {
        throw new Error('Waste history is required and cannot be empty');
    }
    
    if (meanAnnualTemperature === undefined) {
        throw new Error('meanAnnualTemperature is required for climate zone determination');
    }
    
    // Determine climate zone using temperature (IPCC method)
    const climateZone = determineClimateZone(meanAnnualTemperature, precipitation);
    const kValues = IPCC_CONSTANTS.k_values[climateZone];
    
    // Determine MCF
    const MCF = determineMCF(siteCharacteristics);
    
    // Calculate year range
    const years = wasteHistory.map(w => w.year);
    const startYear = Math.min(...years);
    const endYear = Math.max(...years);
    const projectionEndYear = endYear + projectionYears;
    
    // Initialize results array
    const results = [];
    
    // Calculate for each year
    for (let year = startYear; year <= projectionEndYear; year++) {
        const ch4Tonnes = calculateCH4_TotalYear(
            wasteHistory, 
            kValues, 
            year, 
            MCF,
            siteCharacteristics.oxidationFactor || IPCC_CONSTANTS.OX
        );
        
        const ch4Nm3h = convertCH4ToNm3h(ch4Tonnes);
        const lfgNm3h = convertCH4ToTotalLFG(ch4Nm3h);
        const co2eq = convertCH4ToCO2eq(ch4Tonnes);
        
        results.push({
            year: year,
            ch4_tonnes_per_year: ch4Tonnes,
            ch4_nm3_per_hour: ch4Nm3h,
            lfg_nm3_per_hour: lfgNm3h,
            co2_equivalent_tonnes: co2eq
        });
    }
    
    // Calculate summary statistics
    const peakProduction = Math.max(...results.map(r => r.lfg_nm3_per_hour));
    const peakYear = results.find(r => r.lfg_nm3_per_hour === peakProduction).year;
    const totalCH4 = results.reduce((sum, r) => sum + r.ch4_tonnes_per_year, 0);
    const totalCO2eq = results.reduce((sum, r) => sum + r.co2_equivalent_tonnes, 0);
    
    return {
        metadata: {
            climateZone: climateZone,
            MCF: MCF,
            startYear: startYear,
            endYear: endYear,
            projectionEndYear: projectionEndYear
        },
        summary: {
            peak_lfg_nm3h: peakProduction,
            peak_year: peakYear,
            total_ch4_tonnes: totalCH4,
            total_co2eq_tonnes: totalCO2eq
        },
        annual_results: results
    };
}

// ============================================================================
// EXPORT FOR USE IN BROWSER OR NODE.JS
// ============================================================================

if (typeof module !== 'undefined' && module.exports) {
    // Node.js export
    module.exports = {
        IPCC_CONSTANTS,
        determineClimateZone,
        determineMCF,
        calculateDDOCm,
        calculateCH4_SingleDeposit,
        calculateCH4_TotalYear,
        convertCH4ToNm3h,
        convertCH4ToTotalLFG,
        convertCH4ToCO2eq,
        calculateLandfillGas
    };
}
