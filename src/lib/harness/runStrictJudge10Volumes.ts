import fs from 'node:fs';
import path from 'node:path';
import { runStrictJudge10VolumePipeline } from './strictJudgePipelineExecutor.ts';
import { runTenVolumeGrandIntegrityAudit } from '../masterEncyclopedia/tenVolumeGrandAudit.ts';

async function main() {
  console.log('=== Starting Strict Zero-Hallucination Judge 10-Volume Pipeline ===');
  const { state, telemetry } = await runStrictJudge10VolumePipeline({
    publishToLibrary: true,
    onProgress: (msg) => console.log(msg),
  });

  const snapshotPath = path.resolve(
    process.cwd(),
    '.local-data',
    'sequential-volume-pipeline-state.json'
  );
  const dir = path.dirname(snapshotPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(snapshotPath, JSON.stringify(state), 'utf8');
  console.log(`Saved full 10-volume verified pipeline state -> ${snapshotPath}`);
  console.log('Strict Judge Telemetry:', JSON.stringify(telemetry, null, 2));

  console.log('=== Running Ten-Volume Grand Integrity Audit (with full .docx media compile) ===');
  const audit = await runTenVolumeGrandIntegrityAudit({ verifyDocxMedia: true });
  console.log('Grand Audit Summary:', JSON.stringify(audit.summary, null, 2));
  console.log('Trilogy Checks:', JSON.stringify(audit.trilogyChecks, null, 2));

  if (!audit.passed) {
    console.error('GRAND AUDIT FAILED!');
    console.error('Failures:', JSON.stringify({
      numericHexUnitFailures: audit.numericHexUnitFailures,
      brokenCrossRefs: audit.crossReferences.broken.slice(0, 10),
      asymmetricCrossRefs: audit.crossReferences.asymmetric.slice(0, 10),
      missingOnDisk: audit.assets.missingOnDisk.slice(0, 10),
      missingInPreview: audit.assets.missingInPreview.slice(0, 10),
      hygieneFindings: audit.hygieneFindings.slice(0, 10),
      docxAuditsFailed: audit.assets.docxAudits.filter((d) => !d.passed),
    }, null, 2));
    process.exit(1);
  }

  console.log('ALL 10 VOLUMES + GRAND AUDIT + 10 DOCX BUILDS PASSED 100%!');
}

main().catch((err) => {
  console.error('Strict Judge Pipeline Execution Error:', err);
  process.exit(1);
});
