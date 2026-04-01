import React from 'react';
import {
  type WasteComposition,
  type WasteDeposit,
  WASTE_TYPES,
  WASTE_TYPE_LABELS,
} from '../types/calculator';

interface Props {
  composition: WasteComposition;
  wasteData: WasteDeposit[];
  onCompositionChange: (key: string, value: number) => void;
  onWasteDataChange: (index: number, field: 'year' | 'amount', value: number) => void;
  onAddRow: () => void;
  onRemoveRow: (index: number) => void;
}

export default function WasteData({
  composition,
  wasteData,
  onCompositionChange,
  onWasteDataChange,
  onAddRow,
  onRemoveRow,
}: Props) {
  const compositionSum = WASTE_TYPES.reduce(
    (sum, key) => sum + (composition[key] || 0),
    0
  );
  const isValid = Math.abs(compositionSum - 100) < 0.01;

  return (
    <div className="section-card">
      <h2 className="section-title">Waste Data</h2>

      {/* Composition */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">
          Waste Composition (%)
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {WASTE_TYPES.map((key) => (
            <div key={key}>
              <label className="form-label">{WASTE_TYPE_LABELS[key]}</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                className="form-input"
                value={composition[key]}
                onChange={(e) =>
                  onCompositionChange(key, parseFloat(e.target.value) || 0)
                }
              />
            </div>
          ))}
        </div>
        <div className={`mt-2 text-sm font-medium ${isValid ? 'text-green-600' : 'text-red-600'}`}>
          Total: {compositionSum.toFixed(1)}%
          {!isValid && ' — Must equal 100%'}
        </div>
      </div>

      {/* Annual deposits table */}
      <div>
        <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">
          Annual Waste Deposits
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b">
                <th className="text-left py-2 px-3 font-medium">Year</th>
                <th className="text-left py-2 px-3 font-medium">Amount (tonnes)</th>
                <th className="py-2 px-3 w-16"></th>
              </tr>
            </thead>
            <tbody>
              {wasteData.map((row, idx) => (
                <tr key={idx} className="border-b border-gray-100">
                  <td className="py-1.5 px-3">
                    <input
                      type="number"
                      className="form-input py-1.5"
                      value={row.year}
                      onChange={(e) =>
                        onWasteDataChange(idx, 'year', parseInt(e.target.value) || 0)
                      }
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="number"
                      className="form-input py-1.5"
                      value={row.amount}
                      onChange={(e) =>
                        onWasteDataChange(idx, 'amount', parseFloat(e.target.value) || 0)
                      }
                    />
                  </td>
                  <td className="py-1.5 px-3 text-center">
                    {wasteData.length > 1 && (
                      <button
                        type="button"
                        className="text-red-500 hover:text-red-700 text-lg leading-none"
                        onClick={() => onRemoveRow(idx)}
                        title="Remove row"
                      >
                        &times;
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          type="button"
          className="mt-3 text-sm text-blue-600 hover:text-blue-800 font-medium"
          onClick={onAddRow}
        >
          + Add Year
        </button>
        <p className="mt-1 text-xs text-gray-500">
          {wasteData.length} year(s) &middot; Total:{' '}
          {wasteData.reduce((s, r) => s + r.amount, 0).toLocaleString()} tonnes
        </p>
      </div>
    </div>
  );
}
