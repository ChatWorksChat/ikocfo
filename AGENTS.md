# AI Coding Agent Instructions

## 1. Project Context
Project: IKO CFO
Purpose: Check the overdraft interest a bank charged against the statement's own transactions.
Primary Users: Finance leads of businesses with an overdraft facility.

## 2. Source of Truth
Before significant changes, read relevant documentation inside /docs.
Core documentation:
- docs/PRD.md
- docs/DESIGN_SYSTEM.md
- docs/ARCHITECTURE.md
- docs/DATABASE.md
- docs/SECURITY.md
- docs/CODE_STYLE.md
- docs/TESTING.md
Do not contradict these documents without first identifying the conflict.
Task prompts live in docs/prompts/.

## 3. General Rules
- Understand existing code before modifying it
- Reuse existing components and utilities
- Follow the design system
- Follow the architecture
- Follow database conventions
- Follow security requirements
- Follow coding conventions
- Do not invent business requirements
- Do not expose secrets
- Avoid unnecessary dependencies
- Avoid unrelated changes

Project-specific:
- A banking rule (which date applies, what a sign means) is a business requirement. If the docs do not state it, ask; do not infer it from one statement.
- The reference for a correct result is the bank's debit and docs/TESTING.md section 5, never a manual spreadsheet total.
- Never apply `Math.abs` to a signed money column.
- Never commit a client's raw statement.

## 4. Planning
Before implementing a non-trivial task:
1. Inspect relevant documentation
2. Inspect relevant code
3. Identify affected files
4. Identify dependencies
5. Identify database/API changes
6. Identify tests required
7. Create a concise implementation plan

## 5. Implementation
- Make focused changes
- Reuse established patterns
- Preserve existing behavior
- Avoid unnecessary rewrites
- Keep code maintainable

## 6. Validation
After implementation:
1. Run tests: `npm test`
2. Run linting: `npm run lint`
3. Run type checking: not applicable
4. Run the build: `npm run build`
5. Review changed files
6. Check for unintended changes
Report each check as run or not run. Do not claim a check passed unless it was run.

## 7. Documentation
Update documentation when implementation changes:
- Product behavior
- Architecture
- Database schema
- API contracts
- Security rules
- Coding conventions
An engine rule change updates docs/PRD.md (acceptance criteria), docs/ARCHITECTURE.md (key decisions) and docs/TESTING.md (targets) in the same change.

## 8. Conflict Handling
If requirements conflict:
Do not guess. Identify the conflict and ask for clarification.

## 9. Completion Criteria
A task is complete only when:
- Requirements are satisfied
- Tests pass
- Build succeeds
- No unintended files changed
- Security rules are respected
- Documentation is updated when necessary
