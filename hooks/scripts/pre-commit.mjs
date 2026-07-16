import { checkFrameworkMigration } from '../../scripts/framework-migrate.mjs';
import { runSpecGate } from '../../scripts/spec-gate.mjs';
import { createGitIndexSnapshot } from '../../scripts/lib/spec-snapshot.mjs';

try {
  await checkFrameworkMigration({ snapshot: createGitIndexSnapshot() });
  await runSpecGate(['--staged']);
} catch (error) {
  console.error(`Pre-commit blocked: ${error.message}`);
  process.exitCode = 1;
}