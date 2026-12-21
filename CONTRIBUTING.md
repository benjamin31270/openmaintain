# Contributing to OpenMaintain

Thank you for considering a contribution. The project is early-stage and welcomes well-scoped improvements.

## Getting started

1. Fork and clone the repository after it is published.
2. Use Node.js 20 or newer.
3. Run `npm ci --ignore-scripts` and `npm test`.
4. Create a focused branch.
5. Add or update tests, documentation and finding codes as appropriate.
6. Open a pull request explaining the change, how it was tested and any tradeoffs.

Keep the CLI dependency-free unless there is a compelling reason to change that direction. Never add implicit network requests or execute code from a scanned project. Test network behavior with mocks; automated tests should not depend on registry availability.

For bug reports, provide a minimal sanitized reproduction and the CLI output. Do not post tokens, private package names, source code you cannot share or other confidential information.

By contributing, you agree to license your contributions under the MIT license. Please be respectful, constructive and inclusive.
