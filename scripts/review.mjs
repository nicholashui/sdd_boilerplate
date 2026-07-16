import { pathToFileURL } from 'node:url';
import { collectChangedFiles, evaluateSpecGate } from './lib/spec-gate-core.mjs';
import { createWorkingTreeSnapshot } from './lib/spec-snapshot.mjs';

export async function review(args = process.argv.slice(2)) {
  const formatIndex = args.indexOf('--format');
  const format = formatIndex >= 0 ? args[formatIndex + 1] : 'human';
  const unknown = args.filter((argument, index) => argument !== '--format' && index !== formatIndex + 1);
  if (unknown.length > 0 || !['human', 'json'].includes(format)) {
    throw new Error(unknown.length > 0 ? `Unknown argument: ${unknown[0]}` : `Unknown format: ${format}`);
  }
  const snapshot = createWorkingTreeSnapshot();
  const changedFiles = await collectChangedFiles('working');
  const report = await evaluateSpecGate(snapshot, changedFiles, 'working');
  const reviewReport = {
    generated_at: new Date().toISOString(),
    decision: report.passed ? 'ready-for-human-review' : 'blocked',
    ...report,
  };
  if (format === 'json') {
    console.log(JSON.stringify(reviewReport, null, 2));
  } else {
    console.log(`Review decision: ${reviewReport.decision}`);
    console.log(`Changed: ${changedFiles.length}; governed: ${report.governedFiles.length}; errors: ${report.errors.length}`);
    for (const error of report.errors) console.error(`ERROR: ${error}`);
    console.log('A passing report is evidence for human review, not an approval.');
  }
  if (!report.passed) throw new Error('Review is blocked by the SDD gate.');
  return reviewReport;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  review().catch((error) => {
    console.error(error.message);
    process.exitCode = 40;
  });
}