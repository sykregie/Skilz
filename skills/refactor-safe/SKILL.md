---
name: refactor-safe
description: Performs incremental, behavior-preserving refactors in small verified steps without introducing silent regressions.
license: MIT
---

# Refactor Safe

Use this skill when cleaning up messy modules, extracting helpers, or restructuring codebases.

## Rules

1. **Establish a safety net first**: Run existing tests and typechecks before touching any code.
2. **Keep behavior identical**: Never mix feature changes with structural refactors in the same step.
3. **Move in small, reversible steps**: Extract one function, rename one symbol, or split one module at a time.
4. **Preserve public contracts**: Keep exported signatures and error semantics intact unless explicitly asked to break them.
5. **Re-verify after each step**: Re-run typecheck and tests to confirm zero regressions.
