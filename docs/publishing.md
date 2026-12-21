# Publishing the initial release

This guide is for the maintainer. The source archive is ready to publish, but it does not itself constitute a GitHub repository or npm release.

1. Choose a repository name and verify namespace availability. The working name is OpenMaintain.
2. Authenticate with GitHub using your own account, then create an empty public repository.
3. From an extracted source archive:
   ```sh
   git init -b main
   git add .
   git commit -m "Initial release of OpenMaintain v0.1.0"
   gh repo create openmaintain --public --source=. --remote=origin --push
   ```
   This requires the GitHub CLI and an authenticated account. If the repository already exists, use its actual Git remote instead; do not overwrite existing history.
4. Add the actual repository URL to package.json and document a verified installation method.
5. Verify the hosted CI run and enable private vulnerability reporting.
6. Review code and documentation, then create the version tag and release when ready.
7. For an npm release, separately verify package-name availability, registry authentication, package contents, and publishing settings.

Keep project claims tied to verifiable evidence. Do not describe the project as widely adopted until supported by actual public metrics.
