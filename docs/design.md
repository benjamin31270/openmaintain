# Design and limitations

## Design goals

1. Make routine maintenance checks legible and repeatable.
2. Keep the tool runnable with only Node.js.
3. Make network access explicit.
4. Preserve uncertainty: unavailable data is not a successful check.
5. Produce stable finding codes appropriate for CI and other tooling.

## Components

- `bin/openmaintain.js`: CLI argument parsing, output, exit code policy.
- `src/scan.js`: read-only project inspection, dependency extraction, metadata checks, optional registry queries, and audit import.
- `src/report.js`: Markdown formatting with basic escaping.
- `action.yml`: reusable GitHub Actions wrapper.

## Current limitations

- npm projects only. Yarn and pnpm lockfile presence is recognized, but their contents are not parsed.
- Direct dependencies only for registry metadata; no transitive dependency analysis beyond supplied audit findings.
- Latest-release checks are informational and do not determine compatibility or whether an installed version is deprecated.
- Documentation checks are limited to file presence and empty README detection; they are not a quality review.
- Workflow presence does not establish that CI is working, and a declared test command does not prove that tests exist or pass.
- No repository activity or abandonment scoring, no OpenSSF criticality scoring.
- Imported audit reports may be stale or belong to another project. They are not verified.
- No automatic updates, patches, or execution of the scanned project's code.
- Files up to 16 MiB are supported. Scan only project directories you trust; this is not a sandbox for hostile filesystems.
- No telemetry, service account, database, or external dependencies.

A missing finding means only that the relevant check did not report an issue. It does not certify a project.
