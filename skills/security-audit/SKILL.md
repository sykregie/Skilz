---
name: security-audit
description: Audits application code and configs for common security flaws including injection, path traversal, auth bypass, and secret exposure.
license: MIT
---

# Security Audit

Use this skill when reviewing sensitive code paths, authentication, file I/O, shell commands, or external inputs.

## Checklist

1. **Input & Path Safety**: Verify user-controlled strings cannot cause SQL/command injection or `../` path traversal.
2. **Auth & Access Control**: Confirm every protected route or action checks both authentication and authorization server-side.
3. **Secrets Hygiene**: Ensure API keys, tokens, and credentials are never hardcoded, logged, or committed.
4. **Safe Shell & Subprocess Execution**: Prefer argument arrays (`execFile`) over shell string interpolation (`exec`).
5. **Actionable Findings**: Report each issue with severity, exact file/line, exploit scenario, and a concrete fix.
