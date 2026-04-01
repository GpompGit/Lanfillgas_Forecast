import React from 'react';
import type { CalculatorResults } from '../types/calculator';

interface Props {
  results: CalculatorResults | null;
  loading: boolean;
  pdfLoading: boolean;
  error: string | null;
  onCalculate: () => void;
  onDownloadPdf: () => void;
}

function fmt(n: number, decimals = 0): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export default function ResultsPanel({ results, loading, pdfLoading, error, onCalculate, onDownloadPdf }: Props) {
  return (
    <div className="section-card sticky top-5">
      <h2 className="section-title">Results</h2>

      <div className="flex flex-col gap-3 mb-5">
        <button className="btn-primary w-full" onClick={onCalculate} disabled={loading}>
          {loading ? 'Calculating...' : 'Calculate'}
        </button>
        <button
          className="btn-success w-full"
          onClick={onDownloadPdf}
          disabled={pdfLoading || !results}
        >
          {pdfLoading ? 'Generating PDF...' : 'Download PDF Report'}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-md p-3 mb-4 text-sm">
          {error}
        </div>
      )}

      {results && (
        <div className="space-y-4 text-sm">
          {/* Metadata */}
          <div>
            <h3 className="font-semibold text-gray-700 mb-2">Climate & Classification</h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
              <dt className="text-gray-500">Climate Zone</dt>
              <dd className="font-medium">{results.metadata.climateZone}</dd>
              <dt className="text-gray-500">Management</dt>
              <dd className="font-medium">{results.metadata.MCFName}</dd>
              <dt className="text-gray-500">MCF</dt>
              <dd className="font-medium">{results.metadata.MCF}</dd>
              <dt className="text-gray-500">CH4 GWP</dt>
              <dd className="font-medium">{results.metadata.ch4GWP}</dd>
            </dl>
          </div>

          <hr className="border-gray-100" />

          {/* Totals */}
          <div>
            <h3 className="font-semibold text-gray-700 mb-2">Gas Generation</h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
              <dt className="text-gray-500">Total CH4</dt>
              <dd className="font-medium">{fmt(results.totals.total_ch4_tonnes)} t</dd>
              <dt className="text-gray-500">Collectable CH4</dt>
              <dd className="font-medium">{fmt(results.totals.total_collectable_ch4_tonnes)} t</dd>
              <dt className="text-gray-500">Total Electricity</dt>
              <dd className="font-medium">{fmt(results.totals.total_electricity_MWh)} MWh</dd>
            </dl>
          </div>

          <hr className="border-gray-100" />

          {/* Carbon Credits */}
          <div>
            <h3 className="font-semibold text-gray-700 mb-2">Carbon Credits</h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
              <dt className="text-gray-500">Gross Credits</dt>
              <dd className="font-medium">{fmt(results.carbonCredits.totalGrossCredits)} tCO2eq</dd>
              <dt className="text-gray-500">Blower Deduction</dt>
              <dd className="font-medium text-red-600">-{fmt(results.totals.total_blower_emissions_tCO2eq)} tCO2eq</dd>
              <dt className="text-gray-500">Net Credits</dt>
              <dd className="font-semibold text-green-700">{fmt(results.carbonCredits.totalNetCredits)} tCO2eq</dd>
              <dt className="text-gray-500">Avg Annual</dt>
              <dd className="font-medium">{fmt(results.carbonCredits.avgAnnualCredits)} tCO2eq/yr</dd>
            </dl>
          </div>

          <hr className="border-gray-100" />

          {/* Flare Config */}
          <div>
            <h3 className="font-semibold text-gray-700 mb-2">Flare Configuration</h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
              <dt className="text-gray-500">Total Capacity</dt>
              <dd className="font-medium">{fmt(results.flareConfig.totalCapacity)} Nm3/h</dd>
              <dt className="text-gray-500">Flare Units</dt>
              <dd className="font-medium">{results.flareConfig.flares.length}</dd>
              <dt className="text-gray-500">Avg Coverage</dt>
              <dd className="font-medium">{(results.flareConfig.averageCoverage * 100).toFixed(1)}%</dd>
            </dl>
          </div>

          <hr className="border-gray-100" />

          {/* Annual results table */}
          <div>
            <h3 className="font-semibold text-gray-700 mb-2">
              Annual Summary ({results.annual_results.length} years)
            </h3>
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-gray-50">
                  <tr className="border-b">
                    <th className="text-left py-1 px-2">Year</th>
                    <th className="text-right py-1 px-2">LFG (Nm3/h)</th>
                    <th className="text-right py-1 px-2">Power (kW)</th>
                    <th className="text-right py-1 px-2">Energy (MWh)</th>
                  </tr>
                </thead>
                <tbody>
                  {results.annual_results.map((r) => (
                    <tr key={r.year} className="border-b border-gray-50">
                      <td className="py-1 px-2">{r.year}</td>
                      <td className="text-right py-1 px-2">{fmt(r.lfg_generated_nm3h)}</td>
                      <td className="text-right py-1 px-2">{fmt(r.power_potential_kW)}</td>
                      <td className="text-right py-1 px-2">{fmt(r.electricity_potential_kWh / 1000)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {!results && !error && (
        <p className="text-gray-400 text-sm text-center py-8">
          Fill in the parameters and click Calculate to see results.
        </p>
      )}
    </div>
  );
}
