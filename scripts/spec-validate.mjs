import { pathToFileURL } from 'node:url';
import { createWorkingTreeSnapshot } from './lib/spec-snapshot.mjs';
import { validateSpecificationRepository } from './lib/spec-validator.mjs';

function parseArgs(args) {
  const options = { format: 'human', quiet: false };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--format') {
      options.format = args[index + 1];
      index += 1;
    } else if (argument === '--quiet') {
      options.quiet = true;
    } else if (argument === '--offline' || argument === '--no-model') {
      // Validation is always local and deterministic.
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }
  if (!['human', 'json'].includes(options.format)) throw new Error(`Unknown format: ${options.format}`);
  return options;
}

export async function validateSpecifications(args = process.argv.slice(2)) {
  const options = parseArgs(args);
  const report = await validateSpecificationRepository(createWorkingTreeSnapshot());
  if (options.format === 'json') {
    console.log(JSON.stringify({
      valid: report.valid,
      errors: report.errors,
      warnings: report.warnings,
      packages: report.packages.map((item) => ({ slug: item.slug, state: item.state, valid: item.errors.length === 0 })),
    }, null, 2));
  } else if (!options.quiet || !report.valid) {
    console.log('Specification validation');
    for (const item of report.packages) console.log(`${item.slug}: ${item.errors.length === 0 ? 'OK' : 'FAIL'} (${item.state ?? 'unknown'})`);
    for (const warning of report.warnings) console.warn(`WARN: ${warning}`);
    for (const error of report.errors) console.error(`ERROR: ${error}`);
    console.log(`Result: ${report.valid ? 'OK' : 'FAIL'}`);
  }
  if (!report.valid) throw new Error(`${report.errors.length} specification validation error(s).`);
  return report;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  validateSpecifications().catch((error) => {
    console.error(error.message);
    process.exitCode = 10;
  });
}