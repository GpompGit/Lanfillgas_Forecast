import React from 'react';
import type { CollectionSystem, EnergySystem, CreditingPeriod } from '../types/calculator';

interface Props {
  collectionSystem: CollectionSystem;
  energySystem: EnergySystem;
  creditingPeriod: CreditingPeriod;
  onCollectionChange: (field: string, value: number) => void;
  onEnergyChange: (field: string, value: number | boolean) => void;
  onCreditingChange: (field: 'start' | 'end', value: number) => void;
}

export default function SystemParameters({
  collectionSystem,
  energySystem,
  creditingPeriod,
  onCollectionChange,
  onEnergyChange,
  onCreditingChange,
}: Props) {
  return (
    <>
      {/* Collection System */}
      <div className="section-card">
        <h2 className="section-title">Collection & Flare System</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="form-label">Collection Efficiency (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              className="form-input"
              value={collectionSystem.degreeCollectionPc}
              onChange={(e) => onCollectionChange('degreeCollectionPc', parseFloat(e.target.value) || 0)}
            />
          </div>
          <div>
            <label className="form-label">Start Collection Year</label>
            <input
              type="number"
              className="form-input"
              value={collectionSystem.startCollectionYear}
              onChange={(e) => onCollectionChange('startCollectionYear', parseInt(e.target.value) || 2025)}
            />
          </div>
          <div>
            <label className="form-label">CH4 Fraction in LFG</label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.01"
              className="form-input"
              value={collectionSystem.ch4Fraction}
              onChange={(e) => onCollectionChange('ch4Fraction', parseFloat(e.target.value) || 0.5)}
            />
          </div>
          <div>
            <label className="form-label">Engine Efficiency</label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.01"
              className="form-input"
              value={collectionSystem.engineEfficiency}
              onChange={(e) => onCollectionChange('engineEfficiency', parseFloat(e.target.value) || 0.35)}
            />
          </div>
          <div>
            <label className="form-label">Flare Availability</label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.01"
              className="form-input"
              value={collectionSystem.flareAvailability}
              onChange={(e) => onCollectionChange('flareAvailability', parseFloat(e.target.value) || 0.95)}
            />
          </div>
          <div>
            <label className="form-label">Flare Combustion Efficiency</label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.01"
              className="form-input"
              value={collectionSystem.flareCombustionEfficiency}
              onChange={(e) => onCollectionChange('flareCombustionEfficiency', parseFloat(e.target.value) || 0.99)}
            />
          </div>
        </div>
      </div>

      {/* Energy System */}
      <div className="section-card">
        <h2 className="section-title">Energy System</h2>
        <div className="mb-4">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              checked={energySystem.energyGeneration}
              onChange={(e) => onEnergyChange('energyGeneration', e.target.checked)}
            />
            <span className="text-sm font-medium text-gray-700">Enable Energy Generation</span>
          </label>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="form-label">Engine Availability</label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.01"
              className="form-input"
              value={energySystem.engineAvailability}
              onChange={(e) => onEnergyChange('engineAvailability', parseFloat(e.target.value) || 0.75)}
            />
          </div>
          <div>
            <label className="form-label">Start Year Electricity Production</label>
            <input
              type="number"
              className="form-input"
              value={energySystem.startYearElectricityProduction}
              onChange={(e) => onEnergyChange('startYearElectricityProduction', parseInt(e.target.value) || 2030)}
            />
          </div>
          <div>
            <label className="form-label">Grid Emissions (g CO2eq/kWh)</label>
            <input
              type="number"
              min="0"
              className="form-input"
              value={energySystem.gridMixGreyEmissions}
              onChange={(e) => onEnergyChange('gridMixGreyEmissions', parseFloat(e.target.value) || 0)}
            />
          </div>
        </div>
        <p className="mt-2 text-xs text-gray-500">
          Blower delta pressure: {energySystem.energyGeneration ? '300' : '120'} mbar (auto-calculated)
        </p>
      </div>

      {/* Crediting Period */}
      <div className="section-card">
        <h2 className="section-title">Crediting Period</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="form-label">Start Year</label>
            <input
              type="number"
              className="form-input"
              value={creditingPeriod.start}
              onChange={(e) => onCreditingChange('start', parseInt(e.target.value) || 2025)}
            />
          </div>
          <div>
            <label className="form-label">End Year</label>
            <input
              type="number"
              className="form-input"
              value={creditingPeriod.end}
              onChange={(e) => onCreditingChange('end', parseInt(e.target.value) || 2045)}
            />
          </div>
        </div>
      </div>
    </>
  );
}
