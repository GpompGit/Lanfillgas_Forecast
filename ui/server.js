import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load calculator modules (CommonJS)
const calcPath = path.join(__dirname, '..', 'Landfill Gas generation Forecast');
const enhancedCalc = require(path.join(calcPath, 'fod-calculator-enhanced-v2.3.js'));
const pdfGenerator = require(path.join(calcPath, 'pdf-report-generator-v2.3.js'));
const logoPath = path.join(calcPath, 'trustval-logo.png');

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// POST /api/calculate — run FOD calculation, return JSON results
app.post('/api/calculate', (req, res) => {
  try {
    const inputData = req.body;
    const results = enhancedCalc.calculateLandfillGas(inputData);

    // Optimize flare configuration
    const flareAvailability = inputData.collectionSystem.flareAvailability || 0.95;
    const flareConfig = pdfGenerator.optimizeFlareConfiguration(
      results.annual_results,
      flareAvailability
    );
    results.annual_results = flareConfig.annualFlared;
    results.flareConfig = flareConfig;

    // Calculate carbon credits
    const flareCombustionEfficiency = inputData.collectionSystem.flareCombustionEfficiency || 0.99;
    const carbonCredits = pdfGenerator.calculateCarbonCredits(
      results.annual_results,
      flareCombustionEfficiency,
      results.totals.total_blower_emissions_tCO2eq,
      { energyGeneration: inputData.energySystem?.energyGeneration }
    );
    results.carbonCredits = carbonCredits;

    // Filter to crediting period if specified
    if (inputData.creditingPeriod) {
      const cpStart = inputData.creditingPeriod.start;
      const cpEnd = inputData.creditingPeriod.end;

      results.annual_results = results.annual_results.filter(
        r => r.year >= cpStart && r.year <= cpEnd
      );
      carbonCredits.annualCredits = carbonCredits.annualCredits.filter(
        c => c.year >= cpStart && c.year <= cpEnd
      );
      carbonCredits.totalRawCredits = carbonCredits.annualCredits.reduce((s, c) => s + c.raw_carbon_credits_tco2eq, 0);
      carbonCredits.totalINDAadjustment = carbonCredits.annualCredits.reduce((s, c) => s + c.inda_adjustment_tco2eq, 0);
      carbonCredits.totalGrossCredits = carbonCredits.annualCredits.reduce((s, c) => s + c.gross_carbon_credits_tco2eq, 0);
      carbonCredits.totalNetCredits = carbonCredits.annualCredits.reduce((s, c) => s + c.net_carbon_credits_tco2eq, 0);
      carbonCredits.avgAnnualCredits = carbonCredits.annualCredits.length > 0
        ? carbonCredits.totalNetCredits / carbonCredits.annualCredits.length : 0;
    }

    res.json(results);
  } catch (err) {
    console.error('Calculation error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/generate-pdf — run full pipeline, return PDF file
app.post('/api/generate-pdf', async (req, res) => {
  const tmpFile = path.join(os.tmpdir(), `lfg-report-${Date.now()}.pdf`);

  try {
    const inputData = req.body;
    const results = enhancedCalc.calculateLandfillGas(inputData);

    // Flare optimization
    const flareAvailability = inputData.collectionSystem.flareAvailability || 0.95;
    const flareConfig = pdfGenerator.optimizeFlareConfiguration(
      results.annual_results,
      flareAvailability
    );
    results.annual_results = flareConfig.annualFlared;
    results.flareConfig = flareConfig;

    // Carbon credits
    const flareCombustionEfficiency = inputData.collectionSystem.flareCombustionEfficiency || 0.99;
    const carbonCredits = pdfGenerator.calculateCarbonCredits(
      results.annual_results,
      flareCombustionEfficiency,
      results.totals.total_blower_emissions_tCO2eq,
      { energyGeneration: inputData.energySystem?.energyGeneration }
    );
    results.carbonCredits = carbonCredits;

    // Crediting period filter
    if (inputData.creditingPeriod) {
      const cpStart = inputData.creditingPeriod.start;
      const cpEnd = inputData.creditingPeriod.end;
      results.annual_results = results.annual_results.filter(r => r.year >= cpStart && r.year <= cpEnd);
      carbonCredits.annualCredits = carbonCredits.annualCredits.filter(c => c.year >= cpStart && c.year <= cpEnd);
      carbonCredits.totalRawCredits = carbonCredits.annualCredits.reduce((s, c) => s + c.raw_carbon_credits_tco2eq, 0);
      carbonCredits.totalINDAadjustment = carbonCredits.annualCredits.reduce((s, c) => s + c.inda_adjustment_tco2eq, 0);
      carbonCredits.totalGrossCredits = carbonCredits.annualCredits.reduce((s, c) => s + c.gross_carbon_credits_tco2eq, 0);
      carbonCredits.totalNetCredits = carbonCredits.annualCredits.reduce((s, c) => s + c.net_carbon_credits_tco2eq, 0);
      carbonCredits.avgAnnualCredits = carbonCredits.annualCredits.length > 0
        ? carbonCredits.totalNetCredits / carbonCredits.annualCredits.length : 0;
    }

    // Graph data
    const graphDataGasWaste = {
      ...enhancedCalc.extractGraphDataGasWaste(results),
      flared_lfg_nm3h: results.annual_results.map(r => r.flared_lfg_nm3h || 0),
    };
    const graphDataPowerEnergy = enhancedCalc.extractGraphDataPowerEnergy(results);
    const graphData = { gasWaste: graphDataGasWaste, powerEnergy: graphDataPowerEnergy };

    // L0 and k values
    const kValues = results.k_values;
    const l0Values = {};
    for (const [wasteType, doc] of Object.entries(enhancedCalc.DOC_VALUES)) {
      l0Values[wasteType] = doc * 0.5 * 0.5 * (16 / 12);
    }

    // Waste composition from first waste entry
    const wasteComposition = inputData.wasteData[0]?.composition || {};

    // Build projectInfo
    const projectInfo = {
      landfillName: (inputData.location.name || 'Landfill') + ' Landfill',
      location: inputData.location.country || '',
      coordinates: {
        latitude: inputData.location.latitude,
        longitude: inputData.location.longitude,
      },
      meanAnnualTemperature: inputData.location.meanAnnualTemperature,
      annualPrecipitation: inputData.location.annualPrecipitation,
      author: 'TrustVal GmbH',
      wasteComposition,
      kValues,
      l0Values,
      managementClassification: results.metadata.managementClassification,
      managementClassificationName: results.metadata.MCFName,
      MCF: results.metadata.MCF,
      flareAvailability,
      flareCombustionEfficiency,
      creditingPeriod: inputData.creditingPeriod,
      energyGenerationEnabled: inputData.energySystem?.energyGeneration ?? false,
      engineAvailability: inputData.energySystem?.engineAvailability ?? 0.75,
      startYearElectricityProduction: inputData.energySystem?.startYearElectricityProduction,
      blowerDeltaPressure: results.metadata.blowerDeltaPressure_mbar,
      gridMixGreyEmissions: inputData.energySystem?.gridMixGreyEmissions ?? 0,
    };

    // Generate PDF
    const logo = fs.existsSync(logoPath) ? logoPath : null;
    await pdfGenerator.generatePDFReport(results, graphData, tmpFile, projectInfo, logo);

    // Stream PDF back
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="landfill-gas-report.pdf"');
    const stream = fs.createReadStream(tmpFile);
    stream.pipe(res);
    stream.on('end', () => fs.unlink(tmpFile, () => {}));
  } catch (err) {
    console.error('PDF generation error:', err);
    fs.unlink(tmpFile, () => {});
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`);
});
