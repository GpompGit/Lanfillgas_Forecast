import React, { useState, useCallback } from 'react';
import SiteParameters from './components/SiteParameters';
import WasteData from './components/WasteData';
import SystemParameters from './components/SystemParameters';
import ResultsPanel from './components/ResultsPanel';
import {
  type CalculatorInput,
  type CalculatorResults,
  type WasteComposition,
  type WasteType,
  WASTE_TYPES,
  DEFAULT_COMPOSITION,
  createDefaultInput,
} from './types/calculator';

function setNestedField<T extends object>(obj: T, path: string, value: unknown): T {
  const clone = { ...obj } as Record<string, unknown>;
  const parts = path.split('.');
  if (parts.length === 1) {
    clone[parts[0]] = value;
  } else {
    clone[parts[0]] = setNestedField(
      (clone[parts[0]] as Record<string, unknown>) || {},
      parts.slice(1).join('.'),
      value
    );
  }
  return clone as T;
}

export default function App() {
  const [formData, setFormData] = useState<CalculatorInput>(createDefaultInput);
  const [composition, setComposition] = useState<WasteComposition>({ ...DEFAULT_COMPOSITION });
  const [results, setResults] = useState<CalculatorResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Generic field updater for flat and nested fields
  const handleFieldChange = useCallback((field: string, value: string | number) => {
    setFormData((prev) => setNestedField(prev, field, value) as unknown as CalculatorInput);
  }, []);

  // Composition change — update shared composition + propagate to all waste rows
  const handleCompositionChange = useCallback((key: string, value: number) => {
    setComposition((prev) => {
      const next = { ...prev, [key]: value };
      // Propagate to waste data rows
      setFormData((fd) => ({
        ...fd,
        wasteData: fd.wasteData.map((row) => ({ ...row, composition: { ...next } })),
      }));
      return next;
    });
  }, []);

  // Waste table row updates
  const handleWasteDataChange = useCallback(
    (index: number, field: 'year' | 'amount', value: number) => {
      setFormData((prev) => {
        const wasteData = [...prev.wasteData];
        wasteData[index] = { ...wasteData[index], [field]: value };
        return { ...prev, wasteData };
      });
    },
    []
  );

  const handleAddRow = useCallback(() => {
    setFormData((prev) => {
      const lastYear = prev.wasteData.length > 0
        ? prev.wasteData[prev.wasteData.length - 1].year + 1
        : new Date().getFullYear();
      const lastAmount = prev.wasteData.length > 0
        ? prev.wasteData[prev.wasteData.length - 1].amount
        : 100000;
      return {
        ...prev,
        wasteData: [
          ...prev.wasteData,
          { year: lastYear, amount: lastAmount, composition: { ...composition } },
        ],
      };
    });
  }, [composition]);

  const handleRemoveRow = useCallback((index: number) => {
    setFormData((prev) => ({
      ...prev,
      wasteData: prev.wasteData.filter((_, i) => i !== index),
    }));
  }, []);

  // Collection system
  const handleCollectionChange = useCallback((field: string, value: number) => {
    setFormData((prev) => ({
      ...prev,
      collectionSystem: { ...prev.collectionSystem, [field]: value },
    }));
  }, []);

  // Energy system
  const handleEnergyChange = useCallback((field: string, value: number | boolean) => {
    setFormData((prev) => ({
      ...prev,
      energySystem: { ...prev.energySystem, [field]: value },
    }));
  }, []);

  // Crediting period
  const handleCreditingChange = useCallback((field: 'start' | 'end', value: number) => {
    setFormData((prev) => ({
      ...prev,
      creditingPeriod: { ...prev.creditingPeriod, [field]: value },
    }));
  }, []);

  // Validate before submit
  const validate = (): string | null => {
    const compSum = WASTE_TYPES.reduce((s, k) => s + (composition[k as WasteType] || 0), 0);
    if (Math.abs(compSum - 100) > 0.1) {
      return `Waste composition must sum to 100% (currently ${compSum.toFixed(1)}%)`;
    }
    if (formData.wasteData.length === 0) {
      return 'At least one year of waste data is required';
    }
    return null;
  };

  // Calculate
  const handleCalculate = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (!resp.ok) {
        const data = await resp.json();
        throw new Error(data.error || `Server error ${resp.status}`);
      }
      const data: CalculatorResults = await resp.json();
      setResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Calculation failed');
    } finally {
      setLoading(false);
    }
  };

  // Download PDF
  const handleDownloadPdf = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setPdfLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/generate-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({ error: `Server error ${resp.status}` }));
        throw new Error(data.error || `Server error ${resp.status}`);
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `landfill-gas-report-${formData.location.name.replace(/\s+/g, '-')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF generation failed');
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">
              Landfill Gas Forecast Calculator
            </h1>
            <p className="text-sm text-gray-500">
              IPCC 2006 FOD Model v2.3 &mdash; TrustVal GmbH
            </p>
          </div>
        </div>
      </header>

      {/* Main layout: form + results */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form (2/3 width on desktop) */}
          <div className="lg:col-span-2 space-y-0">
            <SiteParameters
              location={formData.location}
              managementClassification={formData.managementClassification}
              ch4GWP={formData.ch4GWP}
              projectionYears={formData.projectionYears}
              onChange={handleFieldChange}
            />

            <WasteData
              composition={composition}
              wasteData={formData.wasteData}
              onCompositionChange={handleCompositionChange}
              onWasteDataChange={handleWasteDataChange}
              onAddRow={handleAddRow}
              onRemoveRow={handleRemoveRow}
            />

            <SystemParameters
              collectionSystem={formData.collectionSystem}
              energySystem={formData.energySystem}
              creditingPeriod={formData.creditingPeriod}
              onCollectionChange={handleCollectionChange}
              onEnergyChange={handleEnergyChange}
              onCreditingChange={handleCreditingChange}
            />
          </div>

          {/* Results panel (1/3 width, sticky) */}
          <div className="lg:col-span-1">
            <ResultsPanel
              results={results}
              loading={loading}
              pdfLoading={pdfLoading}
              error={error}
              onCalculate={handleCalculate}
              onDownloadPdf={handleDownloadPdf}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
