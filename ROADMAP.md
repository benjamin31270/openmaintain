# Six-month roadmap

This is a proposed plan, not a record of delivered work. Progress will be tracked publicly once the repository is hosted. Scope may change based on feedback, available time and contributor participation.

| Month | Milestone | Target deliverables |
| --- | --- | --- |
| 1 | Establish the baseline | Publish v0.1; run hosted CI; collect feedback on finding usefulness; document installation and open issues. |
| 2 | Improve npm dependency insight | Add configurable check suppression; improve registry error handling and installed-version deprecation checks; test additional lockfile examples. |
| 3 | Expand project coverage | Evaluate pnpm and Yarn parsing; design deterministic monorepo scanning; document unsupported formats and migration risks. |
| 4 | Improve CI experience | Add structured action outputs, configurable paths, and optional report artifacts; document secure PR workflow patterns. |
| 5 | Maintenance signals | Prototype opt-in public repository activity metadata; evaluate freshness and false positives; avoid treating inactivity as abandonment. |
| 6 | Stabilize and release | Review breaking changes, security model and accessibility of reports; publish a versioned release if ready; incorporate user feedback. |

## Success measures

- Automated tests for new checks and error paths.
- At least one real-world, opt-in trial from an external maintainer, if available.
- Published documentation, release notes, and reproducible example reports.
- Transparent public issue tracking and user feedback.

No adoption, download or external contribution numbers are claimed. Milestones are goals rather than guarantees.
