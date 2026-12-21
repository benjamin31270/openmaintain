# GitHub Actions integration

The included `action.yml` can be reused after this source is hosted on GitHub (reference a reviewed commit SHA rather than a moving branch for production use).

For the OpenMaintain repository itself, this workflow uses the local action:

```yaml
name: Maintenance
on:
  pull_request:
  push:
permissions:
  contents: read
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
      - uses: ./
        with:
          fail-on: medium
```

For another npm project, replace `uses: ./` with the published repository owner/name and a reviewed immutable commit SHA. The action expects Node.js 20+ to be available and the target project to have been checked out into the GitHub workspace.

The action defaults to an offline scan of the workspace root. It writes Markdown to the step log and returns the CLI's exit code. Supported inputs:

- `format`: markdown (default) or json.
- `fail-on`: none (default), info, low, medium, high.
- `online`: false (default) or true. Enable only if dependency names may be shared with the public npm registry.

Use read-only repository permissions for scanning. Treat PR code and generated reports as untrusted; do not use privileged pull_request_target workflows to execute untrusted PR code. Do not copy untrusted PR text into shell scripts.

The included CI workflow tests the OpenMaintain code itself. No hosted CI results are claimed until it runs on GitHub.
