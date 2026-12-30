---
name: clean-commit
description: Crafts atomic Conventional Commits messages with clear intent, scoped subjects, and concise bodies explaining why a change was made.
license: MIT
---

# Clean Commit

Use this skill whenever preparing git commits or summarizing staged diffs.

## Rules

1. **Inspect the actual diff** before drafting a message (`git diff --staged`). Never guess what changed.
2. **Use Conventional Commits format**:
   - `<type>(<optional-scope>): <imperative summary>`
   - Allowed types: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `build`, `ci`, `chore`.
3. **Keep the subject line under 72 characters**, lowercase after the colon, and with no trailing period.
4. **Explain *why*, not just *what*** in the body when the motivation is non-obvious.
5. **Flag unrelated changes**: if the staged diff mixes unrelated concerns, suggest splitting it into separate atomic commits.

## Example

```text
fix(linker): fall back to directory copy on Windows EPERM

Windows environments without Developer Mode reject symlink creation.
Attempting a directory junction first and falling back to a clean copy
keeps installs working without requiring elevated privileges.
```
