/**
 * Enhanced PDF Report Generator for Landfill Gas Analysis
 * Version 2.2
 * 
 * Improvements:
 * - Logo on right, company name on left
 * - Waste composition table with L0 and k values
 * - Updated IPCC reference text
 * - Left-aligned text with closer margins
 * - Rounded flare capacities (to nearest 100)
 * - Both charts on same page
 * - Alternating row colors in table
 * - Table with borders and centered content
 */

const PDFDocument = require('pdfkit');
const fs = require('fs');
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');

// ============================================================================
// HELPER FUNCTION - CALCULATE MCF BASED ON LANDFILL MASS HEIGHT (LMH)
// ============================================================================

/**
 * Calculate Methane Correction Factor (MCF) based on Landfill Mass Height
 * 
 * MCF = function of LMH (Landfill Mass Height):
 * LMH > 30m:        MCF = 100%
 * LMH = 20..30m:    MCF = 90%
 * LMH = 15..20m:    MCF = 75%
 * LMH = 10..15m:    MCF = 65%
 * LMH = 8..10m:     MCF = 50%
 * LMH = 5..8m:      MCF = 40%
 * LMH < 5m:         MCF = 0%
 * 
 * MCF reduced by 10-20% when top covering is poor or not available
 * 
 * @param {number} lmh - Landfill Mass Height in meters
 * @param {string} coverQuality - 'good' or 'poor'
 * @returns {number} MCF value (0-1)
 */
function calculateMCF(lmh, coverQuality = 'good') {
    let mcf = 0;
    
    if (lmh > 30) {
        mcf = 1.00;
    } else if (lmh >= 20) {
        mcf = 0.90;
    } else if (lmh >= 15) {
        mcf = 0.75;
    } else if (lmh >= 10) {
        mcf = 0.65;
    } else if (lmh >= 8) {
        mcf = 0.50;
    } else if (lmh >= 5) {
        mcf = 0.40;
    } else {
        mcf = 0.00;
    }
    
    // Reduce MCF by 15% (average of 10-20%) for poor cover
    if (coverQuality === 'poor' && mcf > 0) {
        mcf = mcf * 0.85;  // 15% reduction
    }
    
    return mcf;
}

// ============================================================================
// HELPER FUNCTION - ROUND TO NEAREST 100
// ============================================================================

function roundTo100(value) {
    return Math.round(value / 100) * 100;
}

// ============================================================================
// HELPER FUNCTION - FORMAT NUMBERS WITH SWISS THOUSAND SEPARATOR
// ============================================================================

function formatNumber(value, decimals = 0) {
    if (typeof value !== 'number' || isNaN(value)) return '0';
    
    const rounded = decimals === 0 ? Math.round(value) : value.toFixed(decimals);
    const parts = rounded.toString().split('.');
    
    // Add thousand separator (Swiss style with apostrophe)
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "'");
    
    return parts.join('.');
}

// ============================================================================
// FLARE OPTIMIZATION ALGORITHM (with rounding)
// ============================================================================

function optimizeFlareConfiguration(annualResults, targetCoverage = 0.95, flareAvailability = 1.0) {
    const collectableData = annualResults.filter(r => r.collectable_lfg_nm3h > 0);
    
    if (collectableData.length === 0) {
        return {
            flares: [],
            totalCapacity: 0,
            averageCoverage: 0,
            flareAvailability: flareAvailability,
            annualFlared: annualResults.map(r => ({ ...r, flared_lfg_nm3h: 0, flared_ch4_tonnes: 0 }))
        };
    }
    
    const peakFlow = Math.max(...collectableData.map(r => r.collectable_lfg_nm3h));
    const avgFlow = collectableData.reduce((sum, r) => sum + r.collectable_lfg_nm3h, 0) / collectableData.length;
    
    // Size primary flare for 85% of peak, ROUNDED TO NEAREST 100
    const primaryFlareMax = roundTo100(peakFlow * 0.85);
    const primaryFlareMin = roundTo100(primaryFlareMax / 5);
    
    const flares = [
        {
            name: 'Primary Flare',
            capacity_max_nm3h: primaryFlareMax,
            capacity_min_nm3h: primaryFlareMin,
            turndown_ratio: 5,
            installation_year: collectableData[0].year
        }
    ];
    
    let annualFlared = calculateFlaredGas(annualResults, flares, flareAvailability);
    let coverage = calculateCoveragePercent(annualFlared);
    
    if (coverage < targetCoverage && peakFlow > primaryFlareMax * 1.1) {
        const secondaryFlareMax = roundTo100((peakFlow - primaryFlareMax) * 1.2);
        const secondaryFlareMin = roundTo100(secondaryFlareMax / 5);
        
        const needSecondaryYear = collectableData.find(r => r.collectable_lfg_nm3h > primaryFlareMax)?.year;
        
        flares.push({
            name: 'Secondary Flare',
            capacity_max_nm3h: secondaryFlareMax,
            capacity_min_nm3h: secondaryFlareMin,
            turndown_ratio: 5,
            installation_year: needSecondaryYear || collectableData[0].year
        });
        
        annualFlared = calculateFlaredGas(annualResults, flares, flareAvailability);
        coverage = calculateCoveragePercent(annualFlared);
    }
    
    if (coverage < targetCoverage && flares.length < 3) {
        const lateData = collectableData.slice(-10);
        const avgLateFlow = lateData.reduce((sum, r) => sum + r.collectable_lfg_nm3h, 0) / lateData.length;
        
        if (avgLateFlow < primaryFlareMin && avgLateFlow > 0) {
            const tertiaryFlareMax = roundTo100(avgLateFlow * 2);
            const tertiaryFlareMin = roundTo100(tertiaryFlareMax / 5);
            
            flares.push({
                name: 'Tertiary Flare (Tail Gas)',
                capacity_max_nm3h: tertiaryFlareMax,
                capacity_min_nm3h: tertiaryFlareMin,
                turndown_ratio: 5,
                installation_year: lateData[0]?.year || collectableData[0].year
            });
            
            annualFlared = calculateFlaredGas(annualResults, flares, flareAvailability);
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
        flareAvailability: flareAvailability,
        annualFlared: annualFlared
    };
}

function calculateFlaredGas(annualResults, flares, flareAvailability = 1.0) {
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
        
        const activeFlares = flares.filter(f => result.year >= f.installation_year);
        
        let remainingGas = collectable;
        let totalFlared = 0;
        
        for (const flare of activeFlares) {
            if (remainingGas <= 0) break;
            
            if (remainingGas >= flare.capacity_min_nm3h) {
                const flaredByThis = Math.min(remainingGas, flare.capacity_max_nm3h);
                totalFlared += flaredByThis;
                remainingGas -= flaredByThis;
            }
        }
        
        // Apply flare availability (reduces actual flaring)
        totalFlared = totalFlared * flareAvailability;
        remainingGas = collectable - totalFlared;
        
        const flaredCH4_nm3h = totalFlared * 0.5;
        const flaredCH4_tonnes = (flaredCH4_nm3h * 8760 * 0.717) / 1000;
        
        return {
            ...result,
            flared_lfg_nm3h: totalFlared,
            flared_ch4_nm3h: flaredCH4_nm3h,
            flared_ch4_tonnes: flaredCH4_tonnes,
            unflared_lfg_nm3h: remainingGas
        };
    });
}

function calculateCoveragePercent(annualFlared) {
    const totalCollectable = annualFlared.reduce((sum, r) => sum + r.collectable_lfg_nm3h, 0);
    const totalFlared = annualFlared.reduce((sum, r) => sum + r.flared_lfg_nm3h, 0);
    
    if (totalCollectable === 0) return 0;
    return (totalFlared / totalCollectable * 100);
}

// ============================================================================
// CARBON CREDIT CALCULATIONS
// ============================================================================

function calculateCarbonCredits(annualFlared, flareCombustionEfficiency = 0.99) {
    const CH4_GWP = 28;
    const CO2_GWP = 1;
     const FLARE_EFFICIENCY = flareCombustionEfficiency;
    
    let totalCredits = 0;
    let annualCredits = [];
    
    annualFlared.forEach(result => {
        const ch4Destroyed = result.flared_ch4_tonnes * FLARE_EFFICIENCY;
        const avoidedCH4 = ch4Destroyed * CH4_GWP;
        const co2Emitted = ch4Destroyed * (44/16) * CO2_GWP;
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
// CHART GENERATION (Smaller for side-by-side)
// ============================================================================

async function createGasWasteChart(graphData, metadata) {
    const width = 700;
    const height = 400;
    const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });
    
    const configuration = {
        type: 'line',
        data: {
            labels: graphData.years,
            datasets: [
                {
                    label: 'Generated LFG',
                    data: graphData.generated_lfg_nm3h,
                    borderColor: 'rgb(200, 200, 200)',
                    backgroundColor: 'rgba(200, 200, 200, 0.1)',
                    borderDash: [5, 5],
                    borderWidth: 2,
                    yAxisID: 'y-gas',
                    fill: false,
                    pointRadius: 1
                },
                {
                    label: 'Collectable LFG',
                    data: graphData.collectable_lfg_nm3h,
                    borderColor: 'rgb(75, 192, 192)',
                    backgroundColor: 'rgba(75, 192, 192, 0.15)',
                    borderWidth: 2,
                    yAxisID: 'y-gas',
                    fill: true,
                    pointRadius: 2,
                    tension: 0.3
                },
                {
                    label: 'Flared LFG',
                    data: graphData.flared_lfg_nm3h,
                    borderColor: 'rgb(255, 99, 132)',
                    backgroundColor: 'rgba(255, 99, 132, 0.3)',
                    borderWidth: 2,
                    yAxisID: 'y-gas',
                    fill: true,
                    pointRadius: 2,
                    tension: 0.3
                },
                {
                    label: 'Waste Input',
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
                    text: 'Gas Generation vs Waste Input',
                    font: { size: 14, weight: 'bold' }
                },
                legend: {
                    display: true,
                    position: 'top',
                    labels: { font: { size: 9 } }
                }
            },
            scales: {
                x: {
                    title: { display: true, text: 'Year', font: { size: 10 } },
                    ticks: { font: { size: 8 } }
                },
                'y-gas': {
                    type: 'linear',
                    position: 'left',
                    title: { display: true, text: 'Gas (Nm³/h)', font: { size: 10 } },
                    ticks: { font: { size: 8 } }
                },
                'y-waste': {
                    type: 'linear',
                    position: 'right',
                    title: { display: true, text: 'Waste (Mto)', font: { size: 10 } },
                    grid: { drawOnChartArea: false },
                    ticks: { font: { size: 8 } }
                }
            }
        }
    };
    
    return await chartJSNodeCanvas.renderToBuffer(configuration);
}

async function createPowerEnergyChart(graphData, metadata) {
    const width = 700;
    const height = 400;
    const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });
    
    const configuration = {
        type: 'line',
        data: {
            labels: graphData.years,
            datasets: [
                {
                    label: 'Power Potential',
                    data: graphData.power_kw,
                    borderColor: 'rgb(54, 162, 235)',
                    backgroundColor: 'rgba(54, 162, 235, 0.2)',
                    borderWidth: 2,
                    yAxisID: 'y-power',
                    fill: true,
                    pointRadius: 2,
                    tension: 0.3
                },
                {
                    label: 'Cumulative Energy',
                    data: graphData.cumulative_energy_gwh,
                    borderColor: 'rgb(255, 99, 132)',
                    backgroundColor: 'rgba(255, 99, 132, 0.1)',
                    borderWidth: 2,
                    yAxisID: 'y-energy',
                    fill: false,
                    pointRadius: 2,
                    tension: 0.3
                }
            ]
        },
        options: {
            responsive: true,
            plugins: {
                title: {
                    display: true,
                    text: 'Power vs Cumulative Energy',
                    font: { size: 14, weight: 'bold' }
                },
                legend: {
                    display: true,
                    position: 'top',
                    labels: { font: { size: 9 } }
                }
            },
            scales: {
                x: {
                    title: { display: true, text: 'Year', font: { size: 10 } },
                    ticks: { font: { size: 8 } }
                },
                'y-power': {
                    type: 'linear',
                    position: 'left',
                    title: { display: true, text: 'Power (kW)', font: { size: 10 } },
                    ticks: { font: { size: 8 } }
                },
                'y-energy': {
                    type: 'linear',
                    position: 'right',
                    title: { display: true, text: 'Energy (GWh)', font: { size: 10 } },
                    grid: { drawOnChartArea: false },
                    ticks: { font: { size: 8 } }
                }
            }
        }
    };
    
    return await chartJSNodeCanvas.renderToBuffer(configuration);
}

// ============================================================================
// PDF GENERATION WITH IMPROVED LAYOUT
// ============================================================================

function addPageHeader(doc, logoPath) {
    const currentY = doc.y;
    
    // Company name on LEFT
    doc.fontSize(18)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('TrustVal', 30, 35, { align: 'left' })
       .fillColor('#000000');
    
    // Logo on RIGHT (if provided)
    if (logoPath && fs.existsSync(logoPath)) {
        try {
            doc.image(logoPath, doc.page.width - 120, 30, { width: 90 });
        } catch (err) {
            console.warn('Could not load logo:', err.message);
        }
    }
    
    doc.y = currentY > 70 ? currentY : 70;
}

async function generatePDFReport(results, graphData, outputPath, projectInfo = {}, logoPath = null) {
    const doc = new PDFDocument({ 
        size: 'A4', 
        margins: { top: 30, bottom: 30, left: 30, right: 30 },
        info: {
            Title: projectInfo.landfillName || 'Landfill Gas Generation Report',
            Author: 'TrustVal GmbH',
            Subject: 'IPCC FOD Model Analysis'
        }
    });
    
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);
    
    // ========================================================================
    // PAGE 1: TITLE AND PROJECT INFORMATION
    // ========================================================================
    
    addPageHeader(doc, logoPath);
    doc.moveDown(1.5);
    
    // Title
    doc.fontSize(20)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('Landfill Gas Generation Report', 30, doc.y, { align: 'left' })
       .fillColor('#000000')
       .moveDown(0.3);
    
    doc.fontSize(11)
       .font('Helvetica')
       .text('IPCC First-Order Decay (FOD) Model Analysis', 30, doc.y, { align: 'left' })
       .moveDown(1.2);
    
    // Landfill Information
    doc.fontSize(12)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('Landfill Information', 30, doc.y, { align: 'left' })
       .fillColor('#000000')
       .moveDown(0.4)
       .fontSize(10)
       .font('Helvetica');
    
    if (projectInfo.landfillName) {
        doc.text(`Landfill Name: ${projectInfo.landfillName}`, 30);
    }
    if (projectInfo.coordinates) {
        doc.text(`Coordinates: ${projectInfo.coordinates.latitude}°, ${projectInfo.coordinates.longitude}°`, 30);
    }
    if (projectInfo.location) {
        doc.text(`Location: ${projectInfo.location}`, 30);
    }
    if (projectInfo.meanAnnualTemperature !== undefined) {
        doc.text(`Mean Annual Temperature: ${projectInfo.meanAnnualTemperature}°C`, 30);
    }
    if (projectInfo.annualPrecipitation) {
        doc.text(`Annual Precipitation: ${projectInfo.annualPrecipitation} mm/year`, 30);
    }
    doc.text(`Report Date: ${new Date().toLocaleDateString()}`, 30)
       .moveDown(1);
    
    // Format climate zone for display
    const climateZoneDisplay = results.metadata.climateZone
        .replace('_', ' ')
        .replace(/\b\w/g, l => l.toUpperCase());
    
    doc.fontSize(12)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('Site Parameters', 30, doc.y)
       .fillColor('#000000')
       .moveDown(0.4)
       .fontSize(10)
       .font('Helvetica')
       .text(`Climate Zone selected: ${climateZoneDisplay}`, 30);
    
    // Add LMH if provided
    if (projectInfo.landfillMassHeight) {
        doc.text(`Landfill Mass Height (LMH): ${projectInfo.landfillMassHeight} m`, 30);
    }
    
    doc.text(`Methane Correction Factor (MCF): ${results.metadata.MCF}`, 30)
       .text(`Collection Efficiency: ${results.metadata.collection_efficiency_pc}%`, 30)
       .text(`Model Correction Factor (Theta): ${projectInfo.modelCorrectionFactor || 1.0}`, 30)
       .text(`Collection Start Year: ${results.metadata.collection_start_year}`, 30)
       .text(`Engine Efficiency: ${results.metadata.engine_efficiency_pc.toFixed(1)}%`, 30)
       .text(`Flare Combustion Efficiency: ${((results.metadata.flareCombustionEfficiency || 0.99) * 100).toFixed(1)}%`, 30)
       .text(`Analysis Period: ${results.metadata.startYear} - ${results.metadata.projectionEndYear}`, 30)
       .moveDown(1);
    
    // Waste Composition Table with L0 and k values
    if (projectInfo.wasteComposition && projectInfo.kValues) {
        doc.fontSize(12)
           .font('Helvetica-Bold')
           .fillColor('#003366')
           .text('Waste Composition & Model Parameters', 30, doc.y)
           .fillColor('#000000')
           .moveDown(0.5);
        
        // Table
        const tableTop = doc.y;
        const colWidths = [150, 80, 80, 80];
        const headers = ['Waste Type', 'Composition (%)', 'L (m³/Mg)', 'k (1/yr)'];
        
        doc.fontSize(9).font('Helvetica-Bold');
        let xPos = 30;
        headers.forEach((header, i) => {
            doc.text(header, xPos, tableTop, { width: colWidths[i], align: 'center' });
            xPos += colWidths[i];
        });
        
        doc.moveDown(1);
        
        // Rows
        doc.font('Helvetica').fontSize(9);
        Object.entries(projectInfo.wasteComposition).forEach(([type, percent]) => {
            if (percent > 0) {
                const rowY = doc.y;
                const l0 = projectInfo.l0Values?.[type] || '-';
                const k = projectInfo.kValues?.[type] || '-';
                
                doc.text(type.replace(/_/g, ' '), 30, rowY, { width: colWidths[0], align: 'left' });
                doc.text(percent.toFixed(1), 180, rowY, { width: colWidths[1], align: 'center' });
                doc.text(l0 !== '-' ? l0.toFixed(2) : l0, 260, rowY, { width: colWidths[2], align: 'center' });
                doc.text(k !== '-' ? k.toFixed(3) : k, 340, rowY, { width: colWidths[3], align: 'center' });
                
                doc.moveDown(0.7);
            }
        });
        
        doc.moveDown(0.5);
    }
    
    // Summary Results
    doc.fontSize(12)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('Summary Results', 30, doc.y)
       .fillColor('#000000')
       .moveDown(0.4);
    
    doc.fontSize(10)
       .font('Helvetica-Bold')
       .text('Generated Landfill Gas:', 30)
       .font('Helvetica')
       .text(`Peak Generation: ${formatNumber(results.summary.peak_lfg_nm3h)} Nm³/h (Year ${results.summary.peak_year})`, 35)
       .text(`Total CH4: ${formatNumber(results.summary.total_ch4_tonnes)} tonnes`, 35)
       .moveDown(0.4);
    
    doc.font('Helvetica-Bold')
       .text('Collectable Landfill Gas:', 30)
       .font('Helvetica')
       .text(`Peak Collection: ${formatNumber(results.summary.peak_collectable_lfg_nm3h)} Nm³/h (Year ${results.summary.peak_collectable_year})`, 35)
       .text(`Total Collectable: ${formatNumber(results.summary.total_collectable_gas_million_nm3, 2)} million Nm³`, 35)
       .moveDown(0.4);
    
    if (results.flareConfig) {
        doc.font('Helvetica-Bold')
           .text('Flare System Configuration:', 30)
           .font('Helvetica');
        
        results.flareConfig.flares.forEach((flare, idx) => {
            doc.text(`${flare.name}: ${formatNumber(flare.capacity_max_nm3h)} Nm³/h (Range: ${formatNumber(flare.capacity_min_nm3h)}-${formatNumber(flare.capacity_max_nm3h)} Nm³/h)`, 35);
        });
        
        doc.text(`Total Capacity: ${formatNumber(results.flareConfig.totalCapacity)} Nm³/h`, 35)
           .text(`Average Flare Coverage: ${results.flareConfig.averageCoverage.toFixed(1)}%`, 35);
        
        if (results.flareConfig.flareAvailability && results.flareConfig.flareAvailability < 1.0) {
            doc.text(`Flare Availability: ${(results.flareConfig.flareAvailability * 100).toFixed(0)}%`, 35);
        }
        
        doc.moveDown(0.4);
    }
    
    if (results.carbonCredits) {
        doc.font('Helvetica-Bold')
           .text('Carbon Credits (from Flaring):', 30)
           .font('Helvetica')
           .text(`Total: ${formatNumber(results.carbonCredits.totalCredits)} tCO₂eq`, 35)
           .moveDown(0.4);
    }
    
    doc.font('Helvetica-Bold')
       .text('Energy Generation:', 30)
       .font('Helvetica')
       .text(`Peak Power: ${formatNumber(results.summary.peak_power_kw)} kW`, 35)
       .text(`Total Energy: ${formatNumber(results.summary.total_energy_gwh, 2)} GWh`, 35);
    
    // ========================================================================
    // PAGE 2: BOTH CHARTS SIDE BY SIDE
    // ========================================================================
    
    doc.addPage();
    addPageHeader(doc, logoPath);
    doc.moveDown(1);
    
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('Gas Production & Energy Analysis', 30, doc.y)
       .moveDown(0.8);
    
    const chart1 = await createGasWasteChart(graphData.gasWaste, results.metadata);
    const chart2 = await createPowerEnergyChart(graphData.powerEnergy, results.metadata);
    
    // Chart 1 on top - reduced size to fit both charts
    doc.image(chart1, 50, doc.y, { width: 480 });
    doc.moveDown(12);
    
    // Chart 2 below - ensure it fits on page
    const chart2Y = doc.y;
    if (chart2Y > 450) {
        doc.addPage();
        addPageHeader(doc, logoPath);
        doc.y = 90;
    }
    doc.image(chart2, 50, doc.y, { width: 480 });
    
    // ========================================================================
    // PAGE 3+: DATA TABLE WITH FORMATTING
    // ========================================================================
    
    doc.addPage();
    addPageHeader(doc, logoPath);
    doc.moveDown(1);
    
    doc.fontSize(13)
       .font('Helvetica-Bold')
       .text('Annual Results Table', 30, doc.y)
       .moveDown(0.7);
    
    // Table headers with background
    const tableTop = doc.y;
    const colWidths = [40, 45, 60, 60, 55, 55, 50, 55, 55];
    const headers = ['Year', 'Waste\n(Mto)', 'Gen.\n(Nm³/h)', 'Collect.\n(Nm³/h)', 'Flared\n(Nm³/h)', 'Cum.Gas\n(M·Nm³)', 'Power\n(kW)', 'Energy\n(GWh)', 'Credits\n(tCO₂eq)'];
    
    // Header background
    doc.rect(30, tableTop - 2, 505, 22).fillAndStroke('#003366', '#003366');
    
    // Header text
    doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#FFFFFF');
    let xPos = 30;
    headers.forEach((header, i) => {
        doc.text(header, xPos, tableTop, { width: colWidths[i], align: 'center' });
        xPos += colWidths[i];
    });
    
    doc.fillColor('#000000');
    doc.moveDown(1.8);
    
    // Table rows with alternating colors and consistent borders
    doc.font('Helvetica').fontSize(7);
    let rowIndex = 0;
    
    results.annual_results.forEach((row, index) => {
        if (doc.y > 750) {
            doc.addPage();
            addPageHeader(doc, logoPath);
            doc.y = 90;
            rowIndex = 0;
        }
        
        const rowY = doc.y;
        const carbonCredit = results.carbonCredits?.annualCredits.find(c => c.year === row.year);
        
        // Alternating row background
        const bgColor = rowIndex % 2 === 0 ? '#F5F5F5' : '#FFFFFF';
        doc.rect(30, rowY - 1, 505, 14).fillAndStroke(bgColor, '#CCCCCC');
        doc.lineWidth(0.5);
        
        xPos = 30;
        
        const rowData = [
            row.year.toString(),
            row.waste_input_mtonnes.toFixed(6),
            formatNumber(row.lfg_nm3_per_hour),
            formatNumber(row.collectable_lfg_nm3h),
            formatNumber(row.flared_lfg_nm3h || 0),
            formatNumber(row.cumulative_gas_million_nm3, 2),
            formatNumber(row.power_potential_kw),
            formatNumber(row.cumulative_energy_gwh, 2),
            formatNumber(carbonCredit?.net_carbon_credits_tco2eq || 0)
        ];
        
        doc.fillColor('#000000');
        rowData.forEach((data, i) => {
            // Center text both horizontally and vertically
            const textHeight = 14;
            const textY = rowY + (textHeight - 7) / 2 - 1;  // Vertically center
            doc.text(data, xPos, textY, { width: colWidths[i], align: 'center' });
            xPos += colWidths[i];
        });
        
        doc.moveDown(0.8);
        rowIndex++;
    });
    
    // ========================================================================
    // LAST PAGE: DISCLAIMER
    // ========================================================================
    
    doc.addPage();
    addPageHeader(doc, logoPath);
    doc.moveDown(2);
    
    doc.fontSize(8)
       .font('Helvetica-Bold')
       .fillColor('#003366')
       .text('Important Notice', 30, doc.y)
       .fillColor('#000000')
       .moveDown(1);
    
    doc.fontSize(8)
       .font('Helvetica')
       .text(
           'Simulation done by TrustVal GmbH. This gas production forecast is an estimate based on available data and standard modelling assumptions. Actual landfill gas generation may vary, and the results must be verified and refined through on-site sampling and gas extraction pumping trials. Accordingly, no liability is accepted for decisions made solely on the basis of this preliminary forecast.',
           30,
           doc.y,
           { align: 'left', lineGap: 4 }
       )
       .moveDown(2);
    
    // Footer
    doc.fontSize(8)
       .fillColor('#666666')
       .text('TrustVal GmbH', 30, doc.y)
       .text(`Report generated: ${new Date().toLocaleString()}`, 30)
       .text('Based on IPCC Waste Model and 2006 IPCC Guidelines Volume 5 (Waste) - Chapter 2 (logic) and 3 (waste composition)', 30, doc.y, { align: 'left' })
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
        calculateCarbonCredits,
        calculateMCF,  // NEW: Export MCF calculation function
        formatNumber   // Export formatting function
    };
}
