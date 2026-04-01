Review the changed files in the current branch for:

1. **IPCC Compliance** — Verify any calculation changes still follow 2006 IPCC Guidelines Vol 5 Ch 3
2. **Input validation** — Check that waste composition sums to 100%, numeric ranges are enforced
3. **Calculator interface** — Ensure the `inputData` structure matches what `calculateLandfillGas()` expects
4. **Unit consistency** — Verify unit suffixes match actual units (_pc for %, _tonnes, _kW, etc.)
5. **React best practices** — Functional components, proper TypeScript types, no `any`
6. **Test coverage** — Flag untested code paths

Run `git diff main...HEAD` to see all changes, then analyze each file.
Output findings as a checklist with severity (critical / warning / suggestion).
