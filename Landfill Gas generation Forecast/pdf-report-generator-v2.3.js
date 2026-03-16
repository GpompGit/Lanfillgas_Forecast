/**
 * PDF Report Generator for Landfill Gas Analysis
 * Version 2.3
 * 
 * New in v2.3:
 * - Reorganized Flare System section
 * - New Energy Utilization section with engine availability
 * - Blower delta pressure display (conditional)
 * - Grid mix grey emissions parameter
 * - Blower power column in annual table
 * - Gross vs Net carbon credits breakdown
 * - Enhanced parameter organization
 * 
 * Features:
 * - Company branding (logo, name)
 * - Landfill details (name, coordinates, precipitation)
 * - Flare optimization algorithm (1:5 turndown ratio)
 * - Carbon credit calculations from flared gas
 * - Professional disclaimer
 * - Waste composition table with L0 and k values
 */

const PDFDocument = require('pdfkit');
const fs = require('fs');
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Round to nearest 100 for cleaner flare capacity numbers
 */
function roundTo100(value) {
    return Math.round(value / 100) * 100;
}

/**
 * Format number with Swiss thousand separators (apostrophes)
 */
function formatNumber(num, decimals = 0) {
    if (num === null || num === undefined || isNaN(num)) return '0';
    
    const factor = Math.pow(10, decimals);
    const rounded = Math.round(num * factor) / factor;
    
    const parts = rounded.toFixed(decimals).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "'");
    
    return parts.join('.');
}

// ============================================================================
// FLARE OPTIMIZATION ALGORITHM
// ============================================================================

/**
 * Optimize flare configuration based on gas production curve
 * 
 * Strategy:
 * - Flares have 1:5 turndown ratio (max:min flow)
 * - Don't size for absolute peak (will be oversized later)
 * - Use 85% of peak for primary flare sizing
 * - Add additional flares if needed for early/late periods
 * - Maximum 3 flares total
 * 
 * @param {Array} annualResults - Annual gas production data
 * @param {number} flareAvailability - Flare availability factor (default 0.95)
 * @returns {Object} Flare configuration and performance
 */
function optimizeFlareConfiguration(annualResults, flareAvailability = 0.95) {
    // Filter to only periods with gas collection
    const collectableData = annualResults.filter(r => r.collectable_lfg_nm3h > 0);
    
    if (collectableData.length === 0) {
        return {
            flares: [],
            totalCapacity: 0,
            averageCoverage: 0,
            annualFlared: annualResults.map(r => ({ 
                ...r, 
                flared_lfg_nm3h: 0, 
                flared_ch4_tonnes: 0,
                unflared_lfg_nm3h: 0 
            }))
        };
    }
    
    const peakFlow = Math.max(...collectableData.map(r => r.collectable_lfg_nm3h));
    const avgFlow = collectableData.reduce((sum, r) => sum + r.collectable_lfg_nm3h, 0) / collectableData.length;
    
    // Primary flare: 85% of peak (rounded to nearest 100)
    const primaryFlareMax = roundTo100(peakFlow * 0.85);
    const primaryFlareMin = primaryFlareMax / 5; // 1:5 turndown
    
    const flares = [{
        capacity: primaryFlareMax,
        minFlow: primaryFlareMin,
        activeYears: []
    }];
    
    // Calculate coverage with primary flare
    let totalFlowCaptured = 0;
    let totalFlowAvailable = 0;
    
    const annualFlared = annualResults.map(r => {
        if (r.collectable_lfg_nm3h === 0) {
            return { 
                ...r, 
                flared_lfg_nm3h: 0, 
                flared_ch4_tonnes: 0,
                unflared_lfg_nm3h: 0
            };
        }
        
        totalFlowAvailable += r.collectable_lfg_nm3h;
        
        // Primary flare can handle flow if within operating range
        let flared = 0;
        if (r.collectable_lfg_nm3h >= primaryFlareMin && r.collectable_lfg_nm3h <= primaryFlareMax) {
            flared = r.collectable_lfg_nm3h * flareAvailability;
            flares[0].activeYears.push(r.year);
        } else if (r.collectable_lfg_nm3h > primaryFlareMax) {
            flared = primaryFlareMax * flareAvailability;
            flares[0].activeYears.push(r.year);
        }
        // If flow < primaryFlareMin, cannot operate efficiently
        
        totalFlowCaptured += flared;
        
        // Convert flared LFG to CH4
        const ch4Fraction = 0.5; // Assume 50% CH4 in LFG
        const flaredCH4_nm3h = flared * ch4Fraction;
        const flaredCH4_tonnes = flaredCH4_nm3h * 8760 / 1000 * 0.717; // Convert to tonnes/year
        
        return {
            ...r,
            flared_lfg_nm3h: flared,
            flared_ch4_tonnes: flaredCH4_tonnes,
            unflared_lfg_nm3h: r.collectable_lfg_nm3h - flared
        };
    });
    
    const primaryCoverage = totalFlowAvailable > 0 ? totalFlowCaptured / totalFlowAvailable : 0;
    
    // Add secondary flare if needed for low flows
    if (primaryCoverage < 0.90) {
        const lowFlowPeriods = collectableData.filter(r => r.collectable_lfg_nm3h < primaryFlareMin && r.collectable_lfg_nm3h > 0);
        
        if (lowFlowPeriods.length > 0) {
            const typicalLowFlow = Math.max(...lowFlowPeriods.map(r => r.collectable_lfg_nm3h));
            const secondaryFlareMax = roundTo100(typicalLowFlow * 1.2);
            const secondaryFlareMin = secondaryFlareMax / 5;
            
            flares.push({
                capacity: secondaryFlareMax,
                minFlow: secondaryFlareMin,
                activeYears: []
            });
            
            // Recalculate with secondary flare
            totalFlowCaptured = 0;
            
            annualFlared.forEach((r, idx) => {
                if (r.collectable_lfg_nm3h === 0) return;
                
                let flared = 0;
                
                // Try primary flare first
                if (r.collectable_lfg_nm3h >= primaryFlareMin && r.collectable_lfg_nm3h <= primaryFlareMax) {
                    flared = r.collectable_lfg_nm3h * flareAvailability;
                    flares[0].activeYears.push(r.year);
                } else if (r.collectable_lfg_nm3h > primaryFlareMax) {
                    flared = primaryFlareMax * flareAvailability;
                    flares[0].activeYears.push(r.year);
                } else if (r.collectable_lfg_nm3h >= secondaryFlareMin && r.collectable_lfg_nm3h < primaryFlareMin) {
                    // Use secondary for low flows
                    flared = r.collectable_lfg_nm3h * flareAvailability;
                    flares[1].activeYears.push(r.year);
                }
                
                totalFlowCaptured += flared;
                
                const ch4Fraction = 0.5;
                const flaredCH4_nm3h = flared * ch4Fraction;
                const flaredCH4_tonnes = flaredCH4_nm3h * 8760 / 1000 * 0.717;
                
                annualFlared[idx].flared_lfg_nm3h = flared;
                annualFlared[idx].flared_ch4_tonnes = flaredCH4_tonnes;
                annualFlared[idx].unflared_lfg_nm3h = r.collectable_lfg_nm3h - flared;
            });
        }
    }
    
    // Remove duplicate years from activeYears
    flares.forEach(flare => {
        flare.activeYears = [...new Set(flare.activeYears)].sort((a, b) => a - b);
    });
    
    const totalCapacity = flares.reduce((sum, f) => sum + f.capacity, 0);
    const averageCoverage = totalFlowAvailable > 0 ? totalFlowCaptured / totalFlowAvailable : 0;
    
    return {
        flares,
        totalCapacity,
        averageCoverage,
        annualFlared
    };
}

// ============================================================================
// CARBON CREDITS CALCULATION
// ============================================================================

/**
 * Calculate carbon credits from flared methane
 * Updated for v2.3: Now deducts blower grid emissions from gross credits
 * 
 * @param {Array} annualFlared - Annual results with flared gas data
 * @param {number} flareCombustionEfficiency - CH4 destruction efficiency (default 0.99)
 * @param {number} totalBlowerEmissions - Total blower grid emissions to deduct (tonnes CO2eq)
 * @returns {Object} Carbon credit calculations
 */
function calculateCarbonCredits(annualFlared, flareCombustionEfficiency = 0.99, totalBlowerEmissions = 0, options = {}) {
    const CH4_GWP = 28;  // 100-year Global Warming Potential for CH4
    const CO2_GWP = 1;   // CO2 baseline
    const FLARE_EFFICIENCY = flareCombustionEfficiency;

    // PACM INDA: applies to flare-only projects (no energy generation) from 2031 onwards
    // 2% compounding reduction per year after 2030
    const applyINDA = options.energyGeneration === false;
    const INDA_RATE = 0.02;  // 2% per year
    const INDA_BASE_YEAR = 2030;

    const annualCredits = annualFlared
        .filter(r => r.flared_ch4_tonnes > 0)
        .map(r => {
            // CH4 destroyed = flared CH4 × efficiency
            const ch4Destroyed = r.flared_ch4_tonnes * FLARE_EFFICIENCY;

            // Avoided emissions (if CH4 had been released to atmosphere)
            const avoidedEmissions = ch4Destroyed * CH4_GWP;

            // CO2 emitted from flare combustion: CH4 + 2O2 -> CO2 + 2H2O
            // Molecular weight ratio: 44/16 = 2.75
            const co2Emitted = ch4Destroyed * (44/16) * CO2_GWP;

            // Raw credits (before any deductions)
            const rawCredits = avoidedEmissions - co2Emitted;

            // PACM INDA Factor: compounding 2% reduction per year after 2030
            let indaFactor = 0;
            let indaAdjustment = 0;
            if (applyINDA && r.year > INDA_BASE_YEAR) {
                const yearsAfter = r.year - INDA_BASE_YEAR;
                indaFactor = yearsAfter * INDA_RATE;  // 2%, 4%, 6%... (linear accumulation)
                indaAdjustment = rawCredits * indaFactor;
            }

            // Gross credits = raw credits - INDA adjustment
            const grossCredits = rawCredits - indaAdjustment;

            return {
                year: r.year,
                flared_ch4_tonnes: r.flared_ch4_tonnes,
                ch4_destroyed_tonnes: ch4Destroyed,
                avoided_emissions_tco2eq: avoidedEmissions,
                co2_emitted_tco2eq: co2Emitted,
                raw_carbon_credits_tco2eq: rawCredits,
                inda_factor: indaFactor,
                inda_adjustment_tco2eq: indaAdjustment,
                gross_carbon_credits_tco2eq: grossCredits
            };
        });

    const totalRawCredits = annualCredits.reduce((sum, c) => sum + c.raw_carbon_credits_tco2eq, 0);
    const totalINDAadjustment = annualCredits.reduce((sum, c) => sum + c.inda_adjustment_tco2eq, 0);
    const totalGrossCredits = annualCredits.reduce((sum, c) => sum + c.gross_carbon_credits_tco2eq, 0);

    // Deduct blower emissions
    const totalNetCredits = totalGrossCredits - totalBlowerEmissions;

    // Prorate blower emissions across years for annual breakdown
    const blowerEmissionsPerYear = annualCredits.length > 0
        ? totalBlowerEmissions / annualCredits.length
        : 0;

    const annualCreditsWithNet = annualCredits.map(c => ({
        ...c,
        blower_emissions_tco2eq: blowerEmissionsPerYear,
        net_carbon_credits_tco2eq: c.gross_carbon_credits_tco2eq - blowerEmissionsPerYear
    }));

    return {
        indaApplied: applyINDA,
        totalRawCredits: totalRawCredits,
        totalINDAadjustment: totalINDAadjustment,
        totalGrossCredits: totalGrossCredits,
        blowerEmissionsDeduction: totalBlowerEmissions,
        totalNetCredits: totalNetCredits,
        avgAnnualCredits: annualCredits.length > 0 ? totalNetCredits / annualCredits.length : 0,
        annualCredits: annualCreditsWithNet
    };
}

// ============================================================================
// CHART GENERATION
// ============================================================================

/**
 * Generate chart image for LFG vs Waste
 */
async function generateGasWasteChart(graphData, width = 700, height = 350) {
    const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });
    
    const configuration = {
        type: 'line',
        data: {
            labels: graphData.years,
            datasets: [
                {
                    label: 'Waste Deposited (tonnes/year)',
                    data: graphData.waste_deposited,
                    type: 'bar',
                    borderColor: 'rgb(255, 159, 64)',
                    backgroundColor: 'rgba(255, 159, 64, 0.7)',
                    yAxisID: 'y1',
                    order: 3
                },
                {
                    label: 'LFG Generated (Nm³/h)',
                    data: graphData.lfg_generated_nm3h,
                    borderColor: 'rgb(75, 192, 192)',
                    backgroundColor: 'rgba(75, 192, 192, 0)',
                    yAxisID: 'y',
                    tension: 0.4,
                    borderWidth: 2,
                    fill: false,
                    pointRadius: 0,
                    order: 2
                },
                {
                    label: 'Collectable LFG (Nm³/h)',
                    data: graphData.collectable_lfg_nm3h,
                    borderColor: 'rgb(54, 162, 235)',
                    backgroundColor: 'rgba(54, 162, 235, 0)',
                    yAxisID: 'y',
                    tension: 0.4,
                    borderWidth: 2,
                    fill: false,
                    pointRadius: 0,
                    order: 1
                },
                {
                    label: 'Flared LFG (Nm³/h)',
                    data: graphData.flared_lfg_nm3h || graphData.collectable_lfg_nm3h,
                    borderColor: 'rgb(255, 99, 132)',
                    backgroundColor: 'rgba(255, 99, 132, 0.2)',
                    yAxisID: 'y',
                    tension: 0.4,
                    borderWidth: 2,
                    fill: true,
                    pointRadius: 0,
                    order: 0
                }
            ]
        },
        options: {
            responsive: false,
            plugins: {
                title: {
                    display: true,
                    text: 'Landfill Gas Generation & Waste Input',
                    font: { size: 16 }
                },
                legend: {
                    display: true,
                    position: 'bottom'
                }
            },
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: {
                        display: true,
                        text: 'LFG Flow (Nm³/h)'
                    },
                    beginAtZero: true
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    title: {
                        display: true,
                        text: 'Waste (tonnes/year)'
                    },
                    beginAtZero: true,
                    grid: {
                        drawOnChartArea: false
                    }
                }
            }
        }
    };
    
    return await chartJSNodeCanvas.renderToBuffer(configuration);
}

/**
 * Generate chart image for Power vs Energy
 * Shows power declining and cumulative energy increasing over time
 */
async function generatePowerEnergyChart(graphData, width = 700, height = 350) {
    const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });
    
    // Calculate cumulative energy
    const cumulativeEnergy = [];
    let cumulative = 0;
    graphData.electricity_potential_MWh.forEach(value => {
        cumulative += value;
        cumulativeEnergy.push(cumulative);
    });
    
    const configuration = {
        type: 'line',
        data: {
            labels: graphData.years,
            datasets: [
                {
                    label: 'Power Potential (kW)',
                    data: graphData.power_potential_kW,
                    borderColor: 'rgb(54, 162, 235)',
                    backgroundColor: 'rgba(54, 162, 235, 0.2)',
                    yAxisID: 'y',
                    tension: 0.4,
                    borderWidth: 2,
                    fill: true,
                    pointRadius: 0
                },
                {
                    label: 'Cumulative Energy (MWh)',
                    data: cumulativeEnergy,
                    borderColor: 'rgb(255, 99, 132)',
                    backgroundColor: 'rgba(255, 99, 132, 0)',
                    yAxisID: 'y1',
                    tension: 0.4,
                    borderWidth: 2,
                    fill: false,
                    pointRadius: 0
                }
            ]
        },
        options: {
            responsive: false,
            plugins: {
                title: {
                    display: true,
                    text: 'Power vs Cumulative Energy',
                    font: { size: 16 }
                },
                legend: {
                    display: true,
                    position: 'bottom'
                }
            },
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: {
                        display: true,
                        text: 'Power (kW)'
                    },
                    beginAtZero: true
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    title: {
                        display: true,
                        text: 'Cumulative Energy (MWh)'
                    },
                    beginAtZero: true,
                    grid: {
                        drawOnChartArea: false
                    }
                }
            }
        }
    };
    
    return await chartJSNodeCanvas.renderToBuffer(configuration);
}

// ============================================================================
// PDF GENERATION
// ============================================================================

/**
 * Generate complete PDF report
 * 
 * @param {Object} results - Calculation results from FOD calculator
 * @param {Object} graphData - Data for charts
 * @param {string} outputPath - Path to save PDF
 * @param {Object} projectInfo - Project metadata
 * @param {string} logoPath - Path to company logo (optional)
 * @returns {Promise<string>} Path to generated PDF
 */
async function generatePDFReport(results, graphData, outputPath, projectInfo, logoPath = null) {
    return new Promise(async (resolve, reject) => {
        try {
            const doc = new PDFDocument({ 
                size: 'A4', 
                margin: 30,
                info: {
                    Title: `Landfill Gas Analysis - ${projectInfo.landfillName}`,
                    Author: projectInfo.author || 'TrustVal GmbH',
                    Subject: 'Landfill Gas Generation Forecast',
                    Keywords: 'landfill gas, FOD, IPCC, carbon credits'
                }
            });
            
            const stream = fs.createWriteStream(outputPath);
            doc.pipe(stream);
            
            // Helper function to add logo and company name on any page
            const addLogoHeader = () => {
                const savedY = yPos;
                doc.fontSize(10).font('Helvetica-Bold');
                doc.text(projectInfo.author || 'TrustVal GmbH', 30, 15);
                
                // Add logo on the right if provided
                if (logoPath && fs.existsSync(logoPath)) {
                    try {
                        doc.image(logoPath, 480, 10, { width: 80 });  // Removed height constraint to maintain aspect ratio
                    } catch (err) {
                        console.log('Could not load logo:', err.message);
                    }
                }
                
                // Ensure yPos starts below logo area
                if (yPos < 45) {
                    yPos = 45;  // Start content below logo
                } else {
                    yPos = savedY;  // Restore if already lower
                }
            };
            
            // Track page count - we'll add "Page X of 5" as we go
            // Report is always 5 pages: Summary, Charts, Annual Results (1-2 pages), Disclaimer
            let currentPageNum = 1;
            const totalPages = 5;  // Hardcoded - report structure is fixed
            
            // Helper to add page number
            const addPageNumber = () => {
                const savedY = yPos;
                
                doc.fontSize(8).fillColor('#666666');
                doc.text(
                    `Page ${currentPageNum} of ${totalPages}`,
                    0,
                    doc.page.height - 40,
                    {
                        width: doc.page.width - 60,
                        align: 'right'
                    }
                );
                doc.fillColor('#000000');
                yPos = savedY;
                currentPageNum++;
            };
            
            let yPos = 30;
            
            // ================================================================
            // HEADER WITH LOGO AND COMPANY NAME (PAGE 1)
            // ================================================================
            
            doc.fontSize(16).font('Helvetica-Bold');
            doc.text(projectInfo.author || 'TrustVal GmbH', 30, yPos);
            
            // Add logo on the right if provided
            if (logoPath && fs.existsSync(logoPath)) {
                try {
                    doc.image(logoPath, 480, yPos - 5, { width: 80 });
                } catch (err) {
                    console.log('Could not load logo:', err.message);
                }
            }
            
            yPos += 30;
            
            // Title - smaller to avoid logo overlap
            doc.fontSize(16).font('Helvetica-Bold');
            doc.text('LANDFILL GAS GENERATION FORECAST', 30, yPos, { align: 'center' });
            yPos += 30;
            
            doc.moveTo(30, yPos).lineTo(565, yPos).stroke();
            yPos += 20;
            
            // ================================================================
            // SITE PARAMETERS
            // ================================================================
            
            doc.fontSize(11).font('Helvetica-Bold').text('SITE PARAMETERS', 30, yPos, { underline: true });
            yPos += 20;
            
            doc.fontSize(9).font('Helvetica');
            
            doc.text(`Landfill Name: ${projectInfo.landfillName || 'N/A'}`, 35, yPos);
            yPos += 15;
            
            doc.text(`Location: ${projectInfo.location || 'N/A'}`, 35, yPos);
            yPos += 15;
            
            if (projectInfo.coordinates) {
                const lat = projectInfo.coordinates.latitude;
                const lon = projectInfo.coordinates.longitude;
                const latDir = lat >= 0 ? 'N' : 'S';
                const lonDir = lon >= 0 ? 'E' : 'W';
                doc.text(`Coordinates: ${Math.abs(lat).toFixed(4)}°${latDir}, ${Math.abs(lon).toFixed(4)}°${lonDir}`, 35, yPos);
                yPos += 15;
            }
            
            if (projectInfo.meanAnnualTemperature !== undefined) {
                doc.text(`Mean Annual Temperature: ${projectInfo.meanAnnualTemperature}°C`, 35, yPos);
                yPos += 15;
            }
            
            if (projectInfo.annualPrecipitation) {
                doc.text(`Annual Precipitation: ${projectInfo.annualPrecipitation} mm/year`, 35, yPos);
                yPos += 15;
            }
            
            doc.text(`Climate Zone: ${results.metadata.climateZone.replace('_', ' ')}`, 35, yPos);
            yPos += 15;

            if (projectInfo.creditingPeriod) {
                doc.text(`Crediting Period: ${projectInfo.creditingPeriod.start} - ${projectInfo.creditingPeriod.end}`, 35, yPos);
                yPos += 15;
            }

            yPos += 5;
            
            // ================================================================
            // COLLECTION SYSTEM
            // ================================================================
            
            doc.fontSize(11).font('Helvetica-Bold').text('COLLECTION SYSTEM', 30, yPos, { underline: true });
            yPos += 18;  // Reduced from 20
            
            doc.fontSize(9).font('Helvetica');
            
            doc.text(`Collection Efficiency: ${results.metadata.collectionEfficiency_pc.toFixed(1)}%`, 35, yPos);
            yPos += 12;  // Reduced from 15
            
            doc.text(`Start Collection Year: ${results.metadata.collectionStartYear}`, 35, yPos);
            yPos += 12;  // Reduced from 15
            
            doc.text(`CH4 Fraction in LFG: ${(results.metadata.ch4Fraction * 100).toFixed(1)}%`, 35, yPos);
            yPos += 20;  // Reduced from 25
            
            // ================================================================
            // FLARE SYSTEM (REORGANIZED in v2.3)
            // ================================================================
            
            doc.fontSize(11).font('Helvetica-Bold').text('FLARE SYSTEM', 30, yPos, { underline: true });
            yPos += 18;  // Reduced from 20
            
            doc.fontSize(9).font('Helvetica');
            
            // Flare availability
            if (projectInfo.flareAvailability !== undefined) {
                doc.text(`Flare Availability: ${(projectInfo.flareAvailability * 100).toFixed(1)}%`, 35, yPos);
                yPos += 15;
            }
            
            // Flare combustion efficiency
            if (projectInfo.flareCombustionEfficiency !== undefined) {
                doc.text(`Flare Combustion Efficiency: ${(projectInfo.flareCombustionEfficiency * 100).toFixed(1)}%`, 35, yPos);
                yPos += 15;
            }
            
            // Blower delta pressure (show in Flare System section for ALL cases)
            if (projectInfo.blowerDeltaPressure !== undefined) {
                const mode = projectInfo.energyGenerationEnabled !== false ? 'Engine Mode' : 'Flare Mode';
                doc.text(`Blower Delta Pressure (${mode}): ${projectInfo.blowerDeltaPressure} mbar`, 35, yPos);
                yPos += 15;
            }
            
            // Blower suggested installed power (based on peak flow)
            if (results.annual_results && results.annual_results.length > 0) {
                const peakBlowerPower = Math.max(...results.annual_results.map(r => r.blower_power_kW || 0));
                if (peakBlowerPower > 0) {
                    doc.text(`Blower Suggested Installed Power: ${peakBlowerPower.toFixed(1)} kW`, 35, yPos);
                    yPos += 15;
                }
            }
            
            yPos += 5;
            
            // Flare configuration
            if (results.flareConfig) {
                const flareConfig = results.flareConfig;
                
                doc.font('Helvetica-Bold').text('Recommended Flare Configuration:', 35, yPos);
                yPos += 15;
                
                doc.font('Helvetica');
                doc.text(`Number of Flares: ${flareConfig.flares.length}`, 40, yPos);
                yPos += 15;
                
                flareConfig.flares.forEach((flare, idx) => {
                    const installYear = flare.activeYears.length > 0 ? flare.activeYears[0] : 'TBD';
                    doc.text(`  ${idx + 1}. Flare ${idx + 1}: ${flare.minFlow} - ${flare.capacity} Nm³/h (Install: ${installYear})`, 40, yPos);
                    yPos += 15;
                });
                
                doc.text(`Total Capacity: ${formatNumber(flareConfig.totalCapacity, 0)} Nm³/h`, 40, yPos);
                yPos += 15;
                
                doc.text(`Average Coverage: ${(flareConfig.averageCoverage * 100).toFixed(1)}%`, 40, yPos);
                yPos += 15;
            }
            
            yPos += 8;  // Reduced from 10
            
            // ================================================================
            // ENERGY UTILIZATION (NEW/ENHANCED in v2.3)
            // ================================================================
            
            doc.fontSize(11).font('Helvetica-Bold').text('ENERGY UTILIZATION', 30, yPos, { underline: true });
            yPos += 18;  // Reduced from 20
            
            doc.fontSize(9).font('Helvetica');
            
            // Energy generation status
            const energyStatus = projectInfo.energyGenerationEnabled !== false ? 'YES' : 'NO';
            doc.text(`Energy Generation: ${energyStatus}`, 35, yPos);
            yPos += 12;  // Reduced from 15
            
            if (projectInfo.energyGenerationEnabled !== false) {
                // Show engine parameters only if energy generation is enabled
                
                if (projectInfo.engineAvailability !== undefined) {
                    doc.text(`Engine Availability: ${(projectInfo.engineAvailability * 100).toFixed(1)}%`, 35, yPos);
                    yPos += 12;  // Reduced from 15
                }
                
                doc.text(`Engine Efficiency: ${results.metadata.engineEfficiency_pc.toFixed(1)}%`, 35, yPos);
                yPos += 12;  // Reduced from 15
                
                if (projectInfo.startYearElectricityProduction !== undefined) {
                    doc.text(`Start Year Electricity Production: ${projectInfo.startYearElectricityProduction}`, 35, yPos);
                    yPos += 12;  // Reduced from 15
                }
            }
            
            // Grid emissions (always shown, as blower runs regardless)
            if (projectInfo.gridMixGreyEmissions !== undefined) {
                doc.text(`Grid Mix Grey Emissions: ${projectInfo.gridMixGreyEmissions} g CO2eq/kWh`, 35, yPos);
                yPos += 12;  // Reduced from 15
            }
            
            yPos += 5;
            
            // Add explanatory notes
            doc.fontSize(8).fillColor('#666666');
            
            if (projectInfo.energyGenerationEnabled !== false && projectInfo.engineAvailability !== undefined) {
                doc.text('Note: Engine availability represents operational uptime accounting for maintenance and downtime.', 35, yPos, {
                    width: 520,
                    align: 'left'
                });
                yPos += 18;
            }
            
            doc.text('Grid emissions are calculated from blower parasitic load using the specified grid mix factor.', 35, yPos, {
                width: 520,
                align: 'left'
            });
            yPos += 25;
            
            doc.fillColor('#000000');
            doc.fontSize(9).font('Helvetica');
            
            // ================================================================
            // SUMMARY RESULTS (ENHANCED in v2.3)
            // ================================================================
            
            doc.fontSize(11).font('Helvetica-Bold').text('SUMMARY RESULTS', 30, yPos, { underline: true });
            yPos += 20;
            
            doc.fontSize(9).font('Helvetica');
            
            // Methane generation
            doc.text(`Total CH4 Generated: ${formatNumber(results.totals.total_ch4_tonnes, 0)} tonnes`, 35, yPos);
            yPos += 15;
            
            doc.text(`Total Collectable CH4: ${formatNumber(results.totals.total_collectable_ch4_tonnes, 0)} tonnes`, 35, yPos);
            yPos += 20;
            
            // Energy production (with availability note)
            doc.text(`Total Electricity Potential: ${formatNumber(results.totals.total_electricity_MWh, 0)} MWh`, 35, yPos);
            yPos += 12;
            
            if (projectInfo.engineAvailability !== undefined && projectInfo.energyGenerationEnabled !== false) {
                doc.fontSize(8).fillColor('#666666');
                doc.text(`(Includes ${(projectInfo.engineAvailability * 100).toFixed(0)}% engine availability factor)`, 35, yPos);
                yPos += 18;
                doc.fontSize(9).fillColor('#000000');
            } else {
                yPos += 5;
            }
            
            // Blower consumption (NEW in v2.3)
            if (results.totals.total_blower_energy_kWh !== undefined) {
                doc.text(`Total Blower Energy Consumption: ${formatNumber(results.totals.total_blower_energy_kWh / 1000, 0)} MWh`, 35, yPos);
                yPos += 15;
            }
            
            if (results.totals.total_blower_emissions_tCO2eq !== undefined) {
                doc.text(`Total Blower Grid Emissions: ${formatNumber(results.totals.total_blower_emissions_tCO2eq, 0)} tonnes CO2eq`, 35, yPos);
                yPos += 15;
                
                // Show grid mix factor used
                if (projectInfo.gridMixGreyEmissions !== undefined) {
                    doc.fontSize(8).fillColor('#666666');
                    doc.text(`(Grid Mix: ${projectInfo.gridMixGreyEmissions} g CO2eq/kWh)`, 35, yPos);
                    yPos += 18;
                    doc.fontSize(9).fillColor('#000000');
                } else {
                    yPos += 5;
                }
            }
            
            // Carbon credits (with gross/net breakdown)
            if (results.carbonCredits) {
                doc.text(`Raw Carbon Credits: ${formatNumber(results.carbonCredits.totalRawCredits, 0)} tonnes CO2eq`, 35, yPos);
                yPos += 15;

                // PACM INDA adjustment (flare-only projects)
                if (results.carbonCredits.indaApplied && results.carbonCredits.totalINDAadjustment > 0) {
                    doc.text(`PACM INDA Adjustment: -${formatNumber(results.carbonCredits.totalINDAadjustment, 0)} tonnes CO2eq (2% compounding from 2031)`, 35, yPos);
                    yPos += 15;
                }

                doc.text(`Gross Carbon Credits: ${formatNumber(results.carbonCredits.totalGrossCredits, 0)} tonnes CO2eq`, 35, yPos);
                yPos += 15;

                if (results.carbonCredits.blowerEmissionsDeduction !== undefined) {
                    doc.text(`Blower Emissions (Deducted): ${formatNumber(results.carbonCredits.blowerEmissionsDeduction, 0)} tonnes CO2eq`, 35, yPos);
                    yPos += 15;
                }

                doc.fontSize(10).fillColor('#0066CC').font('Helvetica-Bold');
                doc.text(`Net Carbon Credits: ${formatNumber(results.carbonCredits.totalNetCredits, 0)} tonnes CO2eq`, 35, yPos);
                yPos += 20;

                doc.fontSize(9).fillColor('#000000').font('Helvetica');

                doc.text(`Average Annual Net Credits: ${formatNumber(results.carbonCredits.avgAnnualCredits, 0)} tonnes CO2eq/year`, 35, yPos);
                yPos += 15;
            }
            
            yPos += 5;  // Reduced from 10
            
            // Analysis period - moved here from after summary
            const projYears = results.metadata.projectionYears || 15;
            doc.text(`Analysis Period: ${results.metadata.startYear} - ${results.metadata.projectionEndYear}`, 35, yPos);
            yPos += 20;  // Reduced from 25
            
            // Check if we need a new page before waste composition table
            if (yPos > 680) {  // Increased threshold from 650 to 680
                addPageNumber(); // Add page number before new page
                doc.addPage();
                yPos = 30;
                addLogoHeader(); // Add logo on new page
            }
            
            // ================================================================
            // WASTE COMPOSITION TABLE
            // ================================================================
            
            doc.fontSize(11).font('Helvetica-Bold').text('WASTE COMPOSITION & PARAMETERS', 30, yPos, { underline: true });
            yPos += 20;
            
            if (projectInfo.wasteComposition && projectInfo.kValues && projectInfo.l0Values) {
                const tableStartY = yPos;
                const colWidths = [200, 100, 100, 100];
                const rowHeight = 20;  // Increased for multi-line headers
                
                // Header
                doc.fontSize(8).font('Helvetica-Bold');
                
                // Column 1: Waste Type
                doc.rect(30, yPos, colWidths[0], rowHeight).fillAndStroke('#4472C4', '#000000');
                doc.fillColor('#FFFFFF').text('Waste Type', 35, yPos + 6, { width: colWidths[0] - 10 });
                
                // Column 2: Composition (%)
                let xPos = 30 + colWidths[0];
                doc.rect(xPos, yPos, colWidths[1], rowHeight).fillAndStroke('#4472C4', '#000000');
                doc.fillColor('#FFFFFF').text('Composition\n(%)', xPos + 5, yPos + 3, { width: colWidths[1] - 10, align: 'center' });
                
                // Column 3: L0
                xPos += colWidths[1];
                doc.rect(xPos, yPos, colWidths[2], rowHeight).fillAndStroke('#4472C4', '#000000');
                doc.fillColor('#FFFFFF').text('L0\n[m3 CH4/ton waste]', xPos + 5, yPos + 2, { width: colWidths[2] - 10, align: 'center', lineGap: -2 });
                
                // Column 4: k
                xPos += colWidths[2];
                doc.rect(xPos, yPos, colWidths[3], rowHeight).fillAndStroke('#4472C4', '#000000');
                doc.fillColor('#FFFFFF').text('k\n[1/year]', xPos + 5, yPos + 3, { width: colWidths[3] - 10, align: 'center' });
                
                yPos += rowHeight;
                
                // Data rows
                doc.font('Helvetica').fillColor('#000000');
                let rowIndex = 0;
                
                for (const [wasteType, percentage] of Object.entries(projectInfo.wasteComposition)) {
                    const bgColor = rowIndex % 2 === 0 ? '#FFFFFF' : '#F0F0F0';
                    
                    // Waste type name
                    doc.rect(30, yPos, colWidths[0], rowHeight).fillAndStroke(bgColor, '#CCCCCC');
                    doc.fillColor('#000000').text(wasteType.replace(/_/g, ' '), 35, yPos + 5, { width: colWidths[0] - 10 });
                    
                    // Composition %
                    xPos = 30 + colWidths[0];
                    doc.rect(xPos, yPos, colWidths[1], rowHeight).fillAndStroke(bgColor, '#CCCCCC');
                    doc.fillColor('#000000').text(`${percentage.toFixed(1)}%`, xPos + 5, yPos + 5, { width: colWidths[1] - 10, align: 'center' });
                    
                    // L0 value
                    xPos += colWidths[1];
                    const l0 = projectInfo.l0Values[wasteType];
                    doc.rect(xPos, yPos, colWidths[2], rowHeight).fillAndStroke(bgColor, '#CCCCCC');
                    doc.fillColor('#000000').text(l0 ? l0.toFixed(3) : '-', xPos + 5, yPos + 5, { width: colWidths[2] - 10, align: 'center' });
                    
                    // k value
                    xPos += colWidths[2];
                    const k = projectInfo.kValues[wasteType];
                    doc.rect(xPos, yPos, colWidths[3], rowHeight).fillAndStroke(bgColor, '#CCCCCC');
                    doc.fillColor('#000000').text(k ? k.toFixed(3) : '-', xPos + 5, yPos + 5, { width: colWidths[3] - 10, align: 'center' });
                    
                    yPos += rowHeight;
                    rowIndex++;
                }
                
                yPos += 15;
                
                // Table notes
                doc.fontSize(7).fillColor('#666666');
                doc.text('L0 = Methane generation potential (m³ CH4/tonne waste)', 30, yPos);
                yPos += 10;
                doc.text('k = Methane generation rate constant (1/year)', 30, yPos);
                yPos += 10;
                doc.text(`Climate zone: ${results.metadata.climateZone.replace('_', ' ')}`, 30, yPos);
                yPos += 20;
                
                // IPCC Parameters section
                doc.fontSize(9).fillColor('#000000').font('Helvetica-Bold');
                doc.text('IPCC Model Parameters:', 30, yPos);
                yPos += 15;
                
                doc.fontSize(8).font('Helvetica').fillColor('#000000');
                
                if (projectInfo.managementClassificationName) {
                    doc.text(`Management Classification: ${projectInfo.managementClassificationName}`, 35, yPos);
                    yPos += 12;
                }
                
                doc.text(`MCF (Methane Correction Factor): ${results.metadata.MCF}`, 35, yPos);
                yPos += 12;
                
                doc.text(`DOCf (Fraction of DOC dissimilated): 0.5`, 35, yPos);
                yPos += 12;
                
                doc.text(`OX (Oxidation factor): 0.1 (10%)`, 35, yPos);
                yPos += 12;
                
                doc.text(`CH4 GWP (100-year Global Warming Potential): ${results.metadata.ch4GWP}`, 35, yPos);
                yPos += 12;
                
                doc.text(`F (Fraction of CH4 in landfill gas): 0.5 (50%)`, 35, yPos);
                yPos += 20;
                
                doc.fillColor('#000000').fontSize(9);
            }
            
            addPageNumber(); // Add "Page 1" footer
            
            // ================================================================
            // NEW PAGE: CHARTS
            // ================================================================
            
            doc.addPage();
            yPos = 30;
            
            addLogoHeader(); // Add logo on page 2
            
            yPos = 50; // Start content below logo
            
            doc.fontSize(14).font('Helvetica-Bold');
            doc.text('ANALYSIS CHARTS', 30, yPos, { align: 'center' });
            yPos += 30;
            
            // Generate and add Gas vs Waste chart
            const gasWasteChartBuffer = await generateGasWasteChart(graphData.gasWaste);
            doc.image(gasWasteChartBuffer, 30, yPos, { width: 535 });
            yPos += 280;
            
            // Generate and add Power vs Energy chart
            const powerEnergyChartBuffer = await generatePowerEnergyChart(graphData.powerEnergy);
            doc.image(powerEnergyChartBuffer, 30, yPos, { width: 535 });
            
            addPageNumber(); // Add "Page 2" footer
            
            // ================================================================
            // NEW PAGE: ANNUAL RESULTS TABLE
            // ================================================================
            
            doc.addPage();
            yPos = 30;
            
            addLogoHeader(); // Add logo on page 3
            
            yPos = 50; // Start content below logo
            
            doc.fontSize(14).font('Helvetica-Bold');
            doc.text('ANNUAL RESULTS', 30, yPos, { align: 'center' });
            yPos += 25;
            
            // Enrich annual results with carbon credits data
            const indaApplied = results.carbonCredits?.indaApplied || false;
            const enrichedResults = results.annual_results.map(row => {
                const creditData = results.carbonCredits?.annualCredits.find(c => c.year === row.year);
                return {
                    ...row,
                    raw_carbon_credits_tco2eq: creditData?.raw_carbon_credits_tco2eq || 0,
                    inda_factor: creditData?.inda_factor || 0,
                    inda_adjustment_tco2eq: creditData?.inda_adjustment_tco2eq || 0,
                    carbon_credits_tco2eq: creditData?.net_carbon_credits_tco2eq || 0
                };
            });

            // Table configuration (UPDATED in v2.3: added Blower and Credits columns)
            const columns = [
                { header: 'Year', width: 38, key: 'year', format: (v) => v },
                { header: 'Waste\n(tonnes)', width: 50, key: 'waste_deposited_tonnes', format: (v) => formatNumber(v, 0) },
                { header: 'LFG\n(Nm3/h)', width: 45, key: 'lfg_generated_nm3h', format: (v) => formatNumber(v, 0) },
                { header: 'Collect.\n(Nm3/h)', width: 48, key: 'collectable_lfg_nm3h', format: (v) => formatNumber(v, 0) },
                { header: 'Flared\n(Nm3/h)', width: 48, key: 'flared_lfg_nm3h', format: (v) => formatNumber(v || 0, 0) },
                { header: 'Max. Pot.\nPower [kW]', width: 52, key: 'power_potential_kW', format: (v) => formatNumber(v, 0) },
                { header: 'Blower\n(kW)', width: 40, key: 'blower_power_kW', format: (v) => formatNumber(v, 1) },
                { header: 'Energy\n(MWh)', width: 45, key: 'electricity_potential_kWh', format: (v) => formatNumber(v/1000, 0) },
                { header: 'Raw Credits\n(tCO₂eq)', width: 55, key: 'raw_carbon_credits_tco2eq', format: (v) => formatNumber(v || 0, 0) }
            ];

            // Add INDA columns for flare-only projects
            if (indaApplied) {
                columns.push(
                    { header: 'INDA\nFactor', width: 38, key: 'inda_factor', format: (v) => v > 0 ? `${(v * 100).toFixed(0)}%` : '-' },
                    { header: 'INDA Adj.\n(tCO₂eq)', width: 52, key: 'inda_adjustment_tco2eq', format: (v) => v > 0 ? formatNumber(v, 0) : '-' }
                );
            }

            // Net credits column (after INDA and blower deductions)
            columns.push(
                { header: 'Net Credits\n(tCO₂eq)', width: 55, key: 'carbon_credits_tco2eq', format: (v) => formatNumber(v || 0, 0) }
            );
            
            const tableWidth = columns.reduce((sum, col) => sum + col.width, 0);
            const tableStartX = (595 - tableWidth) / 2; // Center table on A4 page
            const headerHeight = 35;  // Increased from 25 for 3-line header
            
            // Table header
            doc.fontSize(7).font('Helvetica-Bold');
            let xPosition = tableStartX;
            
            columns.forEach(col => {
                doc.rect(xPosition, yPos, col.width, headerHeight).fillAndStroke('#4472C4', '#000000');
                doc.fillColor('#FFFFFF').text(col.header, xPosition + 2, yPos + 4, {
                    width: col.width - 4,
                    align: 'center',
                    lineGap: -1  // Tighter line spacing for multi-line headers
                });
                xPosition += col.width;
            });
            
            yPos += headerHeight;  // Use headerHeight variable instead of hardcoded 25
            
            // Table rows
            doc.font('Helvetica');
            let tableRowIndex = 0;
            
            enrichedResults.forEach(row => {
                const bgColor = tableRowIndex % 2 === 0 ? '#FFFFFF' : '#F0F0F0';
                xPosition = tableStartX;
                
                columns.forEach(col => {
                    doc.rect(xPosition, yPos, col.width, 15).fillAndStroke(bgColor, '#CCCCCC');
                    
                    const value = row[col.key];
                    const formattedValue = col.format(value);
                    
                    doc.fillColor('#000000').text(formattedValue, xPosition + 2, yPos + 3, {
                        width: col.width - 4,
                        align: 'center'
                    });
                    
                    xPosition += col.width;
                });
                
                yPos += 15;
                tableRowIndex++;
                
                // Add new page if needed
                if (yPos > 770) {
                    addPageNumber(); // Add page number to current page
                    doc.addPage();
                    yPos = 30;
                    addLogoHeader(); // Add logo on new page
                    
                    yPos = 50; // Start table below logo
                    
                    // Repeat header on new page
                    doc.fontSize(7).font('Helvetica-Bold');
                    xPosition = tableStartX;
                    
                    columns.forEach(col => {
                        doc.rect(xPosition, yPos, col.width, headerHeight).fillAndStroke('#4472C4', '#000000');
                        doc.fillColor('#FFFFFF').text(col.header, xPosition + 2, yPos + 4, {
                            width: col.width - 4,
                            align: 'center',
                            lineGap: -1
                        });
                        xPosition += col.width;
                    });
                    
                    yPos += headerHeight;  // Use headerHeight variable
                    doc.font('Helvetica');
                    tableRowIndex = 0;
                }
            });
            
            addPageNumber(); // Add page number to last table page
            
            // ================================================================
            // DISCLAIMER PAGE
            // ================================================================
            
            doc.addPage();
            yPos = 30;
            
            addLogoHeader(); // Add logo on disclaimer page
            
            yPos = 50; // Start content below logo
            
            doc.fontSize(12).font('Helvetica-Bold');
            doc.text('DISCLAIMER', 30, yPos, { align: 'center' });
            yPos += 25;
            
            doc.fontSize(8).font('Helvetica');
            doc.text(
                'This landfill gas generation forecast is an estimate based on available data and standard ' +
                'modeling assumptions following the IPCC 2006 Guidelines for National Greenhouse Gas Inventories ' +
                '(Volume 5: Waste, Chapter 3: Solid Waste Disposal). Actual landfill gas generation may vary ' +
                'significantly from these projections due to factors including but not limited to:',
                30, yPos, { width: 535, align: 'justify' }
            );
            yPos += 50;
            
            doc.fontSize(8).list([
                'Variations in waste composition over time',
                'Changes in moisture content and temperature',
                'Site-specific geotechnical conditions',
                'Operational practices and waste compaction methods',
                'Meteorological conditions and seasonal variations',
                'Actual gas collection efficiency achieved in practice'
            ], 50, yPos, { bulletRadius: 2, width: 515 });
            yPos += 85;
            
            doc.text(
                'The results presented in this report must be verified and refined through on-site sampling, ' +
                'gas extraction pumping trials, and continuous monitoring once the gas collection system is operational. ' +
                'Accordingly, no liability is accepted for decisions made solely on the basis of this preliminary forecast.',
                30, yPos, { width: 535, align: 'justify' }
            );
            yPos += 42;
            
            doc.fontSize(8).font('Helvetica-Bold');
            doc.text('Methodology Reference:', 30, yPos);
            yPos += 12;
            
            doc.fontSize(8).font('Helvetica');
            doc.text(
                'IPCC (2006). 2006 IPCC Guidelines for National Greenhouse Gas Inventories. ' +
                'Volume 5: Waste. Chapter 3: Solid Waste Disposal. ' +
                'Intergovernmental Panel on Climate Change.',
                30, yPos, { width: 535, align: 'left' }
            );
            yPos += 35;
            
            doc.fontSize(8).font('Helvetica-Bold');
            doc.text('Report Generated:', 30, yPos);
            doc.font('Helvetica').text(new Date().toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
            }), 130, yPos);
            yPos += 12;
            
            doc.font('Helvetica-Bold').text('Generated by:', 30, yPos);
            doc.font('Helvetica').text(projectInfo.author || 'TrustVal GmbH', 130, yPos);
            
            addPageNumber(); // Add page number to disclaimer page
            
            // Note: Total pages hardcoded to 5 (fixed report structure)
            // If report structure changes, update totalPages constant
            
            // Finalize PDF
            doc.end();
            
            stream.on('finish', () => {
                resolve(outputPath);
            });
            
            stream.on('error', (err) => {
                reject(err);
            });
            
        } catch (error) {
            reject(error);
        }
    });
}

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
    generatePDFReport,
    optimizeFlareConfiguration,
    calculateCarbonCredits,
    formatNumber
};
