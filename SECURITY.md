# Security policy

OpenMaintain is an early-development tool, and only the latest source release is intended to receive security fixes when feasible. It is not a security certification or general-purpose sandbox.

## Report a vulnerability

Once private vulnerability reporting is enabled on the GitHub repository, use the repository's Security tab and private reporting feature. If it is not available, request a private disclosure channel from the maintainer without posting exploit details or sensitive information in a public issue.

Include affected version, reproduction steps using sanitized data, impact and any applicable mitigation. Response times are not guaranteed at this stage.

## Data handling

The scanner runs locally by default. It does not execute target project scripts or store credentials. The optional online check sends dependency names to the public npm registry; disallow online mode for confidential names. Audit report import is local, but obtaining the original report with npm may send project dependency data to the configured registry.

Reports may contain dependency names, versions and advisory information. Review before sharing. Only scan trusted directories; filesystem isolation is out of scope.
