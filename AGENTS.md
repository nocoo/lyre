# Lyre

Audio recording, transcription, and word-level playback across a Vite/React/`@nocoo/basalt` SPA (`apps/web`), Cloudflare Worker (`apps/api`, Hono/D1/ASSETS), shared API library (`packages/api`, Drizzle/OSS/DashScope/AI SDK), and native macOS Swift 6 menu-bar recorder (`apps/macos`, SwiftUI/AppKit/ScreenCaptureKit).
Docs: [README](README.md) · [Development](docs/08-development.md) · [Architecture & Release](docs/12-agent-operations.md) · [Retrospective](Retrospective.md)

## Commands & Pitfalls

- Local dev: `bun run worker:dev` (`:7017`, `cf dev --mode test -- --host 127.0.0.1 --port 7017 --strictPort`, config in `apps/api/cloudflare.config.ts`) and `bun run web:dev` (`lyre.dev.hexly.ai` -> `:7016`); local tests need no live secrets.
- Cloudflare CLI (`cf@1.0.0`): `bun run build` runs `web:build` + `worker:build` (`cf build` -> `apps/api/.cloudflare/output`); typegen via `bun run --cwd apps/api cf:typegen` (`cf workers types`); dry-run deploy via `bun run --cwd apps/api deploy:check` (`cf deploy --prebuilt --dry-run`); D1 migrations use database UUIDs (`442d7cfb-e68d-4746-a83f-9eba16dd308c` prod, `99e130cd-a2ac-4150-a26d-077b6690496f` test).
- Xcode toolchain: prefix native commands with `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer` if `xcode-select` points to Command Line Tools.
- Native & gates: `bun run test:macos` (live audio disabled), `bun run gate:routes`, `bun run gate:pages`, `bun run gate:l1-selftest`.
- E2E serialization: `bun run test:e2e` (`:7017`) and `bun run test:e2e:bdd` (`:27016`) share `apps/api/.cloudflare/state`; run serially.

## Invariants

- **Single Worker & DI**: One Worker serves `/api/*` and SPA (`ASSETS`); keep `packages/api` framework-agnostic via `RuntimeContext` and `makeRepos(db)`.
- **Fail-closed auth**: Verify Access JWT signature, issuer, and audience fail-closed; macOS uses bearer device tokens; forbid `E2E_SKIP_AUTH=true` in prod.
- **Version alignment**: Root `package.json` is the single version source of truth; keep workspace `package.json` files and `apps/macos/project.yml` aligned.
- **ASR, cron & live scope**: Missing `DASHSCOPE_API_KEY` selects mock ASR; cron polls jobs, SPA polls `/api/jobs`; live OSS/ASR/AI need explicit scope.
- **macOS dual-stream audio**: Register mic and system streams separately, mix aligned samples before encoding, keep fallback/backpressure; never concatenate.
- **Native permissions & UI**: Preserve signing identity; default native tests disable live audio; keep `lucide-react` as the sole web icon library.
- **Swift 6 & modal streams**: Use immutable `nonisolated` constants in `@Sendable` closures (no warning suppression); keep modal stream consumers non-blocking.
- **Verification discipline**: Record accessibility/permission blockers as unverified manual checks, never passing UI tests.
- **CD & D1 order**: Apply D1 migrations before dependent deploys; `main` push (`deploy=true`) deploys Worker (tags never deploy) — wait for CD before tagging. For `/api/live` and monitoring setup, use `system1-live`.
- **macOS DMG**: Sign with Developer ID (`LYRE_ALLOW_ADHOC=1` breaks TCC); attach DMG, `SHA256SUMS`, & recovery notes ([runbook](docs/12-agent-operations.md)).

## Quality Exceptions

Follows `system1-quality` ([quality-slots.yml](.github/workflows/quality-slots.yml); `quality / Z1: Gate` required on `main`, Worker CD via [pipeline.yml](.github/workflows/pipeline.yml)).

- Toolchain: Bun 1.5.0 native (`bun check --no-script`, `bun lint --no-script --max-warnings=0`, `bun fmt --check --no-script`, `bun test`, configured in [bunfig.toml](bunfig.toml)) and zero-dep `.githooks/` (`core.hooksPath=.githooks`).
- `bun lint` gaps vs Biome: no CSS/HTML lint rules (e.g. `noInvalidPositionAtImportRule`), no `performance/noDelete`, no `jsx-a11y/useSemanticElements`, and no `security.noSecrets` (handled by G1 `gitleaks`).
- `L2 Runtime`: `N/A` (verified via `cf dev` in `L3`/`L4`); `S2` adds macOS SwiftLint; `test:macos` runs locally (33% line / 39% func floors, target 95%).
- `L1` enforces aggregate >=90% lines/funcs and 0 unimported scoped files via `base-ci` `bun-test` (`lcov_gate.ts`; Bun LCOV omits `BRF/BRH` branch records and ignores `/* v8 ignore */`); `L3`/`L4` reuse `b1-static`, `P1` (`cf deploy --prebuilt --dry-run`) reuses `cf-output` (`apps/api/.cloudflare/output`).

## Resources & Isolation

| Lane      | Endpoint / State                                               | Boundary                                                                     |
| --------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Dev       | `lyre.dev.hexly.ai` -> `127.0.0.1:7016`, Worker `:7017`        | Local `lyre-db-test`; never copy live `.dev.vars` into test state            |
| API / BDD | `127.0.0.1:7017` (`L3`), `:27016` + `test-results/bdd/` (`L4`) | `--mode test` is local-only; schema uses `cf d1 raw --local`; serialize runs |
| Native    | `test-results/macos/run-*`                                     | Live audio disabled by default; separate from `test-results/bdd/`            |
| Prod      | `https://lyre.hexly.ai`, D1 `lyre-db`, OSS `lyre`              | Read-only unless authorized; `mode: "test"` shares `OSS_BUCKET="lyre"`       |
