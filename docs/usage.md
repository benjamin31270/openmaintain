# CLI reference

`openmaintain [directory] [options]`

| Option | Default | Description |
| --- | --- | --- |
| directory | current directory | Directory containing package.json |
| --format markdown\|json | markdown | Report format |
| --output PATH | stdout | Create a report file (does not overwrite) |
| --online | off | Query the public npm registry for latest-release metadata |
| --audit-file PATH | none | Import a successful npm audit JSON report |
| --fail-on none\|info\|low\|medium\|high | none | Exit 1 for any finding at or above the level |
| --help | | Print help |
| --version | | Print version |

Paths are relative to the directory from which the CLI is invoked. One project directory is supported per invocation. Monorepo traversal is not automatic. The scanner requires a valid package.json and rejects malformed recognized npm lockfiles and audit files.

## Exit codes

- 0: scanner completed and the failure threshold was not reached.
- 1: a finding met or exceeded the requested threshold; output is still produced.
- 2: invalid arguments, unreadable/invalid project data, or output error.

## JSON schema (v1)

The JSON output is versioned using `schemaVersion: 1`.

- `project`: package name and declared version.
- `checks`: registry mode, audit import status, recognized npm lockfile, and direct dependency count.
- `counts`: number of findings at each severity.
- `dependencies`: direct dependencies, declared range, manifest sections, resolved version or null, registry status, and optional latest version.
- `findings`: stable machine-readable code, severity, human-readable message, recommendation, and optional package name.

Registry statuses: not-checked, skipped, checked, unavailable.
Severity is a practical prioritization aid: high (imported high/critical audit issue), medium (important missing hygiene or deprecation notice), low (maintenance improvement), info (context or optional action). It is not a risk calculation. Code and schema changes will be documented.

Online mode is limited to 100 direct dependencies with supported registry ranges and known resolved versions. It performs at most five lookups concurrently, with a six-second timeout per request. Private packages are not resolved with credentials; do not enable online mode for names that must remain private.

For vulnerability findings, retain the original audit artifact and inspect advisory details. OpenMaintain does not independently verify them.
