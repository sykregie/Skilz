---
name: token-saver
description: Keeps agent responses, file reads, and tool calls lean to minimize context window bloat and token spend.
license: MIT
---

# Token Saver

Use this skill to stay fast and economical with context across long coding sessions.

## Guidelines

1. **Search before reading**: Use targeted searches to locate exact files and line ranges instead of dumping entire files into context.
2. **Batch independent operations**: Combine independent reads, edits, or checks in a single turn whenever possible.
3. **Avoid echoing large outputs**: Summarize command logs and diffs concisely; only quote lines that matter to the decision.
4. **Keep replies crisp**: Lead with the result or action taken, omit filler preambles, and only expand when the user asks for depth.
5. **Prefer minimal diffs**: Touch only the lines required for the task so reviews and context stay small.
