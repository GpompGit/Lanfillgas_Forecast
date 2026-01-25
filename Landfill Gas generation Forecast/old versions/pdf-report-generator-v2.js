/**
 * Enhanced PDF Report Generator for Landfill Gas Analysis
 * Version 2.1
 * 
 * Features:
 * - Company branding (logo, name)
 * - Landfill details (name, coordinates, precipitation)
 * - Flare optimization algorithm (1:5 turndown ratio)
 * - Carbon credit calculations from flared gas
 * - Professional disclaimer
 */

const PDFDocument = require('pdfkit');
const fs = require('fs');
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');

// ============================================================================
// FLARE OPTIMIZATION ALGORITHM
// ============================================================================

/**
 * Optimize flare configuration based on gas production curve
 * 
 * Strategy:
 * - Flares have 1:5 turndown ratio (max:min flow)
 * - Don't size for absolute peak (will be oversized later)
 * - Use 80-90% of peak for primary flare sizing
 * - Add additional flares if needed for early/late periods
 * - Maximum 3 flares total
 * 
 * @param {Array} annualResults - Annual gas production data
 * @param {number} targetCoverage - Target % of gas to capture (default 95%)
 * @returns {Object} Flare configuration and performance
 */
function optimizeFlareConfiguration(annualResults, targetCoverage = 0.95) {
    // Filter to only periods with gas collection
    const collectableData = annualResults.filter(r => r.collectable_lfg_nm3h > 0);
    
    if (collectableData.length === 0) {
        return {
            flares: [],
            totalCapacity: 0,
            averageCoverage: 0,
            annualFlared: annualResults.map(r => ({ ...r, flared_lfg_nm3h: 0, flared_ch4_tonnes: 0 }))
        };
    }
    
    const peakFlow = Math.max(...collectableData.map(r => r.collectable_lfg_nm3h));
    const avgFlow = collectableData.reduce((sum, r) => sum + r.collectable_lfg_nm3h, 0) / collectableData.length;
    
    // Strategy: Size primary flare for 85% of peak (not 100% peak)
    const primaryFlareMax = peakFlow * 0.85;
    const primaryFlareMin = primaryFlareMax / 5;  // 1:5 turndown
    
    const flares = [
        {
            name: 'Primary Flare',
            capacity_max_nm3h: Math.round(primaryFlareMax),
            capacity_min_nm3h: Math.round(primaryFlareMin),
            turndown_ratio: 5,
            installation_year: collectableData[0].year
        }
    ];
    
    // Calculate coverage with single flare
    let annualFlared = calculateFlaredGas(annualResults, flares);
    let coverage = calculateCoveragePercent(annualFlared);
    
    // If coverage < target and peak > primary capacity, consider second flare
    if (coverage < targetCoverage && peakFlow > primaryFlareMax * 1.1) {
        // Size second flare for peak period excess
        const secondaryFlareMax = Math.round((peakFlow - primaryFlareMax) * 1.2);
        const secondaryFlareMin = Math.round(secondaryFlareMax / 5);
        
        // Find when secondary is needed (when collectable > primary capacity)
        const needSecondaryYear = collectableData.find(r => r.collectable_lfg_nm3h > primaryFlareMax)?.year;
        
        flares.push({
            name: 'Secondary Flare',
            capacity_max_nm3h: secondaryFlareMax,
            capacity_min_nm3h: secondaryFlareMin,
            turndown_ratio: 5,
            installation_year: needSecondaryYear || collectableData[0].year
        });
        
        annualFlared = calculateFlaredGas(annualResults, flares);
        coverage = calculateCoveragePercent(annualFlared);
    }
    
    // If still < target and avg is very low, consider small third flare for tail
    if (coverage < targetCoverage && flares.length < 3) {
        const lateData = collectableData.slice(-10);  // Last 10 years
        const avgLateFlow = lateData.reduce((sum, r) => sum + r.collectable_lfg_nm3h, 0) / lateData.length;
        
        if (avgLateFlow < primaryFlareMin && avgLateFlow > 0) {
            const tertiaryFlareMax = Math.round(avgLateFlow * 2);
            const tertiaryFlareMin = Math.round(tertiaryFlareMax / 5);
            
            flares.push({
                name: 'Tertiary Flare (Tail Gas)',
                capacity_max_nm3h: tertiaryFlareMax,
                capacity_min_nm3h: tertiaryFlareMin,
                turndown_ratio: 5,
                installation_year: lateData[0]?.year || collectableData[0].year
            });
            
            annualFlared = calculateFlaredGas(annualResults, flares);
            coverage = calculateCoveragePercent(annualFlared);
        }
    }
    
    const totalCapacity = flares.reduce((sum, f) => sum + f.capacity_max_nm3h, 0);
    
    return {
        flares: flares,
        totalCapacity: totalCapacity,
        averageCoverage: coverage,
        peakFlow: peakFlow,
        primaryFlareUtilization: (primaryFlareMax / peakFlow * 100).toFixed(1),
        annualFlared: annualFlared
    };
}

/**
 * Calculate flared gas for each year given flare configuration
 */
function calculateFlaredGas(annualResults, flares) {
    return annualResults.map(result => {
        const collectable = result.collectable_lfg_nm3h;
        
        if (collectable === 0) {
            return {
                ...result,
                flared_lfg_nm3h: 0,
                flared_ch4_nm3h: 0,
                flared_ch4_tonnes: 0,
                unflared_lfg_nm3h: 0
            };
        }
        
        // Get active flares for this year
        const activeFlares = flares.filter(f => result.year >= f.installation_year);
        
        let remainingGas = collectable;
        let totalFlared = 0;
        
        // Allocate gas to flares (primary first, then secondary, etc.)
        for (const flare of activeFlares) {
            if (remainingGas <= 0) break;
            
            // Can only flare if gas is within flare's operating range
            if (remainingGas >= flare.capacity_min_nm3h) {
                const flaredByThis = Math.min(remainingGas, flare.capacity_max_nm3h);
                totalFlared += flaredByThis;
                remainingGas -= flaredByThis;
            }
        }
        
        const flaredCH4_nm3h = totalFlared * 0.5;  // 50% CH4
        const flaredCH4_tonnes = (flaredCH4_nm3h * 8760 * 0.717) / 1000;  // Convert to tonnes/year
        
        return {
            ...result,
            flared_lfg_nm3h: totalFlared,
            flared_ch4_nm3h: flaredCH4_nm3h,
            flared_ch4_tonnes: flaredCH4_tonnes,
            unflared_lfg_nm3h: remainingGas
        };
    });
}

/**
 * Calculate percentage of collectable gas that is flared
 */
function calculateCoveragePercent(annualFlared) {
    const totalCollectable = annualFlared.reduce((sum, r) => sum + r.collectable_lfg_nm3h, 0);
    const totalFlared = annualFlared.reduce((sum, r) => sum + r.flared_lfg_nm3h, 0);
    
    if (totalCollectable === 0) return 0;
    return (totalFlared / totalCollectable * 100);
}

// ============================================================================
// CARBON CREDIT CALCULATIONS
// ============================================================================

/**
 * Calculate carbon credits from flared methane
 * 
 * Flaring converts CH4 to CO2:
 * CH4 + 2O2 → CO2 + 2H2O
 * 
 * GWP of CH4 = 25 (100-year horizon)
 * GWP of CO2 = 1
 * 
 * Credits = CH4_flared × (25 - 1) = CH4_flared × 24
 * (Avoided emissions by converting CH4 to CO2)
 */
function calculateCarbonCredits(annualFlared) {
    const CH4_GWP = 25;  // IPCC AR4 value
    const CO2_GWP = 1;
    const FLARE_EFFICIENCY = flareCombustionEfficiency;  // 99% destruction efficiency if nothing else specified
    
    let totalCredits = 0;
    let annualCredits = [];
    
    annualFlared.forEach(result => {
        // CH4 destroyed by flaring (accounting for efficiency)
        const ch4Destroyed = result.flared_ch4_tonnes * FLARE_EFFICIENCY;
        
        // Avoided CH4 emissions (converting to CO2 instead)
        const avoidedCH4 = ch4Destroyed * CH4_GWP;
        
        // CO2 emitted from combustion
        const co2Emitted = ch4Destroyed * (44/16) * CO2_GWP;  // Molecular weight ratio
        
        // Net carbon credits (avoided minus emitted)
        const netCredits = avoidedCH4 - co2Emitted;
        
        totalCredits += netCredits;
        
        annualCredits.push({
            year: result.year,
            ch4_flared_tonnes: result.flared_ch4_tonnes,
            ch4_destroyed_tonnes: ch4Destroyed,
            co2eq_avoided: avoidedCH4,
            co2_emitted: co2Emitted,
            net_carbon_credits_tco2eq: netCredits,
            cumulative_credits_tco2eq: totalCredits
        });
    });
    
    return {
        totalCredits: totalCredits,
        annualCredits: annualCredits,
        averageAnnual: totalCredits / annualCredits.length
    };
}

// ============================================================================
// CHART GENERATION (Enhanced with Flared Gas)
// ============================================================================

async function createGasWasteChart(graphData, metadata) {
    const width = 800;
    const height = 500;
    const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });
    
    const configuration = {
        type: 'line',
        data: {
            labels: graphData.years,
            datasets: [
                {
                    label: 'Generated LFG (Nm³/h)',
                    data: graphData.generated_lfg_nm3h,
                    borderColor: 'rgb(200, 200, 200)',
                    backgroundColor: 'rgba(200, 200, 200, 0.1)',
                    borderDash: [5, 5],
                    borderWidth: 2,
                    yAxisID: 'y-gas',
                    fill: false,
                    pointRadius: 2
                },
                {
                    label: 'Collectable LFG (Nm³/h)',
                    data: graphData.collectable_lfg_nm3h,
                    borderColor: 'rgb(75, 192, 192)',
                    backgroundColor: 'rgba(75, 192, 192, 0.15)',
                    borderWidth: 2,
                    yAxisID: 'y-gas',
                    fill: true,
                    pointRadius: 3,
                    tension: 0.3
                },
                {
                    label: 'Flared LFG (Nm³/h)',
                    data: graphData.flared_lfg_nm3h,
                    borderColor: 'rgb(255, 99, 132)',
                    backgroundColor: 'rgba(255, 99, 132, 0.3)',
                    borderWidth: 3,
                    yAxisID: 'y-gas',
                    fill: true,
                    pointRadius: 3,
                    tension: 0.3
                },
                {
                    label: 'Waste Input (Mtonnes)',
                    data: graphData.waste_mtonnes,
                    type: 'bar',
                    backgroundColor: 'rgba(255, 159, 64, 0.6)',
                    borderColor: 'rgb(255, 159, 64)',
                    borderWidth: 1,
                    yAxisID: 'y-waste'
                }
            ]
        },
        options: {
            responsive: true,
            plugins: {
                title: {
                    display: true,
                    text: 'Landfill Gas Generation, Collection & Flaring vs Waste Input',
                    font: { size: 16, weight: 'bold' }
                },
                legend: {
                    display: true,
                    position: 'top',
                    labels: { font: { size: 10 } }
                },
                subtitle: {
                    display: true,
                    text: `Collection: ${metadata.collection_efficiency_pc}% | Flare Coverage: ${metadata.flare_coverage?.toFixed(1)}%`,
                    font: { size: 11 }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Year',
                        font: { size: 12, weight: 'bold' }
                    },
                    ticks: { font: { size: 9 } }
                },
                'y-gas': {
                    type: 'linear',
                    position: 'left',
                    title: {
                        display: true,
                        text: 'Gas Flow (Nm³/h)',
                        font: { size: 12, weight: 'bold' }
                    },
                    ticks: {
                        font: { size: 9 },
                        callback: function(value) {
                            return value.toFixed(0);
                        }
                    }
                },
                'y-waste': {
                    type: 'linear',
                    position: 'right',
                    title: {
                        display: true,
                        text: 'Waste Input (Mtonnes)',
                        font: { size: 12, weight: 'bold' }
                    },
                    grid: {
                        drawOnChartArea: false
                    },
                    ticks: {
                        font: { size: 9 },
                        callback: function(value) {
                            return value.toFixed(4);
                        }
                    }
                }
            }
        }
    };
    
    return await chartJSNodeCanvas.renderToBuffer(configuration);
}

async function createPowerEnergyChart(graphData, metadata) {
    const width = 800;
    const height = 500;
    const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });
    
    const configuration = {
        type: 'line',
        data: {
            labels: graphData.years,
            datasets: [
                {
                    label: 'Power Potential (kW)',
                    data: graphData.power_kw,
                    borderColor: 'rgb(54, 162, 235)',
                    backgroundColor: 'rgba(54, 162, 235, 0.2)',
                    borderWidth: 3,
                    yAxisID: 'y-power',
                    fill: true,
                    pointRadius: 3,
                    tension: 0.3
                },
                {
                    label: 'Cumulative Energy (GWh)',
                    data: graphData.cumulative_energy_gwh,
                    borderColor: 'rgb(255, 99, 132)',
                    backgroundColor: 'rgba(255, 99, 132, 0.1)',
                    borderWidth: 3,
                    yAxisID: 'y-energy',
                    fill: false,
                    pointRadius: 3,
                    tension: 0.3
                }
            ]
        },
        options: {
            responsive: true,
            plugins: {
                title: {
                    display: true,
                    text: 'Power Potential vs Cumulative Energy Generation',
                    font: { size: 16, weight: 'bold' }
                },
                legend: {
                    display: true,
                    position: 'top',
                    labels: { font: { size: 11 } }
                },
                subtitle: {
                    display: true,
                    text: `Engine Efficiency: ${metadata.engine_efficiency_pc.toFixed(1)}%`,
                    font: { size: 11 }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Year',
                        font: { size: 12, weight: 'bold' }
                    },
                    ticks: { font: { size: 9 } }
                },
                'y-power': {
                    type: 'linear',
                    position: 'left',
                    title: {
                        display: true,
                        text: 'Power Potential (kW)',
                        font: { size: 12, weight: 'bold' }
                    },
                    ticks: {
                        font: { size: 10 },
                        callback: function(value) {
                            return value.toFixed(0);
                        }
                    }
                },
                'y-energy': {
                    type: 'linear',
                    position: 'right',
                    title: {
                        display: true,
                        text: 'Cumulative Energy (GWh)',
                        font: { size: 12, weight: 'bold' }
                    },
                    grid: {
                        drawOnChartArea: false
                    },
                    ticks: {
                        font: { size: 10 },
                        callback: function(value) {
                            return value.toFixed(2);
                        }
                    }
                }
            }
        }
    };
    
    return await chartJSNodeCanvas.renderToBuffer(configuration);
}

// ============================================================================
// PDF GENERATION WITH ENHANCED FEATURES
// ============================================================================

/**
 * Add header to each page (logo + company name)
 */
function addPageHeader(doc, logoPath) {
    const currentY = doc.y;
    
    // Logo on left (if provided)
    if (logoPath && fs.existsSync(logoPath)) {
        try {
            doc.image(logoPath, 50, 30, { width: 80 });
        } catch (err) {
            console.warn('Could not load logo:', err.message);
        }
    }
    
    // Company name
    doc.fontSize(18)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('TrustVal', 140, 40, { align: 'left' })
       .fillColor('#000000');
    
    // Restore position
    doc.y = currentY > 80 ? currentY : 80;
}

/**
 * Generate complete PDF report with all enhancements
 */
async function generatePDFReport(results, graphData, outputPath, projectInfo = {}, logoPath = null) {
    const doc = new PDFDocument({ 
        size: 'A4', 
        margin: 50,
        info: {
            Title: projectInfo.landfillName || 'Landfill Gas Generation Report',
            Author: 'TrustVal GmbH',
            Subject: 'IPCC FOD Model Analysis with Flare Optimization'
        }
    });
    
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);
    
    // ========================================================================
    // PAGE 1: TITLE AND PROJECT INFORMATION
    // ========================================================================
    
    addPageHeader(doc, logoPath);
    doc.moveDown(2);
    
    // Title
    doc.fontSize(22)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('Landfill Gas Generation Report', { align: 'center' })
       .fillColor('#000000')
       .moveDown(0.3);
    
    doc.fontSize(12)
       .font('Helvetica')
       .text('IPCC First-Order Decay (FOD) Model Analysis', { align: 'center' })
       .moveDown(1.5);
    
    // Landfill Information
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('Landfill Information', { underline: true })
       .fillColor('#000000')
       .moveDown(0.5)
       .fontSize(11)
       .font('Helvetica');
    
    if (projectInfo.landfillName) {
        doc.text(`Landfill Name: ${projectInfo.landfillName}`, { continued: false });
    }
    if (projectInfo.coordinates) {
        doc.text(`Coordinates: ${projectInfo.coordinates.latitude}°, ${projectInfo.coordinates.longitude}°`);
    }
    if (projectInfo.location) {
        doc.text(`Location: ${projectInfo.location}`);
    }
    if (projectInfo.annualPrecipitation) {
        doc.text(`Annual Precipitation: ${projectInfo.annualPrecipitation} mm/year`);
    }
    doc.text(`Report Date: ${new Date().toLocaleDateString()}`)
       .moveDown(1);
    
    // Site Parameters
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('Site Parameters', { underline: true })
       .fillColor('#000000')
       .moveDown(0.5)
       .fontSize(11)
       .font('Helvetica')
       .text(`Climate Zone: ${results.metadata.climateZone}`)
       .text(`Methane Correction Factor (MCF): ${results.metadata.MCF}`)
       .text(`Collection Efficiency: ${results.metadata.collection_efficiency_pc}%`)
       .text(`Collection Start Year: ${results.metadata.collection_start_year}`)
       .text(`Engine Efficiency: ${results.metadata.engine_efficiency_pc.toFixed(1)}%`)
       .text(`Analysis Period: ${results.metadata.startYear} - ${results.metadata.projectionEndYear}`)
       .moveDown(1);
    
    // Summary Results
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('Summary Results', { underline: true })
       .fillColor('#000000')
       .moveDown(0.5);
    
    // Generated Gas
    doc.fontSize(11)
       .font('Helvetica-Bold')
       .text('Generated Landfill Gas:')
       .font('Helvetica')
       .text(`  Peak Generation: ${results.summary.peak_lfg_nm3h.toFixed(2)} Nm³/h (Year ${results.summary.peak_year})`)
       .text(`  Total CH₄: ${results.summary.total_ch4_tonnes.toLocaleString(undefined, {maximumFractionDigits: 0})} tonnes`)
       .moveDown(0.5);
    
    // Collectable Gas
    doc.font('Helvetica-Bold')
       .text('Collectable Landfill Gas:')
       .font('Helvetica')
       .text(`  Peak Collection: ${results.summary.peak_collectable_lfg_nm3h.toFixed(2)} Nm³/h (Year ${results.summary.peak_collectable_year})`)
       .text(`  Total Collectable: ${results.summary.total_collectable_gas_million_nm3.toFixed(3)} million Nm³`)
       .moveDown(0.5);
    
    // Flare Configuration (if available)
    if (results.flareConfig) {
        doc.font('Helvetica-Bold')
           .text('Flare System Configuration:')
           .font('Helvetica');
        
        results.flareConfig.flares.forEach((flare, idx) => {
            doc.text(`  ${flare.name}: ${flare.capacity_max_nm3h} Nm³/h (Range: ${flare.capacity_min_nm3h}-${flare.capacity_max_nm3h} Nm³/h, Install: ${flare.installation_year})`);
        });
        
        doc.text(`  Total Flare Capacity: ${results.flareConfig.totalCapacity} Nm³/h`)
           .text(`  Average Flare Coverage: ${results.flareConfig.averageCoverage.toFixed(1)}%`)
           .moveDown(0.5);
    }
    
    // Carbon Credits
    if (results.carbonCredits) {
        doc.font('Helvetica-Bold')
           .text('Carbon Credits (from Flaring):')
           .font('Helvetica')
           .text(`  Total Credits: ${results.carbonCredits.totalCredits.toLocaleString(undefined, {maximumFractionDigits: 0})} tCO₂eq`)
           .text(`  Average Annual: ${results.carbonCredits.averageAnnual.toLocaleString(undefined, {maximumFractionDigits: 0})} tCO₂eq/year`)
           .moveDown(0.5);
    }
    
    // Energy
    doc.font('Helvetica-Bold')
       .text('Energy Generation Potential:')
       .font('Helvetica')
       .text(`  Peak Power: ${results.summary.peak_power_kw.toFixed(2)} kW (Year ${results.summary.peak_power_year})`)
       .text(`  Total Energy: ${results.summary.total_energy_gwh.toFixed(3)} GWh`)
       .moveDown(0.5);
    
    // ========================================================================
    // PAGE 2: FLARE OPTIMIZATION DETAILS (if applicable)
    // ========================================================================
    
    if (results.flareConfig && results.flareConfig.flares.length > 0) {
        doc.addPage();
        addPageHeader(doc, logoPath);
        doc.moveDown(2);
        
        doc.fontSize(16)
           .font('Helvetica-Bold')
           .fillColor('#003366')
           .text('Flare System Optimization', { align: 'center' })
           .fillColor('#000000')
           .moveDown(1);
        
        doc.fontSize(11)
           .font('Helvetica')
           .text('The flare system has been optimized based on the gas production curve with the following considerations:', { align: 'left' })
           .moveDown(0.5);
        
        doc.fontSize(10)
           .text('• Flare turndown ratio: 1:5 (maximum to minimum flow)')
           .text('• Primary flare sized for ~85% of peak flow (not 100% to avoid oversizing)')
           .text('• Additional flares added as needed to maximize gas capture')
           .text('• Maximum 3 flares to balance capital cost and operational flexibility')
           .moveDown(1);
        
        doc.fontSize(12)
           .font('Helvetica-Bold')
           .text('Recommended Flare Configuration:')
           .moveDown(0.5)
           .fontSize(10)
           .font('Helvetica');
        
        results.flareConfig.flares.forEach((flare, idx) => {
            doc.font('Helvetica-Bold')
               .text(`${idx + 1}. ${flare.name}`)
               .font('Helvetica')
               .text(`   Maximum Capacity: ${flare.capacity_max_nm3h.toLocaleString()} Nm³/h`)
               .text(`   Minimum Capacity: ${flare.capacity_min_nm3h.toLocaleString()} Nm³/h`)
               .text(`   Operating Range: ${flare.capacity_min_nm3h.toLocaleString()} - ${flare.capacity_max_nm3h.toLocaleString()} Nm³/h`)
               .text(`   Turndown Ratio: 1:${flare.turndown_ratio}`)
               .text(`   Recommended Installation: ${flare.installation_year}`)
               .moveDown(0.7);
        });
        
        doc.moveDown(0.5)
           .fontSize(11)
           .font('Helvetica-Bold')
           .text('Performance Summary:')
           .font('Helvetica')
           .fontSize(10)
           .text(`Total System Capacity: ${results.flareConfig.totalCapacity.toLocaleString()} Nm³/h`)
           .text(`Peak Gas Flow: ${results.flareConfig.peakFlow.toFixed(2)} Nm³/h`)
           .text(`Average Flare Coverage: ${results.flareConfig.averageCoverage.toFixed(1)}% of collectable gas`)
           .text(`Primary Flare Utilization at Peak: ${results.flareConfig.primaryFlareUtilization}%`)
           .moveDown(1);
        
        doc.fontSize(9)
           .fillColor('#666666')
           .text('Note: The flare system is designed to handle the declining gas production over time while maintaining operational efficiency.', { align: 'justify' })
           .fillColor('#000000');
    }
    
    // ========================================================================
    // PAGE 3: CHART 1 - GAS VS WASTE
    // ========================================================================
    
    doc.addPage();
    addPageHeader(doc, logoPath);
    doc.moveDown(2);
    
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('Gas Generation, Collection & Flaring vs Waste Input', { align: 'center' })
       .moveDown(0.5);
    
    const chart1 = await createGasWasteChart(graphData.gasWaste, { 
        ...results.metadata,
        flare_coverage: results.flareConfig?.averageCoverage
    });
    doc.image(chart1, 60, doc.y, { width: 480 });
    
    // ========================================================================
    // PAGE 4: CHART 2 - POWER VS ENERGY
    // ========================================================================
    
    doc.addPage();
    addPageHeader(doc, logoPath);
    doc.moveDown(2);
    
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('Power Potential vs Cumulative Energy', { align: 'center' })
       .moveDown(0.5);
    
    const chart2 = await createPowerEnergyChart(graphData.powerEnergy, results.metadata);
    doc.image(chart2, 60, doc.y, { width: 480 });
    
    // ========================================================================
    // PAGE 5+: DATA TABLE
    // ========================================================================
    
    doc.addPage();
    addPageHeader(doc, logoPath);
    doc.moveDown(2);
    
    doc.fontSize(13)
       .font('Helvetica-Bold')
       .text('Annual Results Table', { align: 'center' })
       .moveDown(0.8);
    
    // Table headers
    const tableTop = doc.y;
    const colWidths = [35, 40, 55, 55, 55, 45, 50, 50, 50];
    const headers = ['Year', 'Waste\n(Mto)', 'Gen.\n(Nm³/h)', 'Collect.\n(Nm³/h)', 'Flared\n(Nm³/h)', 'Cum.Gas\n(M·Nm³)', 'Power\n(kW)', 'Energy\n(GWh)', 'Credits\n(tCO₂eq)'];
    
    doc.fontSize(7).font('Helvetica-Bold');
    let xPos = 50;
    headers.forEach((header, i) => {
        doc.text(header, xPos, tableTop, { width: colWidths[i], align: 'center' });
        xPos += colWidths[i];
    });
    
    doc.moveDown(1.3);
    
    // Table rows
    doc.font('Helvetica').fontSize(6.5);
    
    results.annual_results.forEach((row, index) => {
        if (doc.y > 720) {  // New page if needed
            doc.addPage();
            addPageHeader(doc, logoPath);
            doc.y = 100;
        }
        
        const rowY = doc.y;
        xPos = 50;
        
        const carbonCredit = results.carbonCredits?.annualCredits.find(c => c.year === row.year);
        
        const rowData = [
            row.year.toString(),
            row.waste_input_mtonnes.toFixed(6),
            row.lfg_nm3_per_hour.toFixed(0),
            row.collectable_lfg_nm3h.toFixed(0),
            row.flared_lfg_nm3h?.toFixed(0) || '0',
            row.cumulative_gas_million_nm3.toFixed(2),
            row.power_potential_kw.toFixed(0),
            row.cumulative_energy_gwh.toFixed(3),
            carbonCredit?.net_carbon_credits_tco2eq.toFixed(0) || '0'
        ];
        
        rowData.forEach((data, i) => {
            doc.text(data, xPos, rowY, { width: colWidths[i], align: 'right' });
            xPos += colWidths[i];
        });
        
        doc.moveDown(0.6);
    });
    
    // ========================================================================
    // LAST PAGE: DISCLAIMER
    // ========================================================================
    
    doc.addPage();
    addPageHeader(doc, logoPath);
    doc.moveDown(3);
    
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('Important Notice', { align: 'center' })
       .fillColor('#000000')
       .moveDown(1.5);
    
    doc.fontSize(10)
       .font('Helvetica')
       .text(
           'Simulation done by TrustVal GmbH. This gas production forecast is an estimate based on available data and standard modelling assumptions. Actual landfill gas generation may vary, and the results must be verified and refined through on-site sampling and gas extraction pumping trials. Accordingly, no liability is accepted for decisions made solely on the basis of this preliminary forecast.',
           { align: 'justify', lineGap: 4 }
       )
       .moveDown(2);
    
    // Footer
    doc.fontSize(8)
       .fillColor('#666666')
       .text('TrustVal GmbH', { align: 'center' })
       .text(`Report generated: ${new Date().toLocaleString()}`, { align: 'center' })
       .text('Based on IPCC 2006 Guidelines for National Greenhouse Gas Inventories', { align: 'center' })
       .fillColor('#000000');
    
    doc.end();
    
    return new Promise((resolve, reject) => {
        stream.on('finish', () => {
            console.log(`✓ PDF report generated: ${outputPath}`);
            resolve(outputPath);
        });
        stream.on('error', reject);
    });
}

// ============================================================================
// EXPORT
// ============================================================================

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        generatePDFReport,
        createGasWasteChart,
        createPowerEnergyChart,
        optimizeFlareConfiguration,
        calculateFlaredGas,
        calculateCarbonCredits
    };
}
