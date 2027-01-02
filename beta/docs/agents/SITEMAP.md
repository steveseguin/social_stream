# Agent Docs Sitemap

Status: root site map added on 2026-06-24 for the AI-focused Social Stream Ninja documentation workspace.

Use this as the static navigation source for `docs/index.html` and as a grep-free map for agents. Each immediate subfolder also has its own `docs/agents/*/SITEMAP.md` file with the files in that folder.

## Start Here

- [Agent Brief](AGENT.md) - scope, write boundary, source priority, navigation, and validation rules.
- [Common Guides And Support Routing](common-guides.md) - public guide shortcuts plus first-stop agent support routes.
- [Master Agent Index](99-agent-index.md) - broad coverage summary and suggested next passes.
- [Objective Coverage And Readiness Audit](15-objective-coverage-and-readiness-audit.md) - what is covered, what is answer-ready, and what still needs proof.
- [Validation And Refresh Roadmap](14-validation-and-refresh-roadmap.md) - remaining source-check, browser, app, OBS, and support-history validation queue.
- [Extraction Checklist](01-extraction-checklist.md) - pass history, extraction levels, and checklist status.
- [Resource Processing Ledger](02-resource-processing-ledger.md) - processing depth by resource group.

## Core Docs

- [Inventory And Plan](00-inventory-and-plan.md) - initial documentation structure and resource plan.
- [Product Map](01-product-map.md) - product overview and major capability areas.
- [Installation And Surfaces](02-installation-and-surfaces.md) - extension, app, hosted, local, OBS, and API surfaces.
- [Resource Manifest](02-resource-manifest.md) - code, docs, app, and support-data resource inventory.
- [Extension Architecture](03-extension-architecture.md) - Chrome extension architecture.
- [Standalone App Architecture](04-standalone-app-architecture.md) - Electron app architecture.
- [Standalone App Source Windows](04-standalone-app-source-windows.md) - app source-window lifecycle and app-vs-extension parity.
- [Message Flow And Event Contracts](05-message-flow-and-event-contracts.md) - message routing and payload boundaries.
- [Settings Sessions And Storage](06-settings-sessions-and-storage.md) - settings, sessions, storage, and backup boundaries.
- [Runtime Validation Playbooks](16-runtime-validation-playbooks.md) - evidence templates for runtime validation.
- [Runtime Validation Evidence Log](17-runtime-validation-evidence-log.md) - actual runtime validation notes.
- [Focused Validation Evidence Log](18-focused-validation-evidence-log.md) - deterministic non-runtime checks and focused tests.
- [Navigation And Link Audit](19-navigation-and-link-audit.md) - Markdown navigation and link audit notes.

## Folder Sitemaps

- [Standalone App Deep Docs](04-standalone-app/SITEMAP.md) - Electron main-process lifecycle, SSN loading/injection, IPC reference, control API + MCP, packaging/state.
- [Overlays And Pages](07-overlays-and-pages/SITEMAP.md) - dock, featured, overlays, games, themes, alerts, and helper pages.
- [Platform Sources](08-platform-sources/SITEMAP.md) - supported sites, source files, manifest rows, platform capability, and source families.
- [API And Integrations](09-api-and-integrations/SITEMAP.md) - WebSocket/HTTP API, AI, TTS, OBS, StreamDeck, Event Flow, and Streamer.bot.
- [Troubleshooting](10-troubleshooting/SITEMAP.md) - quick triage, capture, OBS, app, auth, settings, and known issues.
- [Support Knowledge Base](11-support-kb/SITEMAP.md) - support routers, answer banks, evidence ledgers, phrasebooks, and support mining.
- [Development](12-development/SITEMAP.md) - source development, repo map, shared code, testing, providers, and release boundaries.
- [Reference](13-reference/SITEMAP.md) - commands, URL options, settings, features, costs, customization, privacy, glossary, and recipes.
- [Templates](_templates/SITEMAP.md) - reusable documentation templates.

## Other AI-Facing Areas

- [Issues Tracker](issues/README.md) - bugs found during documentation passes, one file per issue, tracked for later fixing.
- [Control Social Stream Ninja Skill](../skills/control-social-stream/SKILL.md) - operational skill for driving the standalone app via its localhost control API / MCP server; implementation details in [Control API And MCP](04-standalone-app/control-api-and-mcp.md).
- [Generated Function And Event Catalogs](11-support-kb/public-docs-coverage.md) - coverage notes for the locally generated `docs/md/` symbol/event dumps (`functions-ssapp*`, `functions-social*`, `events-*`); names only, no semantics — use the agents docs for behavior.
