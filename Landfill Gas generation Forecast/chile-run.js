/**
 * Chile LFG Programme — site runner
 * TrustVal GmbH · Tom Bachmann · 07.08.2026
 *
 * Runs one site config through the v2.3 engine and emits a per-year table plus
 * a CSV. Engine files are NOT modified. Two engine behaviours are handled here
 * and both are documented in chile-common.js:
 *   - the PACM INDA haircut is suppressed (Article 6.2, not Article 6.4)
 *   - the biogenic-CO2 deduction is reported both ways
 *
 * Usage:  node la-hormiga.js   |   node las-quilas.js   |   node morrompulli.js
 *         node chile-run.js --all      (all three plus programme total)
 */

const enhancedCalc = require('./fod-calculator-enhanced-v2.3.js');
const pdfGenerator = require('./pdf-report-generator-v2.3.js');
const common = require('./chile-common.js');
const fs = require('fs');
const path = require('path');

const OUT_DIR = process.env.CHILE_OUT_DIR || __dirname;


/**
 * Size the flare to the full crediting-period peak collectable flow.
 * Engine-equivalent maths, without the 85% cost heuristic.
 */
function sizeFlareToPeak(annualResults, flareAvailability, creditingPeriod) {
    const inCP = annualResults.filter(r =>
        r.collectable_lfg_nm3h > 0 &&
        r.year >= creditingPeriod.start && r.year <= creditingPeriod.end);
    if (inCP.length === 0) {
        return { capacity: 0, minFlow: 0, belowTurndown: [],
                 annualFlared: annualResults.map(r => ({ ...r,
                     flared_lfg_nm3h: 0, flared_ch4_tonnes: 0, unflared_lfg_nm3h: 0 })) };
    }
    const peak = Math.max(...inCP.map(r => r.collectable_lfg_nm3h));
    const capacity = Math.ceil(peak / 100) * 100;
    const minFlow = capacity / 5;                    // 1:5 turndown, engine convention
    const belowTurndown = [];

    const annualFlared = annualResults.map(r => {
        if (r.collectable_lfg_nm3h === 0) {
            return { ...r, flared_lfg_nm3h: 0, flared_ch4_tonnes: 0, unflared_lfg_nm3h: 0 };
        }
        if (r.year >= creditingPeriod.start && r.year <= creditingPeriod.end
            && r.collectable_lfg_nm3h < minFlow) {
            belowTurndown.push(r.year);
        }
        const flared = Math.min(r.collectable_lfg_nm3h, capacity) * flareAvailability;
        // engine convention: CH4 share 0.5, density 0.717 t/Nm3, 8760 h/yr
        const flaredCH4_tonnes = flared * 0.5 * 8760 / 1000 * 0.717;
        return { ...r, flared_lfg_nm3h: flared, flared_ch4_tonnes: flaredCH4_tonnes,
                 unflared_lfg_nm3h: r.collectable_lfg_nm3h - flared };
    });
    return { capacity, minFlow, peak, belowTurndown, annualFlared };
}

function run(site, opts = {}) {
    // `--pdf` on the command line works for the per-site entry points too
    // (`node las-quilas.js --pdf`) without editing each site config.
    if (opts.pdf === undefined) opts = { ...opts, pdf: process.argv.includes('--pdf') };
    const { inputData, wasteComposition, siteKey, siteLabel } = site;

    const results = enhancedCalc.calculateLandfillGas(inputData);

    // ------------------------------------------------------------------
    // FLARE SIZING — deliberately NOT the engine's optimizeFlareConfiguration().
    //
    // The engine sizes the primary flare at 85% of peak collectable flow and
    // clips everything above it (pdf-report-generator-v2.3.js, primaryFlareMax
    // = roundTo100(peakFlow * 0.85)). That is a sensible CAPEX heuristic -- do
    // not buy capacity for a brief peak -- but it silently caps the CREDIT
    // forecast at an equipment-sizing decision that has not been taken. At Las
    // Quilas and Morrompulli it was truncating the crediting-period volume.
    //
    // Here the flare is sized to the FULL crediting-period peak, rounded up to
    // the next 100 Nm3/h, with the engine's 1:5 turndown. The credited quantity
    // then reflects the gas rather than a procurement assumption. The required
    // capacity is reported per site so CAPEX can be sized against it -- this
    // raises the flare specification relative to the 85% heuristic.
    const flareConfig = sizeFlareToPeak(
        results.annual_results,
        inputData.collectionSystem.flareAvailability,
        inputData.creditingPeriod
    );
    results.annual_results = flareConfig.annualFlared;

    // INDA suppressed by passing the empty options object — see chile-common.js
    const credits = pdfGenerator.calculateCarbonCredits(
        results.annual_results,
        inputData.collectionSystem.flareCombustionEfficiency,
        results.totals.total_blower_emissions_tCO2eq,
        common.creditOptions
    );
    if (credits.indaApplied) {
        throw new Error('INDA was applied — Article 6.2 requires it suppressed. Check creditOptions.');
    }

    const adjusted = common.addBackBiogenicCO2(credits.annualCredits);

    const { start: cpStart, end: cpEnd } = inputData.creditingPeriod;
    const inPeriod = results.annual_results.filter(r => r.year >= cpStart && r.year <= cpEnd);
    const creditsInPeriod = adjusted.filter(c => c.year >= cpStart && c.year <= cpEnd);

    const rows = common.buildReportRows({ annual_results: inPeriod }, creditsInPeriod);

    const tot = k => rows.reduce((s, r) => s + (r[k] || 0), 0);
    const summary = {
        siteKey, siteLabel,
        climateZone: results.metadata.climateZone,
        MCF: results.metadata.MCF,
        MCFName: results.metadata.MCFName,
        collectionPc: inputData.collectionSystem.degreeCollectionPc,
        wasteTotal: inputData.wasteData.reduce((s, w) => s + w.amount, 0),
        period: `${cpStart}-${cpEnd}`,
        ch4_generated_t: tot('ch4_generated_t'),
        ch4_destroyed_t: tot('ch4_destroyed_t'),
        engine_credits: tot('engine_credits_tco2eq'),
        vmr0016_credits: tot('vmr0016_credits_tco2eq'),
        auth100: tot('authorised_100pc_tco2eq'),
        auth50: tot('authorised_50pc_tco2eq'),
        avgAnnual: tot('vmr0016_credits_tco2eq') / rows.length,
        peakLFG: Math.max(...inPeriod.map(r => r.lfg_generated_nm3h)),
        flareCapacity: flareConfig.capacity,
        flareMinFlow: flareConfig.minFlow,
        peakCollectable: flareConfig.peak,
        belowTurndown: flareConfig.belowTurndown,
        rows
    };

    if (!opts.quiet) printSite(summary);

    const csvPath = path.join(OUT_DIR, `260807_TrustVal_${siteKey}-LFG-Forecast-v3.csv`);
    const header = ['Year', 'Waste (t)', 'LFG generated (Nm3/h)', 'CH4 generated (t)',
                    'Collectable (Nm3/h)', 'Flared (Nm3/h)', 'CH4 destroyed (t)',
                    'Engine credits (tCO2eq)', 'VMR0016 credits (tCO2eq)',
                    'Authorised @100% (tCO2eq)', 'Authorised @50% (tCO2eq)'];
    const lines = rows.map(r => [r.year, r.waste_t, r.lfg_generated_nm3h.toFixed(0),
        r.ch4_generated_t.toFixed(0), r.collectable_nm3h.toFixed(0), r.flared_nm3h.toFixed(0),
        r.ch4_destroyed_t.toFixed(0), r.engine_credits_tco2eq.toFixed(0),
        r.vmr0016_credits_tco2eq.toFixed(0), r.authorised_100pc_tco2eq.toFixed(0),
        r.authorised_50pc_tco2eq.toFixed(0)].join(','));
    fs.writeFileSync(csvPath, header.join(',') + '\n' + lines.join('\n'), 'utf8');
    if (!opts.quiet) console.log(`\n  CSV: ${csvPath}`);

    if (opts.pdf) {
        summary.pdfPath = writePDF({ site, results, flareConfig, creditsInPeriod, rows, summary });
    }

    return summary;
}


/**
 * Emit the v2.3 engine's PDF report for a Chile site.
 * Added 12.08.2026 — the 07.08 v3 run produced CSV + console output only, so no
 * site had a citable forecast document to reference from the business-plan
 * workbook (`Forecast!B3`). This reuses the engine's own generatePDFReport();
 * neither engine core file is modified.
 *
 * Two shape adaptations are needed and both are deliberate:
 *
 * (1) FLARE CONFIG. The report expects the engine's optimizeFlareConfiguration()
 *     shape. This runner deliberately does NOT use that function (see the note
 *     at sizeFlareToPeak above — the engine's 85%-of-peak heuristic was
 *     truncating the credited quantity at Las Quilas and Morrompulli). The
 *     single flare sized to the full crediting-period peak is presented in the
 *     report's shape so the document states the capacity the forecast actually
 *     assumes.
 *
 * (2) CREDIT TOTALS restricted to the CREDITING PERIOD. calculateCarbonCredits()
 *     totals across the whole projection horizon; the CSV, the business-plan
 *     workbook and every quoted programme figure are crediting-period totals.
 *     Passing lifetime totals would put a headline in the PDF that contradicts
 *     the workbook it is cited from. Totals below are the same sums the CSV
 *     carries, so PDF == CSV == workbook by construction.
 *
 * The headline is the ENGINE basis (gross), matching the workbook basis chosen
 * for La Hormiga. The VMR0016-consistent figure — engine basis with the
 * non-methodological biogenic-CO2 deduction added back, see chile-common.js
 * note (2) — is printed to console alongside it and is NOT the headline.
 */
function writePDF({ site, results, flareConfig, creditsInPeriod, rows, summary }) {
    const { inputData, wasteComposition, siteKey } = site;

    const kValues = results.k_values;
    const l0Values = {};
    for (const [wt, doc] of Object.entries(enhancedCalc.DOC_VALUES)) {
        l0Values[wt] = doc * 0.5 * 0.5 * (16 / 12);
    }

    const graphData = {
        gasWaste: {
            ...enhancedCalc.extractGraphDataGasWaste(results),
            flared_lfg_nm3h: results.annual_results.map(r => r.flared_lfg_nm3h || 0)
        },
        powerEnergy: enhancedCalc.extractGraphDataPowerEnergy(results)
    };

    const sum = k => creditsInPeriod.reduce((s, c) => s + (c[k] || 0), 0);
    const grossCP = sum('gross_carbon_credits_tco2eq');

    results.flareConfig = {
        flares: [{
            capacity: flareConfig.capacity,
            minFlow: flareConfig.minFlow,
            activeYears: rows.map(r => r.year)
        }],
        totalCapacity: flareConfig.capacity,
        averageCoverage: flareConfig.peak > 0
            ? Math.min(1, flareConfig.capacity / flareConfig.peak) : 0
    };

    results.carbonCredits = {
        indaApplied: false,                       // Article 6.2 — PACM INDA suppressed
        totalRawCredits: sum('raw_carbon_credits_tco2eq'),
        totalINDAadjustment: 0,
        totalGrossCredits: grossCP,
        blowerEmissionsDeduction: 0,              // flare-only, grid factor 0
        totalNetCredits: grossCP,
        avgAnnualCredits: creditsInPeriod.length ? grossCP / creditsInPeriod.length : 0,
        annualCredits: creditsInPeriod
    };

    const projectInfo = {
        landfillName: inputData.location.name,
        location: inputData.location.country,
        coordinates: { latitude: inputData.location.latitude,
                       longitude: inputData.location.longitude },
        meanAnnualTemperature: inputData.location.meanAnnualTemperature,
        annualPrecipitation: inputData.location.annualPrecipitation,
        author: 'TrustVal GmbH',
        wasteComposition, kValues, l0Values,
        managementClassification: results.metadata.managementClassification,
        managementClassificationName: results.metadata.MCFName,
        MCF: results.metadata.MCF,
        flareAvailability: inputData.collectionSystem.flareAvailability,
        flareCombustionEfficiency: inputData.collectionSystem.flareCombustionEfficiency,
        creditingPeriod: inputData.creditingPeriod,
        energyGenerationEnabled: inputData.energySystem.energyGeneration,
        engineAvailability: inputData.energySystem.engineAvailability,
        startYearElectricityProduction: inputData.energySystem.startYearElectricityProduction,
        blowerDeltaPressure: results.metadata.blowerDeltaPressure_mbar,
        gridMixGreyEmissions: inputData.energySystem.gridMixGreyEmissions
    };

    const NAME = { 'la-hormiga': 'LaHormiga', 'las-quilas': 'LasQuilas',
                   'morrompulli': 'Morrompulli' };
    const stamp = process.env.CHILE_PDF_DATE || '260812';
    const pdfPath = path.join(OUT_DIR,
        `${stamp}_TrustVal_${NAME[siteKey] || siteKey}-LFG-Forecast-v3.pdf`);

    console.log(`\n  Generating PDF report...`);
    console.log(`  Headline basis: ENGINE ${Math.round(grossCP).toLocaleString('en-US')} tCO2eq ` +
                `(VMR0016-consistent ${Math.round(summary.vmr0016_credits).toLocaleString('en-US')} not used as headline)`);
    return pdfGenerator.generatePDFReport(
        results, graphData, pdfPath, projectInfo,
        path.join(__dirname, 'trustval-logo.png')
    ).then(() => { console.log(`  PDF: ${pdfPath}`); return pdfPath; });
}

function printSite(s) {
    console.log('\n' + '='.repeat(78));
    console.log(s.siteLabel);
    console.log('='.repeat(78));
    console.log(`  Climate zone     : ${s.climateZone}`);
    console.log(`  MCF              : ${s.MCF} (${s.MCFName})`);
    console.log(`  Collection eff.  : ${s.collectionPc}%  [ex-ante assumption, not a methodology parameter]`);
    console.log(`  Waste in place   : ${Math.round(s.wasteTotal).toLocaleString('en-US')} t`);
    console.log(`  Peak LFG in CP   : ${s.peakLFG.toFixed(0)} Nm3/h`);
    console.log(`  Flare required   : ${s.flareCapacity} Nm3/h (peak collectable ${s.peakCollectable.toFixed(0)}, turndown min ${s.flareMinFlow})`);
    if (s.belowTurndown.length) {
        console.log(`  ** BELOW TURNDOWN in ${s.belowTurndown.join(', ')} — flare cannot run stably; specify a lower-turndown unit`);
    }
    console.log('');
    console.log('  Year |   Waste t | LFG Nm3/h | Collect. | Flared | CH4 dest. |  VMR0016 |   @50%');
    console.log('  ' + '-'.repeat(74));
    s.rows.forEach(r => {
        console.log(`  ${r.year} | ${String(Math.round(r.waste_t)).padStart(9)} | ` +
            `${r.lfg_generated_nm3h.toFixed(0).padStart(9)} | ${r.collectable_nm3h.toFixed(0).padStart(8)} | ` +
            `${r.flared_nm3h.toFixed(0).padStart(6)} | ${r.ch4_destroyed_t.toFixed(0).padStart(9)} | ` +
            `${r.vmr0016_credits_tco2eq.toFixed(0).padStart(8)} | ${r.authorised_50pc_tco2eq.toFixed(0).padStart(7)}`);
    });
    console.log('  ' + '-'.repeat(74));
    console.log(`  TOTAL ${s.period}  engine ${Math.round(s.engine_credits).toLocaleString('en-US')}  |  ` +
                `VMR0016 ${Math.round(s.vmr0016_credits).toLocaleString('en-US')}  |  ` +
                `@50% ${Math.round(s.auth50).toLocaleString('en-US')} tCO2eq`);
    console.log(`  Average annual (VMR0016 basis, 100% authorisation): ${Math.round(s.avgAnnual).toLocaleString('en-US')} tCO2eq/yr`);
}

if (require.main === module) {
    const sites = [require('./la-hormiga.js'), require('./las-quilas.js'), require('./morrompulli.js')];
    const summaries = sites.map(s => run(s));

    console.log('\n\n' + '#'.repeat(78));
    console.log('PROGRAMME TOTAL — three sites, VMR0016 v1.0 / Article 6.2 / flare-only');
    console.log('EX-ANTE, INTERNAL GRADE. No meter, no header, no pump trial at any site.');
    console.log('#'.repeat(78));
    const years = summaries[0].rows.map(r => r.year);
    console.log('\n  Year | ' + summaries.map(s => s.siteKey.padStart(12)).join(' | ') + ' |  PROGRAMME |   @50%');
    console.log('  ' + '-'.repeat(76));
    years.forEach(y => {
        const vals = summaries.map(s => (s.rows.find(r => r.year === y)?.vmr0016_credits_tco2eq) || 0);
        const t = vals.reduce((a, b) => a + b, 0);
        console.log(`  ${y} | ` + vals.map(v => Math.round(v).toLocaleString('en-US').padStart(12)).join(' | ') +
                    ` | ${Math.round(t).toLocaleString('en-US').padStart(10)} | ${Math.round(t * 0.5).toLocaleString('en-US').padStart(7)}`);
    });
    console.log('  ' + '-'.repeat(76));
    const gt = summaries.reduce((s, x) => s + x.vmr0016_credits, 0);
    console.log('  TOT  | ' + summaries.map(s => Math.round(s.vmr0016_credits).toLocaleString('en-US').padStart(12)).join(' | ') +
                ` | ${Math.round(gt).toLocaleString('en-US').padStart(10)} | ${Math.round(gt * 0.5).toLocaleString('en-US').padStart(7)}`);
    console.log(`\n  Programme average annual: ${Math.round(gt / years.length).toLocaleString('en-US')} tCO2eq/yr @100% authorisation`);
    console.log(`  Two-site (excl. Morrompulli, eligibility open): ` +
        `${Math.round(summaries[0].vmr0016_credits + summaries[1].vmr0016_credits).toLocaleString('en-US')} tCO2eq, ` +
        `${Math.round((summaries[0].vmr0016_credits + summaries[1].vmr0016_credits) / years.length).toLocaleString('en-US')}/yr`);
}

module.exports = { run };
