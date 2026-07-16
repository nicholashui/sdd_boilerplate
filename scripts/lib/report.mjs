export function summarizeSourceResults(results, skipped = 0) {
  return {
    succeeded: results.filter((result) => !result.error).length,
    failed: results.filter((result) => result.error).length,
    skipped,
  };
}

export function printSourceSummary(summary) {
  console.log('Source download summary');
  console.log(`Succeeded: ${summary.succeeded}`);
  console.log(`Failed: ${summary.failed}`);
  console.log(`Skipped: ${summary.skipped}`);
}