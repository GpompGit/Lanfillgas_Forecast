# API & Data Conventions

## Calculator Input Structure
The `calculateLandfillGas(inputData)` function expects this shape:

```javascript
{
  location: { name, country, latitude, longitude, meanAnnualTemperature, annualPrecipitation },
  managementClassification: 'managed_anaerobic' | 'managed_semi_aerobic' | 'unmanaged_deep' | 'unmanaged_shallow',
  ch4GWP: number,  // 25 (AR4), 28 (AR5), or 27.9 (AR6)
  wasteData: [{ year, amount, composition: { food_organic, paper_cardboard, wood, textiles, inert, ... } }],
  projectionYears: number,
  collectionSystem: {
    degreeCollectionPc, startCollectionYear, engineEfficiency,
    ch4Fraction, flareAvailability, flareCombustionEfficiency
  },
  creditingPeriod: { start, end },
  energySystem: {
    energyGeneration: boolean, engineAvailability, startYearElectricityProduction,
    gridMixGreyEmissions
  }
}
```

## Valid Waste Types (keys for composition object)
`food_organic`, `paper_cardboard`, `wood`, `textiles`, `garden_park`, `nappies`, `rubber_leather`, `inert`

## Management Classifications
| Key | Description | MCF |
|-----|-------------|-----|
| `managed_anaerobic` | Managed, anaerobic | 1.0 |
| `managed_semi_aerobic` | Managed, semi-aerobic | 0.5 |
| `unmanaged_deep` | Unmanaged, deep (>5m) | 0.8 |
| `unmanaged_shallow` | Unmanaged, shallow (<5m) | 0.4 |

## Calculator Output Shape
```javascript
{ metadata, summary, annual_results[], totals, k_values, doc_values }
```

## React-to-Calculator Bridge
- Build the `inputData` object from React form state
- Call `calculateLandfillGas()` directly (calculator is isomorphic Node/browser)
- Display `annual_results` in tables and charts
- Use `extractGraphDataGasWaste()` and `extractGraphDataPowerEnergy()` for chart data
