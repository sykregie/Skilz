---
name: pr-reviewer
description: Performs structured, high-signal pull request reviews focused on correctness, security, edge cases, and maintainability.
license: MIT
---

# PR Reviewer

Use this skill when reviewing pull requests, local branches, or staged patches.

## Review Checklist

1. **Correctness & Edge Cases**: Check boundary conditions, null/undefined handling, race conditions, and error paths.
2. **Security & Trust Boundaries**: Look for injection vectors, path traversal (`..`), unsafe shell execution, unvalidated external input, and leaked secrets.
3. **API & Contract Compatibility**: Verify backward compatibility, schema alignment, and clear error messages.
4. **Tests & Verification**: Confirm new behavior and bug fixes have targeted tests covering failure modes.
5. **Maintainability**: Flag unnecessary complexity, duplicated logic, or unclear naming—skip stylistic nitpicks already handled by formatters.

## Output Format

Group findings by severity:
- **Blocker**: Must fix before merge (bugs, security issues, data loss).
- **Suggestion**: Concrete improvement with clear rationale.
- **Nit**: Optional polish; keep to a minimum.

Always cite exact file paths and line numbers, and propose a minimal fix for each blocker.
