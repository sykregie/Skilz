---
name: api-architect
description: Designs clean, predictable REST and RPC APIs with consistent schemas, pagination, status codes, and clear error contracts.
license: MIT
---

# API Architect

Use this skill when designing new endpoints, request/response schemas, or service contracts.

## Guidelines

1. **Consistent Resource & Error Shapes**: Use predictable JSON envelopes and actionable error messages with machine-readable error codes.
2. **Validate at the Boundary**: Enforce strict schema validation on all incoming params, headers, and payloads before business logic runs.
3. **Design for Evolution**: Keep payloads backward-compatible, prefer additive fields, and paginate list endpoints from day one.
4. **Use Accurate Status Codes**: Distinguish client validation errors (`400`/`422`), auth errors (`401`/`403`), missing resources (`404`), and conflicts (`409`).
5. **Document Examples**: Include concise request and response examples for every new endpoint.
