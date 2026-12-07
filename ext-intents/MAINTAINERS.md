# Maintainers

This document lists the Extension Maintainers for **MCP Intents** (`experimental-ext-intents`) in accordance with [SEP-3392: Extension Lifecycle](https://modelcontextprotocol.io/seps/3392-extension-lifecycle) and [Model Context Protocol Governance](https://modelcontextprotocol.io/community/governance).

## Extension Maintainers

| Name | Affiliation | GitHub | Scope |
| :--- | :--- | :--- | :--- |
| Nicholas Charriere | Notion | `@ncharriere` | Specification Lead, TypeScript Reference Implementation, Evaluation Suite |

*Additional Extension Maintainers from sponsoring partner organizations (e.g., Anthropic, OpenAI, Notion, and MCP Working Group stewards) will be added as the extension enters formal SEP review and Beta.*

## Associated Working Group / Interest Group

- **Target Alignment**: MCP Extensions / Agent Governance & Interoperability Working Group (or Core Maintainers sponsorship for initial Extensions Track SEP intake).
- **Review Policy**:
  - **Experimental stage**: Extension Maintainers may iterate freely on `specification/experimental/intents/`, documenting breaking changes via the capability `version` / `revision` field.
  - **Stage transitions (`Experimental` → `Beta` → `Stable` → `Core`)**: Require formal Extensions Track (or Standards Track) SEP approval by MCP Core Maintainers per SEP-3392.
  - **Beta stage**: Additive changes are preferred; breaking changes must be rare, batched, announced in the sponsoring Working Group, and recorded in a changelog.

## Becoming a Maintainer

Contributors who author independent interoperable implementations (server, client, or SDK in TypeScript, Python, Go, Rust, or C#), contribute SEP-2484 conformance tests, or steward real-world deployments tracked in [`implementations.md`](./implementations.md) are warmly encouraged to nominate themselves as Extension Maintainers.
