/**
 * ENHANCED IPCC First-Order Decay (FOD) Model for Landfill Gas Generation
 * 
 * Extends the base calculator with:
 * - Collection efficiency (DegreeCollectionPc)
 * - Collectable gas quantities
 * - Power potential (kW)
 * - Energy potential (GWh, cumulative)
 * - Cumulative gas volumes
 * 
 * @version 2.0.0
 */

// Import base calculator
const baseCalc = require('./fod-calculator.js');

// ============================================================================
// ENERGY AND POWER CONSTANTS
// ============================================================================

const ENERGY_CONSTANTS = {
    // Lower Heating Value of Methane (LHV)
    LHV_METHANE_MJ_PER_NM3: 35.8,      // MJ/Nm³ at standard conditions
    LHV_METHANE_KWH_PER_NM3: 9.944,    // kWh/Nm³ (35.8 MJ / 3.6)
    
    // Typical gas engine efficiency
    DEFAULT_ENGINE_EFFICIENCY: 0.38,    // 38% electrical efficiency
    
    // Unit conversions
    KWH_TO_GWH: 1e-6,                  // 1 GWh = 1,000,000 kWh
    NM3_TO_MILLION_NM3: 1e-6,          // For reporting in millions
    HOURS_PER_YEAR: 8760               // 365 * 24
};

// ============================================================================
// COLLECTION EFFICIENCY CALCULATIONS
// ============================================================================

/**
 * Calculate collectable gas based on collection efficiency
 * @param {number} generatedLFG - Generated LFG in Nm³/h
 * @param {number} degreeCollectionPc - Collection efficiency percentage (0-100)
 * @param {number} currentYear - Current calculation year
 * @param {number} startCollectionYear - Year when collection starts
 * @returns {number} Collectable LFG in Nm³/h
 */
function calculateCollectableGas(generatedLFG, degreeCollectionPc, currentYear, startCollectionYear) {
    // No collection before start year
    if (currentYear < startCollectionYear) {
        return 0;
    }
    
    // Apply collection efficiency
    const collectionFraction = degreeCollectionPc / 100;
    return generatedLFG * collectionFraction;
}

// ============================================================================
// POWER POTENTIAL CALCULATIONS
// ============================================================================

/**
 * Calculate electrical power potential from collectable LFG
 * 
 * Power (kW) = LFG_flow (Nm³/h) × CH4_fraction × LHV (kWh/Nm³) × efficiency
 * 
 * @param {number} collectableLFG - Collectable LFG in Nm³/h
 * @param {number} ch4Fraction - Fraction of CH4 in LFG (default 0.5)
 * @param {number} engineEfficiency - Engine efficiency (default 0.38)
 * @returns {number} Power potential in kW
 */
function calculatePowerPotential(collectableLFG, ch4Fraction = 0.5, engineEfficiency = ENERGY_CONSTANTS.DEFAULT_ENGINE_EFFICIENCY) {
    // LFG flow (Nm³/h) × CH4 fraction = CH4 flow (Nm³/h)
    const ch4Flow = collectableLFG * ch4Fraction;
    
    // CH4 flow × LHV = Thermal power (kW)
    const thermalPower = ch4Flow * ENERGY_CONSTANTS.LHV_METHANE_KWH_PER_NM3;
    
    // Thermal power × efficiency = Electrical power (kW)
    const electricalPower = thermalPower * engineEfficiency;
    
    return electricalPower;
}

/**
 * Calculate annual energy generation
 * @param {number} powerKW - Power in kW
 * @returns {number} Annual energy in kWh
 */
function calculateAnnualEnergy(powerKW) {
    // Assuming continuous operation at average power
    return powerKW * ENERGY_CONSTANTS.HOURS_PER_YEAR;
}

// ============================================================================
// CUMULATIVE CALCULATIONS
// ============================================================================

/**
 * Calculate cumulative values over time
 * @param {Array} annualResults - Array of annual result objects
 * @returns {Array} Enhanced results with cumulative values
 */
function addCumulativeValues(annualResults) {
    let cumulativeGasNm3 = 0;
    let cumulativeEnergyGWh = 0;
    
    return annualResults.map(result => {
        // Add annual collectable gas to cumulative (convert hourly to annual)
        const annualCollectableNm3 = result.collectable_lfg_nm3h * ENERGY_CONSTANTS.HOURS_PER_YEAR;
        cumulativeGasNm3 += annualCollectableNm3;
        
        // Add annual energy to cumulative
        const annualEnergyGWh = result.energy_potential_kwh * ENERGY_CONSTANTS.KWH_TO_GWH;
        cumulativeEnergyGWh += annualEnergyGWh;
        
        return {
            ...result,
            cumulative_gas_nm3: cumulativeGasNm3,
            cumulative_gas_million_nm3: cumulativeGasNm3 * ENERGY_CONSTANTS.NM3_TO_MILLION_NM3,
            cumulative_energy_gwh: cumulativeEnergyGWh
        };
    });
}

// ============================================================================
// MAIN ENHANCED CALCULATION FUNCTION
// ============================================================================

/**
 * Enhanced landfill gas calculation with collection and energy analysis
 * 
 * @param {Object} inputData - Complete input data object
 * @param {Array} inputData.wasteHistory - Historical waste deposits
 * @param {Object} inputData.siteCharacteristics - Landfill characteristics
 * @param {Object} inputData.collectionSystem - Gas collection parameters
 * @param {number} inputData.collectionSystem.degreeCollectionPc - Collection efficiency % (0-100)
 * @param {number} inputData.collectionSystem.startCollectionYear - Year collection starts
 * @param {number} inputData.collectionSystem.engineEfficiency - Engine efficiency (0-1, default 0.38)
 * @param {number} inputData.latitude - Latitude of landfill
 * @param {number} inputData.precipitation - Annual precipitation (mm)
 * @param {number} inputData.projectionYears - Years to project after last deposit
 * @returns {Object} Enhanced calculation results
 */
function calculateLandfillGasEnhanced(inputData) {
    // Validate collection system parameters
    const collectionSystem = {
        degreeCollectionPc: inputData.collectionSystem?.degreeCollectionPc ?? 100,
        startCollectionYear: inputData.collectionSystem?.startCollectionYear ?? Math.min(...inputData.wasteHistory.map(w => w.year)),
        engineEfficiency: inputData.collectionSystem?.engineEfficiency ?? ENERGY_CONSTANTS.DEFAULT_ENGINE_EFFICIENCY,
        ch4Fraction: inputData.collectionSystem?.ch4Fraction ?? 0.5
    };
    
    // Validate collection efficiency
    if (collectionSystem.degreeCollectionPc < 0 || collectionSystem.degreeCollectionPc > 100) {
        throw new Error('DegreeCollectionPc must be between 0 and 100');
    }
    
    // Run base FOD calculation
    const baseResults = baseCalc.calculateLandfillGas(inputData);
    
    // Enhance each annual result with collection and energy data
    const enhancedAnnualResults = baseResults.annual_results.map(result => {
        // Calculate collectable gas
        const collectableLFG = calculateCollectableGas(
            result.lfg_nm3_per_hour,
            collectionSystem.degreeCollectionPc,
            result.year,
            collectionSystem.startCollectionYear
        );
        
        // Calculate power potential
        const powerPotential = calculatePowerPotential(
            collectableLFG,
            collectionSystem.ch4Fraction,
            collectionSystem.engineEfficiency
        );
        
        // Calculate annual energy
        const annualEnergy = calculateAnnualEnergy(powerPotential);
        
        // Find corresponding waste input for this year
        const wasteInput = inputData.wasteHistory.find(w => w.year === result.year);
        const wasteInputMtonnes = wasteInput ? wasteInput.amount / 1e6 : 0;
        
        return {
            ...result,
            waste_input_mtonnes: wasteInputMtonnes,
            collectable_lfg_nm3h: collectableLFG,
            collectable_ch4_nm3h: collectableLFG * collectionSystem.ch4Fraction,
            power_potential_kw: powerPotential,
            energy_potential_kwh: annualEnergy,
            energy_potential_gwh: annualEnergy * ENERGY_CONSTANTS.KWH_TO_GWH
        };
    });
    
    // Add cumulative values
    const finalResults = addCumulativeValues(enhancedAnnualResults);
    
    // Calculate enhanced summary statistics
    const collectableResults = finalResults.filter(r => r.year >= collectionSystem.startCollectionYear);
    
    const peakCollectableProduction = collectableResults.length > 0 
        ? Math.max(...collectableResults.map(r => r.collectable_lfg_nm3h))
        : 0;
    
    const peakCollectableYear = collectableResults.length > 0
        ? collectableResults.find(r => r.collectable_lfg_nm3h === peakCollectableProduction)?.year
        : null;
    
    const peakPower = collectableResults.length > 0
        ? Math.max(...collectableResults.map(r => r.power_potential_kw))
        : 0;
    
    const peakPowerYear = collectableResults.length > 0
        ? collectableResults.find(r => r.power_potential_kw === peakPower)?.year
        : null;
    
    const totalCollectableGas = collectableResults.reduce((sum, r) => sum + (r.collectable_lfg_nm3h * ENERGY_CONSTANTS.HOURS_PER_YEAR), 0);
    const totalEnergy = collectableResults.reduce((sum, r) => sum + r.energy_potential_kwh, 0);
    
    const lastYear = finalResults[finalResults.length - 1];
    
    return {
        metadata: {
            ...baseResults.metadata,
            collection_start_year: collectionSystem.startCollectionYear,
            collection_efficiency_pc: collectionSystem.degreeCollectionPc,
            engine_efficiency_pc: collectionSystem.engineEfficiency * 100,
            ch4_fraction: collectionSystem.ch4Fraction
        },
        summary: {
            ...baseResults.summary,
            // Collectable gas summary
            peak_collectable_lfg_nm3h: peakCollectableProduction,
            peak_collectable_year: peakCollectableYear,
            total_collectable_gas_nm3: totalCollectableGas,
            total_collectable_gas_million_nm3: totalCollectableGas * ENERGY_CONSTANTS.NM3_TO_MILLION_NM3,
            // Power and energy summary
            peak_power_kw: peakPower,
            peak_power_year: peakPowerYear,
            average_power_kw: collectableResults.length > 0 
                ? collectableResults.reduce((sum, r) => sum + r.power_potential_kw, 0) / collectableResults.length
                : 0,
            total_energy_kwh: totalEnergy,
            total_energy_gwh: totalEnergy * ENERGY_CONSTANTS.KWH_TO_GWH,
            total_energy_mwh: totalEnergy / 1000,
            // Final cumulative values
            final_cumulative_gas_million_nm3: lastYear?.cumulative_gas_million_nm3 ?? 0,
            final_cumulative_energy_gwh: lastYear?.cumulative_energy_gwh ?? 0
        },
        annual_results: finalResults
    };
}

// ============================================================================
// HELPER FUNCTIONS FOR DATA EXTRACTION
// ============================================================================

/**
 * Extract data for graphing - Gas vs Waste
 * @param {Object} results - Results from calculateLandfillGasEnhanced
 * @returns {Object} Data arrays for plotting
 */
function extractGraphDataGasWaste(results) {
    return {
        years: results.annual_results.map(r => r.year),
        waste_mtonnes: results.annual_results.map(r => r.waste_input_mtonnes),
        generated_lfg_nm3h: results.annual_results.map(r => r.lfg_nm3_per_hour),
        collectable_lfg_nm3h: results.annual_results.map(r => r.collectable_lfg_nm3h)
    };
}

/**
 * Extract data for graphing - Power vs Energy
 * @param {Object} results - Results from calculateLandfillGasEnhanced
 * @returns {Object} Data arrays for plotting
 */
function extractGraphDataPowerEnergy(results) {
    return {
        years: results.annual_results.map(r => r.year),
        power_kw: results.annual_results.map(r => r.power_potential_kw),
        cumulative_energy_gwh: results.annual_results.map(r => r.cumulative_energy_gwh)
    };
}

/**
 * Format results as table data
 * @param {Object} results - Results from calculateLandfillGasEnhanced
 * @returns {Array} Array of formatted row objects
 */
function formatTableData(results) {
    return results.annual_results.map(r => ({
        year: r.year,
        waste_input_mtonnes: r.waste_input_mtonnes.toFixed(6),
        generated_lfg_nm3h: r.lfg_nm3_per_hour.toFixed(2),
        collectable_lfg_nm3h: r.collectable_lfg_nm3h.toFixed(2),
        cumulative_gas_million_nm3: r.cumulative_gas_million_nm3.toFixed(3),
        power_potential_kw: r.power_potential_kw.toFixed(2),
        energy_potential_gwh: r.energy_potential_gwh.toFixed(4),
        cumulative_energy_gwh: r.cumulative_energy_gwh.toFixed(3)
    }));
}

// ============================================================================
// EXPORT FOR USE
// ============================================================================

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        // Main function
        calculateLandfillGasEnhanced,
        
        // Component functions
        calculateCollectableGas,
        calculatePowerPotential,
        calculateAnnualEnergy,
        addCumulativeValues,
        
        // Helper functions
        extractGraphDataGasWaste,
        extractGraphDataPowerEnergy,
        formatTableData,
        
        // Constants
        ENERGY_CONSTANTS
    };
}
