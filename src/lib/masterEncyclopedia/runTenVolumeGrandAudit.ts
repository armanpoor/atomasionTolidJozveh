/**
 * CLI Runner for the Definitive 10-Volume Grand Integrity & Output Audit.
 * Run via: `npx --yes tsx src/lib/masterEncyclopedia/runTenVolumeGrandAudit.ts`
 */

import { runTenVolumeGrandIntegrityAudit } from './tenVolumeGrandAudit.ts';

async function main() {
  const report = await runTenVolumeGrandIntegrityAudit({ verifyDocxMedia: true });

  console.log('========================================================================');
  console.log('10-VOLUME GRAND INTEGRITY AUDIT REPORT (ZERO-TRUST DETERMINISTIC CHECK)');
  console.log('========================================================================');
  console.log(`OVERALL PASSED              : ${report.passed ? 'PASS (100%)' : 'FAIL'}`);
  console.log(`Volumes / Chapters / Units  : ${report.summary.totalVolumes} / ${report.summary.totalChapters} / ${report.summary.totalActiveUnits}`);
  console.log(`Total Verified Words        : ${report.summary.totalWords.toLocaleString('en-US')}`);
  console.log(`Source Span (S_i) Coverage  : ${report.summary.coveredSourceSpans}/${report.summary.totalSourceSpans} (${report.summary.sourceSpanCoveragePercent}%) | Uncovered: ${report.summary.uncoveredSourceSpans}`);
  console.log(`Cross-References (↗)        : ${report.summary.totalCrossRefs} total | Broken: ${report.summary.brokenCrossRefsCount} | Asymmetric: ${report.summary.asymmetricCrossRefsCount}`);
  console.log(`Image Assets Referenced     : ${report.summary.referencedImageAssetsCount} | Missing Disk: ${report.summary.missingDiskAssetsCount} | Missing Preview: ${report.summary.missingPreviewAssetsCount}`);
  console.log(`Compiled .docx Media Audit  : ${report.summary.docxVolumesVerifiedCount}/10 volumes | Embedded word/media files: ${report.summary.docxMediaTotalFiles} | Errors: ${report.summary.docxMediaErrorsCount}`);
  console.log(`Numeric / Hex / Unit Errors : ${report.summary.numericHexUnitErrorsCount}`);
  console.log(`Lazy Phrases                : ${report.summary.lazyPhrasesCount}`);
  console.log(`Chatty / Teacher-Student    : ${report.summary.chattyToneRemnantsCount}`);
  console.log(`Chat-Ledger Remnants        : ${report.summary.chatLedgerRemnantsCount} (Bakhsh ledgers stripped: ${report.summary.bakhshLedgerBlocksStripped}, anchor coverage: ${report.summary.bakhshLedgerAnchorsCoveragePercent}%)`);
  console.log(`Vol 9 Top-Box Coverage      : ${report.summary.vol9TopBoxCoverage}`);
  console.log(`Vol 10 Valeo J34 Images/VLM : ${report.summary.vol10ValeoJ34ImagesLinked}/10 images | ${report.summary.vol10ValeoJ34VlmBlocks}/10 VLM blocks`);
  console.log('------------------------------------------------------------------------');
  console.log('PER-VOLUME SOURCE SPAN (S_i) & WORD SUMMARY:');
  for (const v of report.perVolumeSpans) {
    const docx = report.assets.docxAudits.find((d) => d.volumeNumber === v.volumeNumber);
    const xrefs = report.crossReferences.byVolumeCounts.find((x) => x.volumeNumber === v.volumeNumber)?.outgoingCount ?? 0;
    console.log(
      `  Vol ${String(v.volumeNumber).padStart(2, '0')} | ch=${String(v.chaptersCount).padStart(2, ' ')} | words=${String(v.wordsCount).padStart(6, ' ')} | S_i=${v.coveredSpans}/${v.totalSpans} (${v.coveragePercent}%) | xrefs=${String(xrefs).padStart(2, ' ')} | docxMedia=${docx?.docxMediaFilesCount ?? 0} (${docx?.passed ? 'OK' : 'FAIL'})`
    );
  }
  console.log('------------------------------------------------------------------------');
  console.log('TRILOGY (VOL 5 / VOL 9 / VOL 10) LOCKS:');
  for (const c of report.trilogyChecks) {
    console.log(`  [${c.passed ? 'PASS' : 'FAIL'}] Vol ${c.volumeNumber} | ${c.key} — ${c.detail}`);
  }

  if (report.hygieneFindings.length > 0) {
    console.log('------------------------------------------------------------------------');
    console.log(`HYGIENE FINDINGS (${report.hygieneFindings.length}):`);
    for (const f of report.hygieneFindings.slice(0, 30)) {
      console.log(`  [${f.category}] Vol ${f.volumeNumber} / ${f.chapterId} (${f.unitId}): "${f.matchedText}" -> ${f.snippet}`);
    }
  }
  if (report.assets.missingOnDisk.length > 0 || report.assets.missingInPreview.length > 0) {
    console.log('------------------------------------------------------------------------');
    console.log('MISSING ASSETS:');
    for (const a of [...report.assets.missingOnDisk, ...report.assets.missingInPreview]) {
      console.log(`  Vol ${a.volumeNumber} / ${a.chapterId} | ${a.token} -> ${a.src} (disk=${a.existsOnDisk}, preview=${a.inPreviewBlocks})`);
    }
  }
  if (report.crossReferences.broken.length > 0 || report.crossReferences.asymmetric.length > 0) {
    console.log('------------------------------------------------------------------------');
    console.log('BROKEN/ASYMMETRIC CROSS-REFS:', {
      broken: report.crossReferences.broken.length,
      asymmetric: report.crossReferences.asymmetric.length,
    });
  }
  console.log('========================================================================');

  if (!report.passed) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[tenVolumeGrandAudit] Fatal error:', err);
  process.exit(1);
});
