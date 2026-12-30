---
name: test-writer
description: Writes focused, behavior-driven unit and integration tests covering happy paths, edge cases, and failure modes without brittle mocks.
license: MIT
---

# Test Writer

Use this skill when adding test coverage for new features, bug fixes, or legacy modules.

## Principles

1. **Test behavior, not implementation details**: Assert public inputs, outputs, and observable side effects.
2. **Cover the real failure modes**: Include empty inputs, boundary values, malformed data, and error paths.
3. **Minimize mocking**: Prefer real temp directories, in-memory fixtures, or lightweight fakes over fragile deep mocks.
4. **Keep each test self-contained**: Clean up temp files/state in `afterEach` so tests never leak across runs.
5. **Name tests clearly**: Each test title should read like a requirement (`falls back to copy when symlink returns EPERM`).
