const esc = value => String(value ?? '').replace(/[\x00-\x1f\x7f]/g, ' ').replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])).replace(/[\\`*_|\[\]#~]/g, '\\$&');
export function markdown(report) {
  const { project, checks, counts, dependencies, findings } = report;
  const lines = [
    '# OpenMaintain report: ' + esc(project.name), '',
    'Version: ' + esc(project.version), '',
    '## Summary', '',
    '| High | Medium | Low | Info |',
    '| ---: | ---: | ---: | ---: |',
    '| ' + [counts.high, counts.medium, counts.low, counts.info].join(' | ') + ' |', '',
    '- Registry: ' + checks.registry,
    '- Vulnerability audit: ' + checks.audit,
    '- npm lockfile: ' + esc(checks.lockfile ?? 'not available'),
    '- Direct dependencies: ' + checks.directDependencies, '',
    '> Findings are maintenance signals, not proof of security, quality or abandonment. A missing audit means vulnerabilities were not assessed.', '',
    '## Findings', ''
  ];
  if (!findings.length) lines.push('No findings from the checks performed.', '');
  for (const f of findings) {
    lines.push('- **' + f.severity.toUpperCase() + ' · ' + esc(f.code) + '**' + (f.package ? ' — ' + esc(f.package) : '') + ': ' + esc(f.message), '  - ' + esc(f.recommendation));
  }
  lines.push('', '## Direct dependencies', '');
  if (!dependencies.length) lines.push('No direct dependencies declared.');
  else {
    lines.push('| Package | Declared range | Locked version | Latest | Registry status |', '| --- | --- | --- | --- | --- |');
    for (const d of dependencies) lines.push('| ' + [d.name, d.range, d.installed ?? '—', d.latest ?? '—', d.registryStatus].map(esc).join(' | ') + ' |');
  }
  return lines.join('\n') + '\n';
}
