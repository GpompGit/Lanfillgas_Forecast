# CLAUDE.md - Landfill Gas Forecast

## Project Overview

IPCC-compliant landfill gas (LFG) forecasting calculator using the First-Order Decay (FOD) model from the 2006 IPCC Guidelines (Volume 5, Chapter 3). Built by TrustVal GmbH. Predicts methane generation, energy potential, flare sizing, and carbon credit revenue from solid waste deposits.

**Current version:** v2.3

## Repository Structure

```
.claude/                             # Claude Code project configuration
  settings.json                      # Permissions + tool config (committed)
  settings.local.json                # Personal overrides (gitignored)
  commands/                          # Custom slash commands
    review.md                        # /review — code review with IPCC compliance check
    fix-issue.md                     # /fix-issue <number> — resolve a GitHub issue
    deploy.md                        # /deploy — run deployment checklist
  rules/                             # Modular instruction files (auto-loaded)
    code-style.md                    # Formatting, naming, JS/React conventions
    testing.md                       # How to write and run tests
    api-conventions.md               # Calculator input/output shapes, valid values
  agents/                            # Subagent personas (isolated context)
    code-reviewer.md                 # Focused on IPCC accuracy + code quality
    react-ui-builder.md              # Builds React form components for calculator
CLAUDE.md                            # This file — team instructions (committed)
Landfill Gas generation Forecast/    # Main project directory (note: space in name)
  fod-calculator-enhanced-v2.3.js    # Core calculation engine (541 lines)
  pdf-report-generator-v2.3.js       # PDF report generator (1252 lines)
  test-enhanced-v2.3.js              # Test suite & example (Gori landfill)
  mardelplata.js                     # Case study (Mar del Plata, Argentina)
  fod-calculator.js                  # Original v1 calculator (archived)
  package.json                       # Dependencies & scripts
  docs/                              # 10 markdown documentation files
  old versions/                      # Archived v2.2 and earlier
  node_modules/                      # NPM packages
```

**Important:** The main directory has spaces in its name. Always quote paths:
```bash
cd "Landfill Gas generation Forecast"
```

## Tech Stack

- **Language:** JavaScript (Node.js >= 14.0.0)
- **Module system:** CommonJS (`require`/`module.exports`)
- **Dependencies:** `pdfkit` (PDF generation), `chartjs-node-canvas` (chart rendering)
- **No database, API, or framework** - standalone calculation engine

## Common Commands

```bash
# Install dependencies
cd "Landfill Gas generation Forecast" && npm install

# Run the main test (generates console output + PDF report)
npm run test-enhanced

# Alternative direct execution
node test-enhanced-v2.3.js
```

There are no lint, format, CI/CD, or pre-commit hook configurations.

## Key Files

| File | Purpose |
|------|---------|
| `fod-calculator-enhanced-v2.3.js` | Core IPCC FOD model, all calculations |
| `pdf-report-generator-v2.3.js` | Professional PDF report with charts/tables |
| `test-enhanced-v2.3.js` | Test suite with Gori landfill real-world data |
| `docs/README.md` | Full technical reference |
| `docs/QUICK_START.md` | Getting started guide |
| `docs/IPCC_COEFFICIENTS_REFERENCE.md` | IPCC lookup tables for DOC, k, MCF values |

## Coding Conventions

### Naming
- **Variables/functions:** camelCase (`calculateLandfillGas`, `determineClimateZone`)
- **Constants:** UPPERCASE_UNDERSCORES (`IPCC_CONSTANTS`, `DOC_VALUES`)
- **Units as suffix:** `_pc` (percentage), `_tonnes`, `_kW`, `_kWh`, `_MWh`, `_Nm3h`, `_tCO2eq`

### File Structure Pattern
Each JS file follows this order:
1. JSDoc header with version and feature list
2. Constants object (IPCC values, DOC, k values, MCF)
3. Helper/utility functions
4. Main calculation functions
5. Data extraction functions
6. `module.exports` block

### Code Style
- Extensive inline comments with formula explanations and IPCC references
- No linter or formatter configured - follow existing patterns
- Minimal error handling (assumes validated inputs)
- All scientific calculations reference IPCC 2006 Guidelines explicitly

## Architecture

### Core Formula
```
CH4(T,x) = k * DDOCm(x) * e^(-k*(T-x)) * (16/12) * (1-OX)
```
Where T = year, x = deposit year, k = decay rate, DDOCm = decomposable DOC mass, OX = oxidation factor.

### Data Flow
1. **Input:** Site parameters, waste data (annual tonnage + composition), system config
2. **Calculator:** `calculateLandfillGas(inputData)` returns `{ metadata, summary, annual_results, totals, k_values, doc_values }`
3. **PDF Generator:** Async function consuming calculator output, producing professional PDF

### Key Calculator Input Structure
```javascript
{
  site_name, coordinates, climate (temperature_celsius, annual_precipitation_mm),
  landfill_management_type,  // "managed_anaerobic" | "managed_semi_aerobic" | "unmanaged_shallow" | etc.
  waste_data: [{ year, total_waste_tonnes, composition: { food, paper, wood, textiles, ... } }],
  collection_system: { efficiency_pc, start_year, ch4_fraction, ... },
  energy_system: { enabled, engine_availability_pc, engine_efficiency_pc, start_year, grid_emission_factor, ... },
  flare_system: { availability_pc, efficiency_pc },
  projection_years_after_closure
}
```

## Versioning Convention

- Major features increment minor version (v2.3 -> v2.4)
- Files are versioned in filename (`-v2.3.js`)
- Previous versions archived to `old versions/` directory
- When creating a new version: copy current files with new version suffix, archive old ones

## Testing

Run `npm run test-enhanced` to execute the full test suite. It validates the calculator against real-world Gori Municipality Landfill data (Georgia, dry temperate climate, 14 years of waste deposits 2013-2026) and generates a PDF report.

There is no automated CI. Tests are run manually before committing.

## Domain Knowledge

- **FOD Model:** Exponential first-order decay of organic waste producing methane over time
- **Climate zones:** dry/wet temperate/tropical - determines decay rate (k values)
- **Waste types:** food, garden, paper, wood, textiles, nappies - each has different DOC and k values
- **MCF:** Methane Correction Factor - depends on landfill management type (0.4 to 1.0)
- **Collection efficiency:** Typically 50-75% of generated gas is actually captured
- **Carbon credits:** Based on methane destroyed (flared or used for energy) vs baseline emissions
- **INDA adjustment:** Downward adjustment factor for carbon credit projects (PACM methodology)

## Slash Commands

- `/review` — Code review against IPCC compliance, unit consistency, and project conventions
- `/fix-issue <number>` — Read a GitHub issue, implement fix, test, commit, and push
- `/deploy` — Run full deployment checklist (tests, build, git state)

## Agents

- **code-reviewer** — Isolated reviewer focused on scientific accuracy and code quality
- **react-ui-builder** — Builds React/TypeScript form components mapped to calculator inputs

## Next Task: React UI

The next milestone is building a React UI that captures all input variables from `mardelplata.js`. Key input groups:
- Site/location parameters (name, country, coordinates, climate)
- Landfill management classification (dropdown)
- Waste data table (dynamic rows: year, amount, composition %)
- Collection system parameters
- Energy system parameters (with toggle)
- Crediting period range
- Projection years

Use the `react-ui-builder` agent for component generation. The calculator (`fod-calculator-enhanced-v2.3.js`) works in both Node and browser — import it directly.

## Important Notes

- All calculations must remain compliant with 2006 IPCC Guidelines Volume 5 Chapter 3
- The `trustval-logo.png` is a branding asset used in PDF reports
- CSV output file (`landfill-gas-annual-results-v2.3.csv`) is generated by tests
- PDF files are gitignored (regenerated from code)
- No `.env` files needed - all configuration is code-based
- `.claude/settings.local.json` is gitignored (personal preferences)
