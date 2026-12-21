#!/usr/bin/env node
import { writeFile } from 'node:fs/promises';
import { scanProject, shouldFail } from '../src/scan.js';
import { markdown } from '../src/report.js';

const help = `OpenMaintain 0.1.0 — npm project maintenance scanner

Usage: openmaintain [directory] [options]

Options:
  --format markdown|json   Output format (default: markdown)
  --output PATH            Create a new report file; refuses to overwrite
  --online                 Opt in to checking latest releases on the public npm registry
  --audit-file PATH        Import a previously generated npm audit --json report
  --fail-on LEVEL          none|info|low|medium|high (default: none)
  --help                   Show this help
  --version                Show the CLI version

Exit codes: 0 success, 1 threshold reached, 2 command or scan error.
`;

function parse(args) {
  const opts = { directory: '.', format: 'markdown', failOn: 'none' };
  let directorySet = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--online') opts.online = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--version' || arg === '-v') opts.version = true;
    else if (['--format', '--output', '--audit-file', '--fail-on'].includes(arg)) {
      const value = args[++i];
      if (!value || value.startsWith('--')) throw new Error('Missing value for ' + arg);
      opts[{'--format':'format','--output':'output','--audit-file':'auditFile','--fail-on':'failOn'}[arg]] = value;
    } else if (arg.startsWith('-')) throw new Error('Unknown option: ' + arg);
    else if (directorySet) throw new Error('Only one project directory is supported');
    else { opts.directory = arg; directorySet = true; }
  }
  if (!['markdown', 'json'].includes(opts.format)) throw new Error('Invalid format: ' + opts.format);
  if (!['none', 'info', 'low', 'medium', 'high'].includes(opts.failOn)) throw new Error('Invalid failure threshold: ' + opts.failOn);
  return opts;
}

try {
  const opts = parse(process.argv.slice(2));
  if (opts.help) process.stdout.write(help);
  else if (opts.version) console.log('0.1.0');
  else {
    const report = await scanProject(opts.directory, opts);
    const output = opts.format === 'json' ? JSON.stringify(report, null, 2) + '\n' : markdown(report);
    if (opts.output) await writeFile(opts.output, output, { flag: 'wx' });
    else process.stdout.write(output);
    process.exitCode = shouldFail(report, opts.failOn) ? 1 : 0;
  }
} catch (error) {
  process.stderr.write('openmaintain: ' + error.message + '\n');
  process.exitCode = 2;
}
