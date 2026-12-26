// v2.3.7440. Read a local log as data. No subprocesses or network access.
import { readFileSync } from 'node:fs';
import { failedSuites, failureReport } from './report.mjs';
const log = readFileSync(0,'utf8');
const failed = failedSuites(log);
if (failed.size) {
  console.log(failureReport(log));
  console.log('Check the job revision before rerunning. A focused pass does not prove the full build passed.');
  process.exitCode=1;
} else {
  console.error('No failing suite identified. Verify the run status and completeness separately.');
  process.exitCode=2;
}
