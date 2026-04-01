Fix the GitHub issue specified as argument: $ARGUMENTS

Steps:
1. Read the issue details from GitHub
2. Understand the problem and identify affected files
3. Read relevant source files to understand the current implementation
4. Implement the fix following project conventions (see .claude/rules/)
5. Run `npm run test-enhanced` in "Landfill Gas generation Forecast/" to validate
6. If the fix involves React UI, also run the React dev server and test suite
7. Commit with message format: `fix: <description> (closes #<issue-number>)`
8. Push to the current feature branch
