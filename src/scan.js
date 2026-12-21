import { readFile, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const MAX_FILE = 16 * 1024 * 1024;
const NAME = /^(?:@[a-z0-9._~-]+\/)?[a-z0-9._~-]+$/i;
const SEVERITIES = ['info', 'low', 'medium', 'high'];
const own = (obj, key) => Object.hasOwn(obj ?? {}, key) ? obj[key] : undefined;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const clean = value => String(value ?? '').replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, 1000);

async function exists(root, path) {
  try { return (await stat(join(root, path))).isFile(); }
  catch (error) { if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false; throw error; }
}

async function fileText(path) {
  const size = (await stat(path)).size;
  if (size > MAX_FILE) throw new Error('File exceeds the 16 MiB limit: ' + path);
  return readFile(path, 'utf8');
}
async function json(path) {
  try {
    const data = JSON.parse(await fileText(path));
    if (!record(data)) throw new Error('Expected a JSON object');
    return data;
  } catch (error) { throw new Error('Cannot read ' + path + ': ' + error.message); }
}

function version(value) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(value ?? '');
  if (!match) return null;
  const nums = match.slice(1, 4).map(Number);
  return nums.every(Number.isSafeInteger) ? { nums, pre: match[4] } : null;
}

export function compareVersions(a, b) {
  const x = version(a), y = version(b);
  if (!x || !y) return null;
  for (let i = 0; i < 3; i++) if (x.nums[i] !== y.nums[i]) return Math.sign(x.nums[i] - y.nums[i]);
  if (x.pre === y.pre) return 0;
  if (!x.pre || !y.pre) return x.pre ? -1 : 1;
  const xp = x.pre.split('.'), yp = y.pre.split('.');
  for (let i = 0; i < Math.min(xp.length, yp.length); i++) {
    if (xp[i] === yp[i]) continue;
    const xn = /^\d+$/.test(xp[i]), yn = /^\d+$/.test(yp[i]);
    if (xn && yn) {
      const a = BigInt(xp[i]), b = BigInt(yp[i]);
      if (a !== b) return a < b ? -1 : 1;
    } else if (xn !== yn) return xn ? -1 : 1;
    else return xp[i] < yp[i] ? -1 : 1;
  }
  return Math.sign(xp.length - yp.length);
}

function collectDependencies(manifest, lock) {
  const deps = new Map();
  for (const section of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    const entries = own(manifest, section);
    if (!record(entries)) continue;
    for (const [name, range] of Object.entries(entries)) {
      if (typeof range !== 'string') continue;
      if (!deps.has(name)) deps.set(name, { name, range, sections: [], installed: null, registryStatus: 'not-checked' });
      deps.get(name).sections.push(section);
    }
  }
  for (const dep of deps.values()) {
    const entry = own(lock?.packages, 'node_modules/' + dep.name) ?? own(lock?.dependencies, dep.name);
    if (typeof entry?.version === 'string') dep.installed = entry.version;
  }
  return [...deps.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

function isRegistryRange(range) {
  return /^[\d~^<>=*xXv|.\-+\s]+$/.test(range) || /^(latest|next|beta|alpha|canary)$/.test(range);
}

export async function registryLookup(name, fetcher = globalThis.fetch) {
  if (!NAME.test(name)) throw new Error('Invalid npm package name');
  const response = await fetcher('https://registry.npmjs.org/' + encodeURIComponent(name) + '/latest', {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(6000),
    redirect: 'error'
  });
  if (!response.ok) throw new Error('Registry returned HTTP ' + response.status);
  const data = await response.json();
  if (!record(data) || typeof data.version !== 'string' || !version(data.version)) {
    throw new Error('Invalid registry metadata');
  }
  return { latest: data.version, deprecated: typeof data.deprecated === 'string' ? data.deprecated : null };
}

export async function scanProject(directory, { online = false, auditFile, lookup = registryLookup } = {}) {
  const root = resolve(directory);
  const manifest = await json(join(root, 'package.json'));
  const findings = [];
  const add = (code, severity, message, recommendation, packageName) => {
    findings.push({ code, severity, message: clean(message), recommendation: clean(recommendation), ...(packageName ? { package: clean(packageName) } : {}) });
  };
  const names = await readdir(root);
  const findFile = async (re, base = '.') => {
    const entries = base === '.' ? names : await readdir(join(root, base)).catch(error => {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return [];
      throw error;
    });
    for (const name of entries.filter(n => re.test(n))) {
      if (await exists(root, join(base, name))) return join(base, name);
    }
    return null;
  };

  const readme = await findFile(/^readme(?:\.(?:md|markdown|txt|rst))?$/i);
  if (!readme) add('README_MISSING', 'medium', 'No README found.', 'Document installation, usage, and project purpose.');
  else if (!(await fileText(join(root, readme))).trim()) add('README_EMPTY', 'medium', 'README is empty.', 'Write a useful introduction and quickstart.');
  const license = await findFile(/^(?:licen[cs]e|copying)(?:\.(?:md|txt))?$/i);
  if (!license) add('LICENSE_MISSING', 'medium', 'No license file found.', 'Add the full text of the chosen license.');
  if (!manifest.license || manifest.license === 'UNLICENSED') add('LICENSE_METADATA', 'low', 'Package license metadata is missing or UNLICENSED.', 'Review package.json license metadata.');
  if (!(await findFile(/^contributing(?:\.md|\.txt)?$/i)) && !(await findFile(/^contributing(?:\.md|\.txt)?$/i, '.github'))) {
    add('CONTRIBUTING_MISSING', 'low', 'No contribution guide found.', 'Explain how to report issues, test, and submit changes.');
  }
  if (!(await findFile(/^security(?:\.md|\.txt)?$/i)) && !(await findFile(/^security(?:\.md|\.txt)?$/i, '.github'))) {
    add('SECURITY_POLICY_MISSING', 'low', 'No security reporting policy found.', 'Document a private disclosure channel.');
  }
  if (!(await findFile(/^changelog(?:\.md|\.txt)?$/i))) add('CHANGELOG_MISSING', 'info', 'No changelog found.', 'Keep release notes for users.');
  if (!manifest.description?.trim?.()) add('DESCRIPTION_MISSING', 'info', 'No package description found.', 'Describe the package in package.json.');
  if (!manifest.engines?.node) add('NODE_ENGINE_MISSING', 'low', 'No Node.js compatibility range declared.', 'Declare the supported Node.js version range.');
  if (!manifest.repository) add('REPOSITORY_METADATA_MISSING', 'info', 'No repository metadata declared.', 'Add the public repository URL once published.');
  const test = manifest.scripts?.test;
  if (typeof test !== 'string' || !test.trim() || /no test specified/i.test(test)) {
    add('TEST_SCRIPT_MISSING', 'medium', 'No meaningful npm test script detected.', 'Add a repeatable test command.');
  }
  if (!(await findFile(/\.ya?ml$/i, '.github/workflows'))) add('GITHUB_WORKFLOW_MISSING', 'info', 'No GitHub Actions workflow found.', 'Consider running tests on pull requests.');

  const locks = [];
  for (const name of ['npm-shrinkwrap.json', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml']) {
    if (await exists(root, name)) locks.push(name);
  }
  if (!locks.length) add('LOCKFILE_MISSING', 'low', 'No recognized lockfile found.', 'Consider committing a lockfile for reproducible installs.');
  if (locks.length > 1) add('MULTIPLE_LOCKFILES', 'info', 'Multiple package-manager lockfiles detected.', 'Document the intended package manager.');
  const npmLock = locks.find(name => ['npm-shrinkwrap.json', 'package-lock.json'].includes(name));
  const lock = npmLock ? await json(join(root, npmLock)) : null;
  if (lock && ![1, 2, 3].includes(lock.lockfileVersion)) {
    add('LOCKFILE_VERSION_UNKNOWN', 'info', 'npm lockfile version is not recognized.', 'Confirm that the lockfile is compatible with your npm version.');
  }
  const dependencies = collectDependencies(manifest, lock);
  if (dependencies.length && !npmLock) add('VERSION_RESOLUTION_UNAVAILABLE', 'info', 'Resolved versions are unavailable without an npm lockfile.', 'Use an npm lockfile for version comparison; other lock formats are not parsed in v0.1.');
  for (const dep of dependencies) {
    if (!NAME.test(dep.name)) add('DEPENDENCY_NAME_UNUSUAL', 'low', 'Dependency name is not a standard npm registry name.', 'Review the dependency declaration.', dep.name);
    if (dep.range === '*' || dep.range === 'latest' || dep.range === 'x' || dep.range === 'X') {
      add('DEPENDENCY_FLOATING_RANGE', 'low', 'Dependency uses an unrestricted or floating version: ' + dep.range, 'Use an appropriate explicit version range.', dep.name);
    }
  }

  if (online) {
    const eligible = dependencies.filter(dep => NAME.test(dep.name) && isRegistryRange(dep.range) && dep.installed !== null);
    const limited = eligible.slice(0, 100);
    const selected = new Set(limited);
    for (const dep of dependencies) if (!selected.has(dep)) dep.registryStatus = 'skipped';
    if (eligible.length > limited.length) add('REGISTRY_LIMIT', 'info', 'Online checks are limited to 100 direct dependencies.', 'Run smaller scans or review the remaining dependencies manually.');
    let index = 0;
    async function worker() {
      while (index < limited.length) {
        const dep = limited[index++];
        try {
          const meta = await lookup(dep.name);
          dep.registryStatus = 'checked';
          dep.latest = meta.latest;
          if (meta.deprecated) {
            add('LATEST_RELEASE_DEPRECATED', 'medium', 'The latest npm release is marked deprecated: ' + meta.deprecated, 'Review migration guidance; this does not establish whether the installed version is deprecated.', dep.name);
          }
          const result = compareVersions(dep.installed, meta.latest);
          if (result === -1) add('NEWER_RELEASE_AVAILABLE', 'info', 'Locked version ' + dep.installed + '; latest registry release ' + meta.latest + '.', 'Review compatibility and release notes before upgrading.', dep.name);
        } catch (error) {
          dep.registryStatus = 'unavailable';
          add('REGISTRY_UNAVAILABLE', 'info', 'Registry check could not be completed: ' + error.message, 'Retry later or verify the package manually.', dep.name);
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(5, limited.length) }, worker));
  }

  let auditStatus = 'not-supplied';
  if (auditFile) {
    const report = await json(resolve(auditFile));
    if (!record(report.vulnerabilities) || report.error) throw new Error('Expected a successful npm audit JSON report with a vulnerabilities object.');
    auditStatus = 'imported';
    for (const [name, issue] of Object.entries(report.vulnerabilities)) {
      if (!record(issue)) continue;
      const severity = ['critical', 'high'].includes(issue.severity) ? 'high' : issue.severity === 'moderate' ? 'medium' : 'low';
      add('AUDIT_VULNERABILITY', severity, 'Imported npm audit finding classified as ' + (issue.severity ?? 'unknown') + (issue.range ? ' (affected range: ' + issue.range + ')' : '') + '.', 'Review the original audit output and upstream advisory; verify applicability before upgrading.', name);
    }
  }

  findings.sort((a, b) => SEVERITIES.indexOf(b.severity) - SEVERITIES.indexOf(a.severity) ||
    a.code.localeCompare(b.code, 'en') || (a.package ?? '').localeCompare(b.package ?? '', 'en') || a.message.localeCompare(b.message, 'en'));
  const counts = Object.fromEntries(SEVERITIES.map(sev => [sev, findings.filter(f => f.severity === sev).length]));
  return {
    schemaVersion: 1,
    project: { name: clean(manifest.name ?? '(unnamed)'), version: clean(manifest.version ?? '(unspecified)') },
    checks: { registry: online ? 'requested' : 'offline', audit: auditStatus, lockfile: npmLock ?? null, directDependencies: dependencies.length },
    counts, dependencies, findings
  };
}

export function shouldFail(report, threshold) {
  if (threshold === 'none') return false;
  return report.findings.some(f => SEVERITIES.indexOf(f.severity) >= SEVERITIES.indexOf(threshold));
}
