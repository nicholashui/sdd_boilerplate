import { pathToFileURL } from 'node:url';
import { collectChangedFiles, evaluateSpecGate } from './lib/spec-gate-core.mjs';
import { createGitIndexSnapshot, createWorkingTreeSnapshot } from './lib/spec-snapshot.mjs';

function requireValue(args, index, option) {
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`${option} requires a value.`);
  return value;
}

function parseArgs(args) {
  const options = {
    mode: 'working',
    format: 'human',
    quiet: false,
    base: null,
    head: null,
    changedFiles: [],
  };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--staged') options.mode = 'staged';
    else if (argument === '--ci') options.mode = 'ci';
    else if (argument === '--deployment') options.mode = 'deployment';
    else if (argument === '--format') options.format = requireValue(args, index++, argument);
    else if (argument === '--base') options.base = requireValue(args, index++, argument);
    else if (argument === '--head') options.head = requireValue(args, index++, argument);
    else if (argument === '--changed-file') options.changedFiles.push(requireValue(args, index++, argument));
    else if (argument === '--quiet') options.quiet = true;
    else if (argument === '--offline' || argument === '--no-model') {
      // Gates are always local and deterministic.
    } else throw new Error(`Unknown argument: ${argument}`);
  }
  if (!['human', 'json'].includes(options.format)) throw new Error(`Unknown format: ${options.format}`);
  return options;
}

export async function runSpecGate(args = process.argv.slice(2)) {
  const options = parseArgs(args);
  const snapshot = options.mode === 'staged' ? createGitIndexSnapshot() : createWorkingTreeSnapshot();
  const changedFiles = await collectChangedFiles(options.mode, options);
  const report = await evaluateSpecGate(snapshot, changedFiles, options.mode);
  if (options.format === 'json') {
    console.log(JSON.stringify(report, null, 2));
  } else if (!options.quiet || !report.passed) {
    console.log(`SDD gate (${options.mode})`);
    console.log(`Changed files: ${report.changedFiles.length}`);
    console.log(`Governed files: ${report.governedFiles.length}`);
    for (const item of report.eligiblePackages ?? []) console.log(`Spec: ${item.slug} (${item.state})`);
    for (const item of report.coverage) console.log(`${item.path}: ${item.packages.length > 0 ? item.packages.join(', ') : 'UNTRACED'}`);
    for (const warning of report.warnings) console.warn(`WARN: ${warning}`);
    for (const error of report.errors) console.error(`ERROR: ${error}`);
    console.log(`Result: ${report.passed ? 'OK' : 'FAIL'}`);
  }
  if (!report.passed) throw new Error(`${report.errors.length} SDD gate error(s).`);
  return report;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  runSpecGate().catch((error) => {
    console.error(error.message);
    process.exitCode = 40;
  });
}