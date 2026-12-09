import assert from 'node:assert/strict';
import test, { after, beforeEach } from 'node:test';
import {
  clearInMemoryMasterEncyclopediaStore,
  setForceInMemoryMasterEncyclopedia,
} from '../../db/masterEncyclopediaRepository.ts';
import { resetCollaborationStoreForTests } from '../../db/collaborationRepository.ts';
import { resetStarterRichIngestorCacheForTests } from '../masterEncyclopedia/starterVolumesRichIngestor.ts';
import { runTenVolumeGrandIntegrityAudit } from '../masterEncyclopedia/tenVolumeGrandAudit.ts';
import { runStrictJudge10VolumePipeline } from './strictJudgePipelineExecutor.ts';
import { TARGET_VOLUME_SEQUENCE } from './volumePipelineEngine.ts';

test.describe('Strict Zero-Hallucination Judge 10-Volume Sequential Pipeline', () => {
  beforeEach(() => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCollaborationStoreForTests();
    resetStarterRichIngestorCacheForTests();
  });

  after(() => {
    setForceInMemoryMasterEncyclopedia(false);
  });

  test('executes strict HITL bridge/diff judging + Stage 4+5 across all 10 volumes (126 canonical chapters) and passes 10-volume grand audit', async () => {
    const { state, telemetry } = await runStrictJudge10VolumePipeline({
      publishToLibrary: true,
    });

    assert.equal(telemetry.volumesProcessed, 10);
    assert.equal(telemetry.totalChaptersVerified, 126);
    assert.ok(
      telemetry.bridgesRejectedCount >= 1,
      `Strict judge should filter out noisy/generic bridges instead of blind approval (got rejected=${telemetry.bridgesRejectedCount})`
    );
    assert.equal(state.volumes.length, 10);

    // Every single volume in exact prerequisite order must be synced & 100% verified
    for (const spec of TARGET_VOLUME_SEQUENCE) {
      const entry = state.volumes.find((v) => v.volumeId === spec.volumeId)!;
      assert.equal(entry.status, 'synced_and_completed');
      assert.equal(entry.hitlApproved, true);
      assert.ok(entry.chapters.length >= 4, `Vol ${spec.volumeNumber} must have >=4 real chapters`);
      assert.equal(
        entry.chapters.filter((c) => c.status === 'verified').length,
        entry.chapters.length,
        `All chapters in Vol ${spec.volumeNumber} must be verified`
      );
      for (const ch of entry.chapters) {
        assert.ok(ch.compiledMasterMarkdown?.includes('[پیش‌نیاز و زبان ساده]'));
        assert.equal(ch.stage5Report?.overallPassed, true);
        assert.equal(ch.stage5Report?.reverseQa?.scorePercent, 100);
        // Zero water-pipe boilerplate cliché
        assert.ok(
          !ch.compiledMasterMarkdown?.includes('جریان آب یک لولهٔ تحت فشار'),
          `Chapter ${ch.chapterId} still contains generic water-pipe boilerplate`
        );
      }
    }

    assert.equal(state.wave1Report?.allVolumesPassedAndSynced, true);
    assert.equal(state.wave2Report?.allVolumesPassedAndSynced, true);
    assert.equal(state.wave3Report?.allVolumesPassedAndSynced, true);

    // Run full Ten-Volume Grand Integrity Audit against live published dual-layer library
    const grandAudit = await runTenVolumeGrandIntegrityAudit({ verifyDocxMedia: false });
    assert.equal(grandAudit.passed, true, `Grand Audit failed: ${JSON.stringify(grandAudit.numericHexUnitFailures)}`);
    assert.equal(grandAudit.summary.sourceSpanCoveragePercent, 100);
    assert.equal(grandAudit.summary.brokenCrossRefsCount, 0);
    assert.equal(grandAudit.summary.asymmetricCrossRefsCount, 0);
    assert.equal(grandAudit.summary.lazyPhrasesCount, 0);
    assert.equal(grandAudit.summary.chattyToneRemnantsCount, 0);
    assert.equal(grandAudit.summary.chatLedgerRemnantsCount, 0);
    assert.equal(grandAudit.summary.vol10ValeoJ34ImagesLinked, 10);
    assert.equal(grandAudit.summary.vol10ValeoJ34VlmBlocks, 10);
  });
});
