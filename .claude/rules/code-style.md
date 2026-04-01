# Code Style Rules

## JavaScript Conventions
- Use camelCase for variables and functions
- Use UPPERCASE_UNDERSCORES for constants
- Append unit suffixes to variable names: `_pc`, `_tonnes`, `_kW`, `_kWh`, `_MWh`, `_Nm3h`, `_tCO2eq`, `_mbar`
- Use CommonJS (`require`/`module.exports`) for the calculator engine
- Use ES modules (`import`/`export`) for React UI code

## React / UI Conventions
- Use functional components with hooks (no class components)
- Use TypeScript for all new React code (`.tsx` / `.ts` extensions)
- Component naming: PascalCase (e.g., `WasteCompositionInput`, `SiteParametersForm`)
- Props interfaces: prefix with component name (e.g., `WasteCompositionInputProps`)
- State management: React Context for shared calculator state, local state for form inputs
- Styling: CSS Modules or Tailwind CSS utility classes
- File structure: one component per file, co-locate styles and tests

## General
- No semicolons omission in JS/TS — always use semicolons
- Use single quotes for strings in JS, double quotes in JSX attributes
- Prefer `const` over `let`, never use `var`
- Keep functions under 50 lines; extract helpers for complex logic
- All scientific calculations must reference IPCC 2006 Guidelines in comments
- Avoid `any` type in TypeScript — define proper interfaces for all calculator data structures
