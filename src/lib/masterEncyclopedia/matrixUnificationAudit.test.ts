import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_CHAPTER_REDIRECT_MAP,
  CANONICAL_VOLUMES_MAP,
  VOL4_UNIFIED_HISTORY_CHAPTER_IDS,
  resolveCanonicalChapterTarget,
  rewriteCrossReferencesToCanonical,
} from './canonicalMatrixRedirect.ts';
import { runMatrixIntegrityAudit } from './runMatrixIntegrityAudit.ts';

describe('10-Volume Canonical Matrix Unification & Zero-Loss Integrity Audit', () => {
  it('resolves legacy chapter IDs and split anchors deterministically to their single canonical home', () => {
    // Vol 10 -> Vol 5 general remap foundations
    const r4 = resolveCanonicalChapterTarget('vol-master-10-remap-tuning-winols', 'ch-remap-04');
    assert.equal(r4.redirected, true);
    assert.equal(r4.targetVolumeId, 'vol-ref-05-advanced-remap-winols');
    assert.equal(r4.targetChapterId, 'ch-remap-04');

    // Vol 10 -> Vol 1 / 2 / 4 / 9 basic chapters
    assert.equal(
      resolveCanonicalChapterTarget('vol-master-10-remap-tuning-winols', 'ch-remap-01').targetVolumeId,
      'vol-ref-01-engine-mechanics'
    );
    assert.equal(
      resolveCanonicalChapterTarget('vol-master-10-remap-tuning-winols', 'ch-remap-02').targetVolumeId,
      'vol-ref-02-electrical-multiplex'
    );
    assert.equal(
      resolveCanonicalChapterTarget('vol-master-10-remap-tuning-winols', 'ch-remap-03').targetChapterId,
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH1_ECU_HW_AND_TIMELINE
    );
    assert.equal(
      resolveCanonicalChapterTarget('vol-master-10-remap-tuning-winols', 'ch-remap-10').targetChapterId,
      'vol9_l10'
    );

    // Dena turbo melt case -> vol10_l20 #dena-turbo-melt-case
    const dena = resolveCanonicalChapterTarget(
      'vol-master-10-remap-tuning-winols',
      'ch-remap-25-dena-turbo-melt-case'
    );
    assert.equal(dena.redirected, true);
    assert.equal(dena.targetVolumeId, 'vol-master-10-remap-tuning-winols');
    assert.equal(dena.targetChapterId, 'vol10_l20');
    assert.equal(dena.targetAnchorId, 'dena-turbo-melt-case');

    // Split anchor routing: Base Map -> Vol 10 ch-remap-09, Compression -> Vol 1 ch-1
    const baseMap = resolveCanonicalChapterTarget(
      'vol-ref-03-diagnostics-dtc',
      'ch-s5a-mechanical-fuel-basemap',
      's5a:basemap-safe-zone-5-10pct'
    );
    assert.equal(baseMap.targetVolumeId, 'vol-master-10-remap-tuning-winols');
    assert.equal(baseMap.targetChapterId, 'ch-remap-09');

    const comp = resolveCanonicalChapterTarget(
      'vol-ref-03-diagnostics-dtc',
      'ch-s5a-mechanical-fuel-basemap'
    );
    assert.equal(comp.targetVolumeId, 'vol-ref-01-engine-mechanics');
    assert.equal(comp.targetChapterId, 'vol-ref-01-engine-mechanics-ch-3');

    // Split anchor routing: Brick recovery -> Vol 4 ch-6
    const brick = resolveCanonicalChapterTarget(
      'vol-master-10-remap-tuning-winols',
      'ch-s5b-post-remap-crisis-relearn',
      's5b:brick-triage-euro45-boot-mask-rom'
    );
    assert.equal(brick.targetVolumeId, 'vol-ref-04-ecu-fundamentals');
    assert.equal(brick.targetChapterId, VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY);

    // Vol 6 EV -> Vol 8
    const ev14 = resolveCanonicalChapterTarget('vol-ref-06-transmission-chassis-ev', 'ch-ecu14-l14');
    assert.equal(ev14.redirected, true);
    assert.equal(ev14.targetVolumeId, 'vol-ref-08-hybrid-ev');

    // K-Line vs P2P -> Vol 2 Ch 2
    const kline = resolveCanonicalChapterTarget(
      'vol-ref-02-electrical-multiplex',
      'ch-net-03-kline-vs-p2p'
    );
    assert.equal(kline.redirected, true);
    assert.equal(kline.targetChapterId, 'vol-ref-02-electrical-multiplex-ch-2');

    // Cross-ref canonical rewriter deduplicates & strips self-references
    const rewritten = rewriteCrossReferencesToCanonical(
      [
        { targetVolumeId: 'vol-ref-04-ecu-fundamentals', targetChapterId: 'ch-ecu14-l04' },
        { targetVolumeId: 'vol-ref-04-ecu-fundamentals', targetChapterId: 'ch-nb5-bosch-27pt-reference' },
        {
          targetVolumeId: 'vol-ref-04-ecu-fundamentals',
          targetChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH3_BOSCH_LINEAGE,
        },
      ],
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH1_ECU_HW_AND_TIMELINE
    );
    assert.equal(rewritten.length, 1);
    assert.equal(rewritten[0].targetChapterId, VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH3_BOSCH_LINEAGE);
  });

  it('passes the complete 10-volume matrix integrity, zero-loss provenance, A⇄B symmetry, and idempotency audit', async () => {
    const report = await runMatrixIntegrityAudit();

    assert.equal(report.totalVolumes, Object.keys(CANONICAL_VOLUMES_MAP).length);
    assert.equal(report.totalVolumes, 10);
    assert.ok(report.totalWords > 500_000, `Expected full corpus >500k words, got ${report.totalWords}`);
    assert.ok(
      Object.keys(CANONICAL_CHAPTER_REDIRECT_MAP).length >= 30,
      'Expected comprehensive redirectMap coverage'
    );

    assert.deepEqual(report.brokenCrossRefs, [], 'Expected zero broken cross-references');
    assert.deepEqual(report.asymmetricCrossRefs, [], 'Expected 100% A ⇄ B cross-reference symmetry');
    assert.deepEqual(report.brokenRedirects, [], 'Expected zero broken redirect targets');
    assert.deepEqual(report.untrackedLegacyOrigins, [], 'Expected 100% legacy origin provenance coverage');
    assert.deepEqual(report.missingMarkers, [], 'Expected 100% forensic technical marker preservation');
    assert.deepEqual(report.invariantViolations, [], 'Expected zero 10-volume matrix invariant violations');

    assert.equal(report.idempotencySecondRun.volumesSynced, 0);
    assert.equal(report.idempotencySecondRun.unifiedVol4ChaptersBuilt, 0);
    assert.equal(report.idempotencySecondRun.mergedLegacyChaptersRemoved, 0);
    assert.equal(report.idempotencySecondRun.splitsExecuted, 0);
    assert.equal(report.idempotencySecondRun.crossRefsNormalized, 0);
    assert.equal(report.idempotencySecondRun.symmetricBackRefsAdded, 0);
    assert.equal(report.passed, true);
  });
});
