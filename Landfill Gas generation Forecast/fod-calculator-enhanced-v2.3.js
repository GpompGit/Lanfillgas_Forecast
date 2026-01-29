/**
 * Enhanced FOD Calculator for Landfill Gas Generation
 * Version 2.3 - Added Engine Availability, Blower Calculations, Grid Emissions
 * 
 * New Features:
 * - Engine availability parameter (default 75%)
 * - Start year for electricity production
 * - Energy generation on/off toggle
 * - Blower delta pressure calculation (depends on energy generation)
 * - Blower installed power calculation
 * - Grid mix grey emissions for parasitic load
 * 
 * Based on IPCC 2006 Guidelines for National Greenhouse Gas Inventories
 * Volume 5: Waste, Chapter 3: Solid Waste Disposal
 */

// ============================================================================
// CONSTANTS
// ============================================================================

const IPCC_CONSTANTS = {
    // Molecular weights
    CARBON_MOLECULAR_WEIGHT: 12,
    METHANE_MOLECULAR_WEIGHT: 16,
    MOLECULAR_WEIGHT_RATIO: 16/12,
    
    // Methane properties
    CH4_DENSITY_KG_M3: 0.717,  // at 0°C, 1 atm
    CH4_LHV_MJ_M3: 35.8,       // Lower Heating Value
    
    // Standard conditions
    STANDARD_TEMP_C: 0,
    STANDARD_PRESSURE_ATM: 1,
    HOURS_PER_YEAR: 8760,
    
    // GWP values
    CH4_GWP: 25,    // 100-year GWP for CH4
    CO2_GWP: 1,     // CO2 baseline
    
    // Default fractions
    DEFAULT_CH4_FRACTION: 0.5,      // 50% CH4 in LFG
    DEFAULT_CO2_FRACTION: 0.5,      // 50% CO2 in LFG
    DEFAULT_DOCF: 0.5,              // Fraction of DOC dissimilated
    DEFAULT_OX: 0.1,                // Oxidation factor (10%)
    
    // Blower constants
    BLOWER_GAS_DENSITY_KG_M3: 1.282,  // LFG density at standard conditions
    BLOWER_EFFICIENCY: 0.8,            // 80% blower efficiency
    
    // Default operational parameters
    DEFAULT_ENGINE_AVAILABILITY: 0.75,     // 75% engine availability
    DEFAULT_FLARE_AVAILABILITY: 0.95,      // 95% flare availability
    DEFAULT_FLARE_COMBUSTION_EFFICIENCY: 0.99,  // 99% CH4 destruction
    DEFAULT_ENGINE_EFFICIENCY: 0.35        // 35% electrical efficiency
};

// ============================================================================
// IPCC DEFAULT PARAMETERS
// ============================================================================

/**
 * Default DOC (Degradable Organic Carbon) values by waste type
 * Source: IPCC 2006 Volume 5, Table 2.2 & 2.3
 * Units: tonnes C / tonne waste (dry weight basis)
 */
const DOC_VALUES = {
    food_organic: 0.15,
    paper_cardboard: 0.40,
    wood: 0.43,
    textiles: 0.24,
    garden_park: 0.20,
    nappies: 0.24,
    rubber_leather: 0.39,
    inert: 0.0
};

/**
 * Decay rate constant (k) by climate zone and waste type
 * Source: IPCC 2006 Volume 5, Table 3.3
 * Units: 1/year
 * 
 * CRITICAL: These values have been corrected to match IPCC 2006 Table 3.3 exactly
 * Previous versions had incorrect values causing 2-3x overestimation
 */
const k_VALUES = {
    wet_tropical: {
        food_organic: 0.185,
        paper_cardboard: 0.07,
        wood: 0.035,
        textiles: 0.07,
        garden_park: 0.07,
        nappies: 0.07,
        rubber_leather: 0.07,
        inert: 0.0
    },
    dry_tropical: {
        food_organic: 0.085,
        paper_cardboard: 0.06,
        wood: 0.025,
        textiles: 0.06,
        garden_park: 0.065,
        nappies: 0.06,
        rubber_leather: 0.06,
        inert: 0.0
    },
    wet_temperate: {
        food_organic: 0.09,
        paper_cardboard: 0.06,
        wood: 0.025,
        textiles: 0.06,
        garden_park: 0.065,
        nappies: 0.06,
        rubber_leather: 0.06,
        inert: 0.0
    },
    dry_temperate: {
        food_organic: 0.06,      // CORRECTED from 0.185
        paper_cardboard: 0.04,   // CORRECTED from 0.07
        wood: 0.02,              // CORRECTED from 0.035
        textiles: 0.04,          // CORRECTED from 0.07
        garden_park: 0.05,       // CORRECTED from 0.07
        nappies: 0.04,           // CORRECTED from 0.07
        rubber_leather: 0.04,    // CORRECTED from 0.07
        inert: 0.0
    }
};

/**
 * MCF (Methane Correction Factor) by site management type
 * Source: IPCC 2006 Volume 5, Table 3.1
 */
const MCF_VALUES = {
    managed_anaerobic_deep: 1.0,      // >5m depth, controlled
    managed_anaerobic_shallow: 1.0,   // <5m depth, controlled
    managed_semi_aerobic: 0.5,        // Semi-aerobic systems
    unmanaged_deep: 0.8,              // >5m, uncontrolled
    unmanaged_shallow: 0.4,           // <5m, uncontrolled
    uncategorized: 0.6                // Default
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Determine climate zone based on location
 * Uses simplified classification: tropical vs temperate, wet vs dry
 * 
 * @param {number} latitude - Latitude in degrees
 * @param {number} precipitation - Annual precipitation in mm
 * @param {number} meanAnnualTemp - Mean annual temperature in °C (optional)
 * @returns {string} Climate zone: wet_tropical, dry_tropical, wet_temperate, or dry_temperate
 */
function determineClimateZone(latitude, precipitation, meanAnnualTemp = null) {
    const absLatitude = Math.abs(latitude);
    const isWet = precipitation >= 1000;
    
    // Use temperature if provided (IPCC recommendation: MAT > 20°C = tropical)
    // Otherwise use latitude (simplified: < 23.5° = tropical)
    const isTropical = meanAnnualTemp !== null 
        ? meanAnnualTemp > 20 
        : absLatitude < 23.5;
    
    if (isTropical) {
        return isWet ? 'wet_tropical' : 'dry_tropical';
    } else {
        return isWet ? 'wet_temperate' : 'dry_temperate';
    }
}

/**
 * Determine MCF based on site characteristics
 * 
 * @param {Object} siteCharacteristics
 * @param {number} siteCharacteristics.depth - Landfill depth in meters
 * @param {string} siteCharacteristics.coverType - 'daily', 'intermediate', 'final', or 'none'
 * @param {boolean} siteCharacteristics.gasCollection - Whether gas collection is implemented
 * @returns {number} MCF value between 0 and 1
 */
function determineMCF(siteCharacteristics) {
    const { depth, coverType, gasCollection } = siteCharacteristics;
    
    const isManaged = (coverType === 'daily' || coverType === 'intermediate' || coverType === 'final');
    const isDeep = depth > 5;
    
    if (isManaged && gasCollection) {
        return MCF_VALUES.managed_anaerobic_deep;  // 1.0
    } else if (isManaged && !gasCollection) {
        return isDeep ? MCF_VALUES.managed_anaerobic_deep : MCF_VALUES.managed_anaerobic_shallow;
    } else if (!isManaged && isDeep) {
        return MCF_VALUES.unmanaged_deep;  // 0.8
    } else if (!isManaged && !isDeep) {
        return MCF_VALUES.unmanaged_shallow;  // 0.4
    } else {
        return MCF_VALUES.uncategorized;  // 0.6
    }
}

/**
 * Calculate DDOCm (Degradable DOC decomposed in year T)
 * This is the core of the FOD method
 * 
 * @param {number} wasteAmount - Amount of waste deposited (tonnes)
 * @param {Object} composition - Waste composition as percentages (must sum to 100)
 * @param {number} MCF - Methane Correction Factor
 * @returns {number} DDOCm in tonnes C
 */
function calculateDDOCm(wasteAmount, composition, MCF) {
    let totalDOC = 0;
    
    for (const [wasteType, percentage] of Object.entries(composition)) {
        const fraction = percentage / 100;
        const DOC = DOC_VALUES[wasteType] || 0;
        totalDOC += wasteAmount * fraction * DOC;
    }
    
    const DDOCm = totalDOC * IPCC_CONSTANTS.DEFAULT_DOCF * MCF;
    return DDOCm;
}

/**
 * Calculate CH4 generation for a single waste deposit in a specific year
 * Uses IPCC Equation 3.1 (First-Order Decay)
 * 
 * @param {number} DDOCm - Degradable DOC for this deposit (tonnes C)
 * @param {number} k - Decay rate constant (1/year)
 * @param {number} depositYear - Year waste was deposited
 * @param {number} currentYear - Year for which to calculate CH4
 * @param {number} OX - Oxidation factor (default 0.1)
 * @returns {number} CH4 generated in tonnes
 */
function calculateCH4_SingleDeposit(DDOCm, k, depositYear, currentYear, OX = IPCC_CONSTANTS.DEFAULT_OX) {
    const timeDelta = currentYear - depositYear;
    
    if (timeDelta < 0) return 0;
    
    // IPCC Equation 3.1: CH4 = k × DDOCm × e^(-k×Δt) × (16/12) × (1-OX)
    const CH4_generated = k * DDOCm * Math.exp(-k * timeDelta) * 
                          IPCC_CONSTANTS.MOLECULAR_WEIGHT_RATIO * 
                          (1 - OX);
    
    return CH4_generated;
}

/**
 * Convert CH4 from tonnes/year to Nm³/hour
 * 
 * @param {number} ch4TonnesPerYear - CH4 in tonnes per year
 * @returns {number} CH4 in Nm³/hour
 */
function convertCH4ToNm3h(ch4TonnesPerYear) {
    const ch4_kg_year = ch4TonnesPerYear * 1000;
    const ch4_m3_year = ch4_kg_year / IPCC_CONSTANTS.CH4_DENSITY_KG_M3;
    const ch4_m3_hour = ch4_m3_year / IPCC_CONSTANTS.HOURS_PER_YEAR;
    return ch4_m3_hour;
}

/**
 * Convert CH4 to CO2 equivalent
 * 
 * @param {number} ch4Tonnes - CH4 in tonnes
 * @param {number} GWP - Global Warming Potential (default 25 for CH4)
 * @returns {number} CO2 equivalent in tonnes
 */
function convertCH4ToCO2eq(ch4Tonnes, GWP = IPCC_CONSTANTS.CH4_GWP) {
    return ch4Tonnes * GWP;
}

/**
 * Calculate blower installed power based on delta pressure and flow rate
 * Formula: P = (ΔP × 100 × Q × ρ / 3600 / η) / 1000
 * 
 * @param {number} deltaPressureMbar - Pressure difference in mbar
 * @param {number} flowRateNm3h - Volumetric flow rate in Nm³/h
 * @param {number} density - Gas density in kg/m³ (default: 1.282 for LFG)
 * @param {number} efficiency - Blower efficiency (default: 0.8)
 * @returns {number} Blower power in kW
 */
function calculateBlowerPower(deltaPressureMbar, flowRateNm3h, 
                             density = IPCC_CONSTANTS.BLOWER_GAS_DENSITY_KG_M3, 
                             efficiency = IPCC_CONSTANTS.BLOWER_EFFICIENCY) {
    // P_kW = (ΔP_mbar × 100 × Q_Nm3h × ρ_kg/m3 / 3600 / η) / 1000
    const powerKW = ((deltaPressureMbar * 100) * (flowRateNm3h * density / 3600) / efficiency) / 1000;
    return powerKW;
}

// ============================================================================
// MAIN CALCULATION FUNCTION
// ============================================================================

/**
 * Calculate landfill gas generation using IPCC FOD method
 * Enhanced with engine availability, blower calculations, and grid emissions
 * 
 * @param {Object} inputData - All input parameters
 * @returns {Object} Complete results with annual data
 */
function calculateLandfillGas(inputData) {
    // Extract input parameters
    const { 
        location, 
        wasteData, 
        siteCharacteristics, 
        collectionSystem,
        energySystem = {}  // NEW: Energy system parameters
    } = inputData;
    
    // Determine climate zone
    const climateZone = determineClimateZone(
        location.latitude, 
        location.annualPrecipitation,
        location.meanAnnualTemperature || null
    );
    
    // Determine MCF
    const MCF = determineMCF(siteCharacteristics);
    
    // Get k values for this climate zone
    const k_values_zone = k_VALUES[climateZone];
    
    // Extract collection system parameters
    const collectionEfficiency = (collectionSystem?.degreeCollectionPc || 0) / 100;
    const collectionStartYear = collectionSystem?.startCollectionYear || 9999;
    const ch4Fraction = collectionSystem?.ch4Fraction || IPCC_CONSTANTS.DEFAULT_CH4_FRACTION;
    
    // Extract energy system parameters (NEW)
    const energyGenerationEnabled = energySystem.energyGeneration !== false;  // Default true
    const engineAvailability = energySystem.engineAvailability || IPCC_CONSTANTS.DEFAULT_ENGINE_AVAILABILITY;
    const engineEfficiency = collectionSystem?.engineEfficiency || IPCC_CONSTANTS.DEFAULT_ENGINE_EFFICIENCY;
    const startYearElectricityProduction = energySystem.startYearElectricityProduction || collectionStartYear;
    const gridMixGreyEmissions = energySystem.gridMixGreyEmissions || 0;  // g CO2eq/kWh
    
    // Blower delta pressure (depends on energy generation)
    const blowerDeltaPressure = energyGenerationEnabled ? 300 : 120;  // mbar
    
    // Calculate annual results
    const annualResults = [];
    const firstYear = Math.min(...wasteData.map(w => w.year));
    const lastYear = Math.max(...wasteData.map(w => w.year));
    const projectionYears = 30;
    const endYear = lastYear + projectionYears;
    
    for (let currentYear = firstYear; currentYear <= endYear; currentYear++) {
        let totalCH4 = 0;
        let totalWaste = 0;
        let weightedK = 0;
        
        // Sum contributions from all previous waste deposits
        for (const deposit of wasteData) {
            if (deposit.year > currentYear) continue;
            
            totalWaste += deposit.amount;
            
            // Calculate weighted k for this deposit
            let depositK = 0;
            let depositWeight = 0;
            
            for (const [wasteType, percentage] of Object.entries(deposit.composition)) {
                const k = k_values_zone[wasteType] || 0;
                const weight = percentage / 100;
                depositK += k * weight;
                depositWeight += weight;
            }
            
            const avgK = depositWeight > 0 ? depositK / depositWeight : 0;
            weightedK += avgK * deposit.amount;
            
            // Calculate DDOCm for this deposit
            const DDOCm = calculateDDOCm(deposit.amount, deposit.composition, MCF);
            
            // Calculate CH4 for this deposit in current year
            const ch4 = calculateCH4_SingleDeposit(DDOCm, avgK, deposit.year, currentYear);
            totalCH4 += ch4;
        }
        
        const avgK = totalWaste > 0 ? weightedK / totalWaste : 0;
        
        // Convert to different units
        const ch4_nm3h = convertCH4ToNm3h(totalCH4);
        const lfg_nm3h = ch4_nm3h / ch4Fraction;
        const co2eq = convertCH4ToCO2eq(totalCH4);
        
        // Collection system (if active)
        const isCollecting = currentYear >= collectionStartYear;
        const collectable_ch4 = isCollecting ? totalCH4 * collectionEfficiency : 0;
        const collectable_ch4_nm3h = convertCH4ToNm3h(collectable_ch4);
        const collectable_lfg_nm3h = collectable_ch4_nm3h / ch4Fraction;
        
        // Energy calculations (NEW: with availability and start year)
        const isProducingElectricity = energyGenerationEnabled && 
                                      currentYear >= startYearElectricityProduction;
        
        const energyPotential_MJ = collectable_ch4_nm3h * IPCC_CONSTANTS.CH4_LHV_MJ_M3 * 
                                   IPCC_CONSTANTS.HOURS_PER_YEAR;
        
        const electricityPotential_kWh = isProducingElectricity
            ? (energyPotential_MJ / 3.6) * engineEfficiency * engineAvailability
            : 0;
        
        const powerPotential_kW = isProducingElectricity
            ? electricityPotential_kWh / (IPCC_CONSTANTS.HOURS_PER_YEAR * engineAvailability)
            : 0;
        
        // Blower power calculation (NEW)
        const blowerPower_kW = isCollecting 
            ? calculateBlowerPower(blowerDeltaPressure, collectable_lfg_nm3h)
            : 0;
        
        const blowerEnergy_kWh = blowerPower_kW * IPCC_CONSTANTS.HOURS_PER_YEAR;
        
        // Grid emissions from blower parasitic load (NEW)
        const blowerGridEmissions_tCO2eq = (blowerEnergy_kWh * gridMixGreyEmissions) / 1000000;  // Convert g to tonnes
        
        annualResults.push({
            year: currentYear,
            waste_deposited_tonnes: wasteData.find(w => w.year === currentYear)?.amount || 0,
            cumulative_waste_tonnes: totalWaste,
            avg_k_value: avgK,
            ch4_generated_tonnes: totalCH4,
            ch4_generated_nm3h: ch4_nm3h,
            lfg_generated_nm3h: lfg_nm3h,
            co2_equivalent_tonnes: co2eq,
            collectable_ch4_tonnes: collectable_ch4,
            collectable_ch4_nm3h: collectable_ch4_nm3h,
            collectable_lfg_nm3h: collectable_lfg_nm3h,
            energy_potential_MJ: energyPotential_MJ,
            electricity_potential_kWh: electricityPotential_kWh,
            power_potential_kW: powerPotential_kW,
            // NEW: Blower and grid emissions
            blower_delta_pressure_mbar: blowerDeltaPressure,
            blower_power_kW: blowerPower_kW,
            blower_energy_kWh: blowerEnergy_kWh,
            blower_grid_emissions_tCO2eq: blowerGridEmissions_tCO2eq
        });
    }
    
    // Calculate totals
    const totalCH4 = annualResults.reduce((sum, r) => sum + r.ch4_generated_tonnes, 0);
    const totalCollectableCH4 = annualResults.reduce((sum, r) => sum + r.collectable_ch4_tonnes, 0);
    const totalElectricity = annualResults.reduce((sum, r) => sum + r.electricity_potential_kWh, 0);
    const totalBlowerEnergy = annualResults.reduce((sum, r) => sum + r.blower_energy_kWh, 0);
    const totalBlowerEmissions = annualResults.reduce((sum, r) => sum + r.blower_grid_emissions_tCO2eq, 0);
    
    // Return complete results
    return {
        metadata: {
            climateZone,
            MCF,
            collectionEfficiency_pc: collectionEfficiency * 100,
            collectionStartYear,
            ch4Fraction,
            engineEfficiency_pc: engineEfficiency * 100,
            // NEW metadata
            energyGenerationEnabled,
            engineAvailability_pc: engineAvailability * 100,
            startYearElectricityProduction,
            blowerDeltaPressure_mbar: blowerDeltaPressure,
            gridMixGreyEmissions_gCO2kWh: gridMixGreyEmissions,
            startYear: firstYear,
            endYear: lastYear,
            projectionEndYear: endYear,
            totalWasteDeposited_tonnes: wasteData.reduce((sum, w) => sum + w.amount, 0)
        },
        totals: {
            total_ch4_tonnes: totalCH4,
            total_collectable_ch4_tonnes: totalCollectableCH4,
            total_electricity_kWh: totalElectricity,
            total_electricity_MWh: totalElectricity / 1000,
            // NEW totals
            total_blower_energy_kWh: totalBlowerEnergy,
            total_blower_emissions_tCO2eq: totalBlowerEmissions
        },
        annual_results: annualResults,
        // Reference data
        k_values: k_values_zone,
        doc_values: DOC_VALUES
    };
}

// ============================================================================
// DATA EXTRACTION HELPERS (for charting)
// ============================================================================

function extractGraphDataGasWaste(results) {
    return {
        years: results.annual_results.map(r => r.year),
        waste_deposited: results.annual_results.map(r => r.waste_deposited_tonnes),
        cumulative_waste: results.annual_results.map(r => r.cumulative_waste_tonnes),
        ch4_generated_nm3h: results.annual_results.map(r => r.ch4_generated_nm3h),
        lfg_generated_nm3h: results.annual_results.map(r => r.lfg_generated_nm3h),
        collectable_lfg_nm3h: results.annual_results.map(r => r.collectable_lfg_nm3h)
    };
}

function extractGraphDataPowerEnergy(results) {
    return {
        years: results.annual_results.map(r => r.year),
        power_potential_kW: results.annual_results.map(r => r.power_potential_kW),
        electricity_potential_MWh: results.annual_results.map(r => r.electricity_potential_kWh / 1000),
        // NEW: Blower data
        blower_power_kW: results.annual_results.map(r => r.blower_power_kW),
        blower_energy_MWh: results.annual_results.map(r => r.blower_energy_kWh / 1000)
    };
}

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
    calculateLandfillGas,
    determineClimateZone,
    determineMCF,
    calculateDDOCm,
    calculateCH4_SingleDeposit,
    convertCH4ToNm3h,
    convertCH4ToCO2eq,
    calculateBlowerPower,
    extractGraphDataGasWaste,
    extractGraphDataPowerEnergy,
    IPCC_CONSTANTS,
    DOC_VALUES,
    k_VALUES,
    MCF_VALUES
};
