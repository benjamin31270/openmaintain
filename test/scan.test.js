import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, mkdir, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scanProject, shouldFail, compareVersions, registryLookup } from '../src/scan.js';
import { markdown } from '../src/report.js';

const cli = fileURLToPath(new URL('../bin/openmaintain.js', import.meta.url));
async function fixture(t, manifest = {}, files = {}) {
  const root = await mkdtemp(join(tmpdir(), 'openmaintain-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, 'package.json'), JSON.stringify({name:'fixture',version:'1.0.0',...manifest}));
  for (const [file, content] of Object.entries(files)) {
    const path = join(root, file);
    await mkdir(join(path, '..'), { recursive: true });
    await writeFile(path, typeof content === 'string' ? content : JSON.stringify(content));
  }
  return root;
}
const codes = report => report.findings.map(f => f.code);
test('offline scan reports missing metadata and never makes registry requests', async t => {
  const root = await fixture(t, { dependencies: { 'demo-package': '*' } });
  let calls = 0;
  const report = await scanProject(root, { lookup: async () => { calls++; } });
  assert.equal(calls, 0);
  assert.equal(report.checks.registry, 'offline');
  assert.equal(report.checks.audit, 'not-supplied');
  assert.ok(codes(report).includes('README_MISSING'));
  assert.ok(codes(report).includes('DEPENDENCY_FLOATING_RANGE'));
  assert.ok(shouldFail(report, 'medium'));
  assert.equal(shouldFail(report, 'high'), false);
  assert.equal(shouldFail(report, 'none'), false);
});
test('recognizes a well-documented project and CI', async t => {
  const root = await fixture(t, { license:'MIT', description:'Demo', engines:{node:'>=20'}, repository:'example', scripts:{test:'node --test'} },
    {'README.md':'Hello','LICENSE':'MIT text','CONTRIBUTING.md':'Guide','SECURITY.md':'Policy','CHANGELOG.md':'v1','.github/workflows/ci.yml':'name: CI','package-lock.json':{lockfileVersion:3,packages:{}}});
  const report = await scanProject(root);
  assert.deepEqual(report.findings, []);
});
test('deduplicates manifest dependency sections and resolves scoped lock entries', async t => {
  const root = await fixture(t, { dependencies:{'@demo/abc':'^1.0.0'}, optionalDependencies:{'@demo/abc':'^1.0.0'} },
    {'package-lock.json':{lockfileVersion:3,packages:{'node_modules/@demo/abc':{version:'1.2.0'}}}});
  const report = await scanProject(root);
  assert.equal(report.dependencies.length, 1);
  assert.equal(report.dependencies[0].installed, '1.2.0');
  assert.deepEqual(report.dependencies[0].sections, ['dependencies','optionalDependencies']);
});
test('supports npm lockfile v1', async t => {
  const root = await fixture(t, {dependencies:{legacy:'1.0.0'}}, {'package-lock.json':{lockfileVersion:1,dependencies:{legacy:{version:'1.0.0'}}}});
  assert.equal((await scanProject(root)).dependencies[0].installed, '1.0.0');
});
test('online lookup records new releases, deprecation, errors and skipped ranges', async t => {
  const root = await fixture(t, {dependencies:{alpha:'^1.0.0',beta:'1.0.0',local:'file:../local'}},
    {'package-lock.json':{lockfileVersion:3,packages:{'node_modules/alpha':{version:'1.0.0'},'node_modules/beta':{version:'1.0.0'},'node_modules/local':{version:'1.0.0'}}}});
  const report = await scanProject(root,{online:true,lookup:async name=>{
    if(name==='alpha') return {latest:'2.0.0',deprecated:'use a different package'};
    throw new Error('test timeout');
  }});
  assert.ok(codes(report).includes('NEWER_RELEASE_AVAILABLE'));
  assert.ok(codes(report).includes('LATEST_RELEASE_DEPRECATED'));
  assert.ok(codes(report).includes('REGISTRY_UNAVAILABLE'));
  assert.equal(report.dependencies.find(x=>x.name==='local').registryStatus,'skipped');
});
test('registry lookup validates names and queries the expected URL', async () => {
  let called = false;
  const data = await registryLookup('@demo/pkg', async (url, opts) => {
    called = true;
    assert.equal(url, 'https://registry.npmjs.org/%40demo%2Fpkg/latest');
    assert.equal(opts.redirect, 'error');
    return {ok:true,json:async()=>({version:'1.2.3',deprecated:'hello'})};
  });
  assert.ok(called);
  assert.deepEqual(data,{latest:'1.2.3',deprecated:'hello'});
  await assert.rejects(registryLookup('https://example.com'), /Invalid npm package name/);
});
test('semver comparison handles numeric and prerelease parts', () => {
  for (const [a,b,result] of [
    ['1.10.0','1.2.0',1],['1.0.0-beta.2','1.0.0-beta.10',-1],['1.0.0-rc.1','1.0.0',-1],
    ['2.0.0','1.99.99',1],['1.0.0+build','1.0.0',0],['file:local','1.0.0',null]
  ]) assert.equal(compareVersions(a,b),result);
});
test('audit import maps findings and does not imply live scanning', async t => {
  const root = await fixture(t, {}, {'audit.json':{vulnerabilities:{alpha:{severity:'critical',range:'<2'},beta:{severity:'moderate'}}}});
  const report = await scanProject(root,{auditFile:join(root,'audit.json')});
  assert.equal(report.checks.audit,'imported');
  assert.equal(report.counts.high,1);
  assert.equal(report.findings.filter(f=>f.code==='AUDIT_VULNERABILITY').length,2);
  assert.ok(shouldFail(report,'high'));
});
test('rejects invalid manifest or audit error output', async t => {
  const root = await fixture(t, {}, {'audit.json':{error:{message:'unavailable'}}});
  await assert.rejects(scanProject(root,{auditFile:join(root,'audit.json')}),/Expected a successful npm audit/);
  await writeFile(join(root,'package.json'),'{bad');
  await assert.rejects(scanProject(root),/Cannot read/);
});
test('Markdown neutralizes project HTML and Markdown metacharacters', async t => {
  const root = await fixture(t,{name:'<script> | *bad*'});
  const text = markdown(await scanProject(root));
  assert.ok(text.includes('&lt;script&gt;'));
  assert.ok(!text.includes('<script>'));
  assert.ok(text.includes('\\|'));
});
test('CLI can write JSON, refuses overwrite and returns a threshold code', async t => {
  const root = await fixture(t);
  const target = join(root,'health.json');
  const run = (...args) => spawnSync(process.execPath,[cli,root,...args],{encoding:'utf8'});
  const result = run('--format','json','--output',target,'--fail-on','medium');
  assert.equal(result.status,1,result.stderr);
  assert.equal(JSON.parse(await readFile(target,'utf8')).schemaVersion,1);
  assert.equal(run('--output',target).status,2);
  assert.equal(run('--fail-on','invalid').status,2);
  assert.equal(run('--format','json').status,0);
});
test('CLI help and version', () => {
  assert.match(spawnSync(process.execPath,[cli,'--help'],{encoding:'utf8'}).stdout,/Usage:/);
  assert.equal(spawnSync(process.execPath,[cli,'--version'],{encoding:'utf8'}).stdout.trim(),'0.1.0');
});
