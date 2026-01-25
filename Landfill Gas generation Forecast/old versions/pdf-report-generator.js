/**
 * PDF Report Generator for Landfill Gas Analysis
 * 
 * Generates professional PDF reports with:
 * - Dual-axis charts (Gas vs Waste, Power vs Energy)
 * - Complete data tables
 * - Summary statistics
 * 
 * Uses: PDFKit for PDF generation, ChartJS-node-canvas for charts
 */

const PDFDocument = require('pdfkit');
const fs = require('fs');
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');

// ============================================================================
// CHART GENERATION
// ============================================================================

/**
 * Create dual-axis chart: Gas (Nm³/h) vs Waste (Mto)
 */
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
                    pointRadius: 3
                },
                {
                    label: 'Collectable LFG (Nm³/h)',
                    data: graphData.collectable_lfg_nm3h,
                    borderColor: 'rgb(75, 192, 192)',
                    backgroundColor: 'rgba(75, 192, 192, 0.2)',
                    borderWidth: 3,
                    yAxisID: 'y-gas',
                    fill: true,
                    pointRadius: 4,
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
                    text: 'Landfill Gas Generation vs Waste Input',
                    font: { size: 18, weight: 'bold' }
                },
                legend: {
                    display: true,
                    position: 'top'
                },
                subtitle: {
                    display: true,
                    text: `Collection Efficiency: ${metadata.collection_efficiency_pc}% | Start: ${metadata.collection_start_year}`,
                    font: { size: 12 }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Year',
                        font: { size: 14, weight: 'bold' }
                    }
                },
                'y-gas': {
                    type: 'linear',
                    position: 'left',
                    title: {
                        display: true,
                        text: 'Gas Flow (Nm³/h)',
                        font: { size: 14, weight: 'bold' }
                    },
                    ticks: {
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
                        font: { size: 14, weight: 'bold' }
                    },
                    grid: {
                        drawOnChartArea: false
                    },
                    ticks: {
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

/**
 * Create dual-axis chart: Power (kW) vs Energy (GWh cumulative)
 */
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
                    pointRadius: 4,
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
                    pointRadius: 4,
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
                    font: { size: 18, weight: 'bold' }
                },
                legend: {
                    display: true,
                    position: 'top'
                },
                subtitle: {
                    display: true,
                    text: `Engine Efficiency: ${metadata.engine_efficiency_pc.toFixed(1)}%`,
                    font: { size: 12 }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Year',
                        font: { size: 14, weight: 'bold' }
                    }
                },
                'y-power': {
                    type: 'linear',
                    position: 'left',
                    title: {
                        display: true,
                        text: 'Power Potential (kW)',
                        font: { size: 14, weight: 'bold' }
                    },
                    ticks: {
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
                        font: { size: 14, weight: 'bold' }
                    },
                    grid: {
                        drawOnChartArea: false
                    },
                    ticks: {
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
// PDF GENERATION
// ============================================================================

/**
 * Generate complete PDF report
 * @param {Object} results - Results from calculateLandfillGasEnhanced
 * @param {Object} graphData - Graph data objects
 * @param {string} outputPath - Path for output PDF file
 * @param {Object} projectInfo - Optional project information
 */
async function generatePDFReport(results, graphData, outputPath, projectInfo = {}) {
    const doc = new PDFDocument({ 
        size: 'A4', 
        margin: 50,
        info: {
            Title: projectInfo.title || 'Landfill Gas Generation Report',
            Author: projectInfo.author || 'TrustVal GmbH',
            Subject: 'IPCC FOD Model Analysis'
        }
    });
    
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);
    
    // ========================================================================
    // PAGE 1: TITLE AND SUMMARY
    // ========================================================================
    
    // Title
    doc.fontSize(24)
       .font('Helvetica-Bold')
       .text('Landfill Gas Generation Report', { align: 'center' })
       .moveDown(0.5);
    
    doc.fontSize(14)
       .font('Helvetica')
       .text('IPCC First-Order Decay (FOD) Model Analysis', { align: 'center' })
       .moveDown(2);
    
    // Project Information
    if (projectInfo.name) {
        doc.fontSize(12)
           .font('Helvetica-Bold')
           .text('Project Information', { underline: true })
           .moveDown(0.5)
           .font('Helvetica')
           .text(`Project Name: ${projectInfo.name}`)
           .text(`Location: ${projectInfo.location || 'N/A'}`)
           .text(`Report Date: ${new Date().toLocaleDateString()}`)
           .moveDown(1.5);
    }
    
    // Metadata
    doc.fontSize(12)
       .font('Helvetica-Bold')
       .text('Site Parameters', { underline: true })
       .moveDown(0.5)
       .font('Helvetica')
       .text(`Climate Zone: ${results.metadata.climateZone}`)
       .text(`Methane Correction Factor (MCF): ${results.metadata.MCF}`)
       .text(`Collection Efficiency: ${results.metadata.collection_efficiency_pc}%`)
       .text(`Collection Start Year: ${results.metadata.collection_start_year}`)
       .text(`Engine Efficiency: ${results.metadata.engine_efficiency_pc.toFixed(1)}%`)
       .text(`Analysis Period: ${results.metadata.startYear} - ${results.metadata.projectionEndYear}`)
       .moveDown(1.5);
    
    // Summary Statistics
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('Summary Results', { underline: true })
       .moveDown(0.5);
    
    // Generated Gas
    doc.fontSize(11)
       .font('Helvetica-Bold')
       .text('Generated Landfill Gas:')
       .font('Helvetica')
       .text(`  Peak Generation: ${results.summary.peak_lfg_nm3h.toFixed(2)} Nm³/h (Year ${results.summary.peak_year})`)
       .text(`  Total CH₄: ${results.summary.total_ch4_tonnes.toFixed(2)} tonnes`)
       .text(`  Total CO₂eq: ${results.summary.total_co2eq_tonnes.toFixed(2)} tonnes`)
       .moveDown(0.5);
    
    // Collectable Gas
    doc.font('Helvetica-Bold')
       .text('Collectable Landfill Gas:')
       .font('Helvetica')
       .text(`  Peak Collection: ${results.summary.peak_collectable_lfg_nm3h.toFixed(2)} Nm³/h (Year ${results.summary.peak_collectable_year})`)
       .text(`  Total Collectable: ${results.summary.total_collectable_gas_million_nm3.toFixed(3)} million Nm³`)
       .text(`  Final Cumulative: ${results.summary.final_cumulative_gas_million_nm3.toFixed(3)} million Nm³`)
       .moveDown(0.5);
    
    // Energy
    doc.font('Helvetica-Bold')
       .text('Energy Generation Potential:')
       .font('Helvetica')
       .text(`  Peak Power: ${results.summary.peak_power_kw.toFixed(2)} kW (Year ${results.summary.peak_power_year})`)
       .text(`  Average Power: ${results.summary.average_power_kw.toFixed(2)} kW`)
       .text(`  Total Energy: ${results.summary.total_energy_gwh.toFixed(3)} GWh`)
       .text(`  Final Cumulative Energy: ${results.summary.final_cumulative_energy_gwh.toFixed(3)} GWh`)
       .moveDown(1);
    
    // ========================================================================
    // PAGE 2: CHART 1 - GAS VS WASTE
    // ========================================================================
    
    doc.addPage();
    
    doc.fontSize(16)
       .font('Helvetica-Bold')
       .text('Gas Generation vs Waste Input', { align: 'center' })
       .moveDown(1);
    
    const chart1 = await createGasWasteChart(graphData.gasWaste, results.metadata);
    doc.image(chart1, 50, doc.y, { width: 500 });
    
    // ========================================================================
    // PAGE 3: CHART 2 - POWER VS ENERGY
    // ========================================================================
    
    doc.addPage();
    
    doc.fontSize(16)
       .font('Helvetica-Bold')
       .text('Power Potential vs Cumulative Energy', { align: 'center' })
       .moveDown(1);
    
    const chart2 = await createPowerEnergyChart(graphData.powerEnergy, results.metadata);
    doc.image(chart2, 50, doc.y, { width: 500 });
    
    // ========================================================================
    // PAGE 4+: DATA TABLE
    // ========================================================================
    
    doc.addPage();
    
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('Annual Results Table', { align: 'center' })
       .moveDown(1);
    
    // Table headers
    const tableTop = doc.y;
    const colWidths = [40, 50, 70, 70, 70, 60, 60, 70];
    const headers = ['Year', 'Waste\n(Mto)', 'Gen. LFG\n(Nm³/h)', 'Collect.\n(Nm³/h)', 'Cum. Gas\n(10⁶Nm³)', 'Power\n(kW)', 'Energy\n(GWh)', 'Cum. Energy\n(GWh)'];
    
    doc.fontSize(8).font('Helvetica-Bold');
    let xPos = 50;
    headers.forEach((header, i) => {
        doc.text(header, xPos, tableTop, { width: colWidths[i], align: 'center' });
        xPos += colWidths[i];
    });
    
    doc.moveDown(1.5);
    
    // Table rows
    doc.font('Helvetica').fontSize(7);
    
    results.annual_results.forEach((row, index) => {
        if (doc.y > 700) {  // New page if needed
            doc.addPage();
            doc.y = 50;
        }
        
        const rowY = doc.y;
        xPos = 50;
        
        const rowData = [
            row.year.toString(),
            row.waste_input_mtonnes.toFixed(6),
            row.lfg_nm3_per_hour.toFixed(1),
            row.collectable_lfg_nm3h.toFixed(1),
            row.cumulative_gas_million_nm3.toFixed(3),
            row.power_potential_kw.toFixed(1),
            row.energy_potential_gwh.toFixed(4),
            row.cumulative_energy_gwh.toFixed(3)
        ];
        
        rowData.forEach((data, i) => {
            doc.text(data, xPos, rowY, { width: colWidths[i], align: 'right' });
            xPos += colWidths[i];
        });
        
        doc.moveDown(0.7);
    });
    
    // ========================================================================
    // FOOTER ON LAST PAGE
    // ========================================================================
    
    doc.moveDown(2);
    doc.fontSize(8)
       .font('Helvetica-Oblique')
       .text('Generated using IPCC 2006 Guidelines for National Greenhouse Gas Inventories', { align: 'center' })
       .text(`Report generated: ${new Date().toLocaleString()}`, { align: 'center' });
    
    doc.end();
    
    return new Promise((resolve, reject) => {
        stream.on('finish', () => {
            console.log(`PDF report generated: ${outputPath}`);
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
        createPowerEnergyChart
    };
}
