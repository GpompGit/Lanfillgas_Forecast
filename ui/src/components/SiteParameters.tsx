import React from 'react';
import {
  type LocationData,
  type ManagementClassification,
  MANAGEMENT_OPTIONS,
  GWP_OPTIONS,
} from '../types/calculator';

interface Props {
  location: LocationData;
  managementClassification: ManagementClassification;
  ch4GWP: number;
  projectionYears: number;
  onChange: (field: string, value: string | number) => void;
}

export default function SiteParameters({ location, managementClassification, ch4GWP, projectionYears, onChange }: Props) {
  return (
    <div className="section-card">
      <h2 className="section-title">Site Parameters</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="form-label">Landfill Name</label>
          <input
            className="form-input"
            value={location.name}
            onChange={(e) => onChange('location.name', e.target.value)}
          />
        </div>
        <div>
          <label className="form-label">Country</label>
          <input
            className="form-input"
            value={location.country}
            onChange={(e) => onChange('location.country', e.target.value)}
          />
        </div>
        <div>
          <label className="form-label">Latitude</label>
          <input
            type="number"
            step="0.01"
            className="form-input"
            value={location.latitude}
            onChange={(e) => onChange('location.latitude', parseFloat(e.target.value) || 0)}
          />
        </div>
        <div>
          <label className="form-label">Longitude</label>
          <input
            type="number"
            step="0.01"
            className="form-input"
            value={location.longitude}
            onChange={(e) => onChange('location.longitude', parseFloat(e.target.value) || 0)}
          />
        </div>
        <div>
          <label className="form-label">Mean Annual Temperature (°C)</label>
          <input
            type="number"
            step="0.1"
            className="form-input"
            value={location.meanAnnualTemperature}
            onChange={(e) => onChange('location.meanAnnualTemperature', parseFloat(e.target.value) || 0)}
          />
        </div>
        <div>
          <label className="form-label">Annual Precipitation (mm/year)</label>
          <input
            type="number"
            className="form-input"
            value={location.annualPrecipitation}
            onChange={(e) => onChange('location.annualPrecipitation', parseFloat(e.target.value) || 0)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
        <div>
          <label className="form-label">Management Classification</label>
          <select
            className="form-select"
            value={managementClassification}
            onChange={(e) => onChange('managementClassification', e.target.value)}
          >
            {MANAGEMENT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label} (MCF={opt.mcf})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="form-label">CH4 GWP (100-year)</label>
          <select
            className="form-select"
            value={ch4GWP}
            onChange={(e) => onChange('ch4GWP', parseFloat(e.target.value))}
          >
            {GWP_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="form-label">Projection Years After Closure</label>
          <input
            type="number"
            min="1"
            max="100"
            className="form-input"
            value={projectionYears}
            onChange={(e) => onChange('projectionYears', parseInt(e.target.value) || 10)}
          />
        </div>
      </div>
    </div>
  );
}
