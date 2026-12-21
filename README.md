# OpenMaintain

**Maintenance health checks for npm projects, without another service to configure.**

OpenMaintain is an experimental, dependency-free Node.js CLI that helps independent maintainers identify actionable housekeeping tasks across their repositories. It turns local project metadata and optional dependency information into transparent, readable reports.

**Status:** v0.1.0, early development. This project has no established adoption metrics yet. Feedback and contributions are welcome.

## What it does

- Inspects project documentation, license metadata, contribution and security policies.
- Checks whether test commands, Node.js compatibility and GitHub workflows are declared.
- Lists direct dependencies and resolved versions from npm lockfiles (v1–v3).
- Flags unrestricted dependency ranges and optionally checks the public npm registry for newer releases or latest-release deprecation notices.
- Imports existing npm audit JSON output to include reported vulnerability findings.
- Produces Markdown or structured JSON reports with configurable CI exit thresholds.
- Runs offline by default, with no runtime dependencies or telemetry.

OpenMaintain complements, rather than replaces, tools such as npm audit, dependency update bots, and human code review. It reports observable signals, not a universal health score or a guarantee of security.

## Quick start

Requirements: Node.js 20 or newer. No runtime packages are required.

Clone the public repository and run the scanner:

```sh
git clone https://github.com/benjamin31270/openmaintain.git
cd openmaintain
node bin/openmaintain.js /path/to/npm-project
```

Generate a machine-readable report:

```sh
node bin/openmaintain.js /path/to/npm-project --format json --output health.json
```

Try the included demo (intentionally incomplete project metadata):

```sh
node bin/openmaintain.js examples/demo
```

Install the CLI globally from the source directory, if desired:

```sh
npm install -g .
openmaintain /path/to/npm-project
```

The package is not yet published to npm. Use the source installation above.

## Example finding

```text
MEDIUM · README_MISSING: No README found.
  Recommendation: Document installation, usage, and project purpose.
```

## Optional dependency checks

To check the latest release of direct dependencies with known locked versions:

```sh
node bin/openmaintain.js /path/to/npm-project --online
```

**Privacy:** online mode transmits eligible dependency names to the public npm registry, including potentially private names. Use it only when these names may be disclosed. It does not send source code or credentials. Failed lookups are reported as unavailable; they are not treated as healthy packages.

To include a previously generated npm audit report, run the following in a project whose dependency metadata you are authorized to send to its configured npm registry:

```sh
npm audit --json > audit.json
node /path/to/openmaintain/bin/openmaintain.js . --audit-file audit.json
```

npm audit may return a nonzero exit status when it finds vulnerabilities. OpenMaintain does not execute npm audit, verify the report's freshness or run dependency scripts. It imports the supplied report as-is.

## Continuous integration

The repository includes its own test workflow and a composite GitHub Action for reuse after publication. For usage and sample workflows, see [GitHub Actions integration](docs/ci.md).

For automation, `--fail-on medium` returns exit code 1 when a medium or high finding is present. By default, reports do not fail a build just because they contain findings. Configuration or scanning errors return exit code 2.

## Learn more

- [CLI reference and report schema](docs/usage.md)
- [Design and limitations](docs/design.md)
- [Six-month roadmap](ROADMAP.md)
- [Contributing guide](CONTRIBUTING.md)
- [Security policy](SECURITY.md)
- [Changelog](CHANGELOG.md)

## Development

```sh
npm ci --ignore-scripts
npm test
npm run check
```

Tests use the built-in Node.js test runner and temporary fixture projects; no external registry or network is required.

## License

MIT. See [LICENSE](LICENSE).
