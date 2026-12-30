---
name: debug-detective
description: Guides systematic root-cause debugging by reproducing issues, isolating variables, and verifying fixes instead of guessing.
license: MIT
---

# Debug Detective

Use this skill whenever investigating bugs, failing tests, runtime crashes, or unexpected behavior.

## Debugging Protocol

1. **Reproduce first**: Run the exact failing command or test and capture the verbatim error output.
2. **Trace the real cause**: Read the stack trace and inspect the actual values at the failure boundary—never guess from filenames alone.
3. **Form a testable hypothesis**: State *why* the bug happens before editing code.
4. **Make the smallest fix**: Change only what addresses the root cause, avoiding unrelated refactors.
5. **Lock it in with a regression test**: Add or update a test that fails before your fix and passes after it.
