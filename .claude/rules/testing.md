# Testing Rules

## Calculator Engine
- Run `npm run test-enhanced` from the "Landfill Gas generation Forecast" directory after any calculator changes
- Validate results against known Gori and Mar del Plata landfill outputs
- Check that PDF report generates without errors
- Verify CSV export contains expected columns and row counts

## React UI
- Use Vitest (or Jest) for unit tests, React Testing Library for component tests
- Test file naming: `ComponentName.test.tsx` co-located with the component
- Test all form validation: required fields, numeric ranges, composition summing to 100%
- Test calculator integration: ensure UI inputs produce correct `inputData` structure
- Snapshot tests for chart/report components

## Validation Rules for Input Data
- Waste composition percentages must sum to 100%
- Temperature: -50 to 60 °C range
- Precipitation: 0 to 10000 mm/year
- Collection efficiency: 0-100%
- Engine/flare efficiencies: 0-1 (decimal) or 0-100 (percentage, normalize before calculation)
- Start collection year must be within or after waste deposit years
- At least one year of waste data required
