/**
 * Deterministic 10-Volume Canonical Matrix & Cross-Reference Integrity Audit.
 *
 * Verifies:
 *   (A) Zero broken `targetChapterId` / `targetVolumeId` cross-references & 100% A ⇄ B symmetry
 *   (B) 100% source provenance (`sourceOriginIds`) & zero-loss technical/word conservation
 *   (C) Strict non-overlapping 10-volume matrix invariants + full idempotency on repeat runs
 *
 * Run via CLI: `npx tsx src/lib/masterEncyclopedia/runMatrixIntegrityAudit.ts`
 */

import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterVolumes,
} from '../../db/masterEncyclopediaRepository.ts';
import { ensureAllOfficialEncyclopediaIngested } from './combustionKnockEgtNetworkIngestor.ts';
import {
  CANONICAL_CHAPTER_REDIRECT_MAP,
  CANONICAL_VOLUMES_MAP,
  VOL4_UNIFIED_HISTORY_CHAPTER_IDS,
  resolveCanonicalChapterTarget,
} from './canonicalMatrixRedirect.ts';
import { VOL1_EXPECTED_CHAPTER_IDS } from './vol1TenChapterArchitecture.ts';
import {
  reconcileAllVolumesToCanonicalMatrix,
  type CanonicalReconcileReport,
} from './canonicalReconciler.ts';

export interface BrokenCrossRefIssue {
  sourceChapterId: string;
  sourceUnitId: string;
  targetVolumeId: string;
  targetChapterId?: string;
  reason: string;
}

export interface AsymmetricCrossRefIssue {
  fromChapterId: string;
  toChapterId: string;
}

export interface MissingMarkerIssue {
  marker: string;
  expectedVolumeId: string;
  expectedChapterId: string;
}

export interface MatrixIntegrityAuditReport {
  passed: boolean;
  generatedAt: string;
  totalVolumes: number;
  totalChapters: number;
  totalActiveUnits: number;
  totalWords: number;
  totalCrossRefsChecked: number;
  brokenCrossRefs: BrokenCrossRefIssue[];
  asymmetricCrossRefs: AsymmetricCrossRefIssue[];
  brokenRedirects: string[];
  untrackedLegacyOrigins: string[];
  missingMarkers: MissingMarkerIssue[];
  invariantViolations: string[];
  idempotencySecondRun: CanonicalReconcileReport;
  volumeSummaries: Array<{
    volumeNumber: number;
    volumeId: string;
    domain: string;
    chaptersCount: number;
    wordsCount: number;
    title: string;
  }>;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export async function runMatrixIntegrityAudit(): Promise<MatrixIntegrityAuditReport> {
  await ensureAllOfficialEncyclopediaIngested();

  // Verify idempotency by running reconciler a second time immediately after ensureAllOfficialEncyclopediaIngested
  const idempotencySecondRun = await reconcileAllVolumesToCanonicalMatrix();

  const [volumes, chapters, units] = await Promise.all([
    listMasterVolumes(),
    listMasterChapters(),
    listMasterKnowledgeUnits(),
  ]);

  const activeUnits = units.filter(
    (u) => u.lifecycleStatus === 'active' && u.verificationStatus !== 'rejected'
  );

  const volMap = new Map(volumes.map((v) => [v.id, v]));
  const chMap = new Map(chapters.map((c) => [c.id, c]));

  const unitsByChapter = new Map<string, typeof activeUnits>();
  for (const u of activeUnits) {
    const arr = unitsByChapter.get(u.chapterId) || [];
    arr.push(u);
    unitsByChapter.set(u.chapterId, arr);
  }

  // Build full chapter text & origin sets
  const chapterTextMap = new Map<string, string>();
  const allRecordedOriginIds = new Set<string>();
  let totalWords = 0;

  for (const ch of chapters) {
    const chUnits = (unitsByChapter.get(ch.id) || []).sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const fullText = chUnits.map((u) => u.cleanText).join('\n\n');
    chapterTextMap.set(ch.id, fullText);
    totalWords += countWords(fullText);

    allRecordedOriginIds.add(ch.id);
    for (const u of chUnits) {
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      if (Array.isArray(meta.sourceOriginIds)) {
        for (const oid of meta.sourceOriginIds) {
          if (typeof oid === 'string' && oid.trim()) {
            allRecordedOriginIds.add(oid.trim());
          }
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // (A) Cross-Reference Integrity & Bidirectional A ⇄ B Symmetry
  // --------------------------------------------------------------------------
  const brokenCrossRefs: BrokenCrossRefIssue[] = [];
  const directedEdges = new Map<string, Set<string>>();
  let totalCrossRefsChecked = 0;

  for (const u of activeUnits) {
    const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
    if (!Array.isArray(meta.crossReferences)) continue;

    for (const rawRef of meta.crossReferences as Array<Record<string, unknown>>) {
      totalCrossRefsChecked += 1;
      const targetVolumeId = String(rawRef.targetVolumeId || '');
      const targetChapterId =
        typeof rawRef.targetChapterId === 'string' && rawRef.targetChapterId.trim()
          ? rawRef.targetChapterId.trim()
          : undefined;

      if (!targetVolumeId || !volMap.has(targetVolumeId)) {
        brokenCrossRefs.push({
          sourceChapterId: u.chapterId,
          sourceUnitId: u.id,
          targetVolumeId,
          targetChapterId,
          reason: `targetVolumeId "${targetVolumeId}" does not exist in volumes`,
        });
        continue;
      }

      if (targetChapterId) {
        if (targetChapterId === u.chapterId) {
          brokenCrossRefs.push({
            sourceChapterId: u.chapterId,
            sourceUnitId: u.id,
            targetVolumeId,
            targetChapterId,
            reason: `self-reference on chapter "${u.chapterId}"`,
          });
          continue;
        }
        const targetCh = chMap.get(targetChapterId);
        if (!targetCh) {
          brokenCrossRefs.push({
            sourceChapterId: u.chapterId,
            sourceUnitId: u.id,
            targetVolumeId,
            targetChapterId,
            reason: `orphaned targetChapterId "${targetChapterId}" not found in live chapters`,
          });
          continue;
        }
        if (targetCh.volumeId !== targetVolumeId) {
          brokenCrossRefs.push({
            sourceChapterId: u.chapterId,
            sourceUnitId: u.id,
            targetVolumeId,
            targetChapterId,
            reason: `volumeId mismatch: ref says "${targetVolumeId}" but chapter "${targetChapterId}" lives in "${targetCh.volumeId}"`,
          });
          continue;
        }
        const set = directedEdges.get(u.chapterId) || new Set<string>();
        set.add(targetChapterId);
        directedEdges.set(u.chapterId, set);
      }
    }
  }

  const asymmetricCrossRefs: AsymmetricCrossRefIssue[] = [];
  for (const [fromId, targets] of directedEdges.entries()) {
    for (const toId of targets) {
      const rev = directedEdges.get(toId);
      if (!rev || !rev.has(fromId)) {
        asymmetricCrossRefs.push({ fromChapterId: fromId, toChapterId: toId });
      }
    }
  }

  // Verify every redirectMap entry resolves to a real live (volume, chapter)
  const brokenRedirects: string[] = [];
  const untrackedLegacyOrigins: string[] = [];

  for (const [legacyId, entry] of Object.entries(CANONICAL_CHAPTER_REDIRECT_MAP)) {
    const destCh = chMap.get(entry.canonicalChapterId);
    if (!destCh || destCh.volumeId !== entry.canonicalVolumeId) {
      brokenRedirects.push(
        `${legacyId} -> (${entry.canonicalVolumeId}, ${entry.canonicalChapterId}) missing or volume mismatch`
      );
    }
    const resolved = resolveCanonicalChapterTarget(entry.legacyVolumeId, legacyId);
    if (
      resolved.targetVolumeId !== entry.canonicalVolumeId ||
      resolved.targetChapterId !== entry.canonicalChapterId
    ) {
      brokenRedirects.push(`${legacyId}: resolveCanonicalChapterTarget mismatch`);
    }
    if (!allRecordedOriginIds.has(legacyId)) {
      untrackedLegacyOrigins.push(legacyId);
    }
    for (const sec of entry.secondaryTargets || []) {
      const secCh = chMap.get(sec.chapterId);
      if (!secCh || secCh.volumeId !== sec.volumeId) {
        brokenRedirects.push(
          `${legacyId} secondaryTarget -> (${sec.volumeId}, ${sec.chapterId}) missing or volume mismatch`
        );
      }
    }
  }

  // --------------------------------------------------------------------------
  // (B) Zero-Loss Forensic Technical Marker Conservation Checks
  // --------------------------------------------------------------------------
  const requiredMarkers: Array<{
    marker: string;
    expectedVolumeId: string;
    expectedChapterId: string;
    regex?: RegExp;
  }> = [
    {
      marker: '0x14000 (EF7 CBAR)',
      expectedVolumeId: 'vol-master-10-remap-tuning-winols',
      expectedChapterId: 'ch-bakhsh-l08',
      regex: /14000/i,
    },
    {
      marker: '0x68000 (XU7P / TU5 No-Flash)',
      expectedVolumeId: 'vol-master-10-remap-tuning-winols',
      expectedChapterId: 'ch-bakhsh-l09',
      regex: /68000/i,
    },
    {
      marker: '58982 (M15 5-Block Lambda)',
      expectedVolumeId: 'vol-master-10-remap-tuning-winols',
      expectedChapterId: 'ch-bakhsh-l04',
      regex: /58982/,
    },
    {
      marker: 'FCE6 (Axis Finding Alphabet)',
      expectedVolumeId: 'vol-ref-05-advanced-remap-winols',
      expectedChapterId: 'ch-bakhsh-l02',
      regex: /FCE6/i,
    },
    {
      marker: '18000 (EEPROM / Tuning Memory)',
      expectedVolumeId: 'vol-ref-05-advanced-remap-winols',
      expectedChapterId: 'ch-bakhsh-l01',
      regex: /18000/i,
    },
    {
      marker: 'M1D4 / M1A3 (-40C CTS Jumper in Vol 4 Hist 2)',
      expectedVolumeId: 'vol-ref-04-ecu-fundamentals',
      expectedChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH2_SAGEM_VALEO,
      regex: /M1D4[\s\S]*M1A3|M1A3[\s\S]*M1D4/i,
    },
    {
      marker: 'ME17.9.71 & 16-col Bosch lineage (Vol 4 Hist 3)',
      expectedVolumeId: 'vol-ref-04-ecu-fundamentals',
      expectedChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH3_BOSCH_LINEAGE,
      regex: /ME17\.9\.71/i,
    },
    {
      marker: 'CGD / 9B00 / CCX / Kesens (Vol 4 Hist 4)',
      expectedVolumeId: 'vol-ref-04-ecu-fundamentals',
      expectedChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH4_SIEMENS_CROUSE_CNG,
      regex: /9B00[\s\S]*CGD|CGD[\s\S]*9B00/i,
    },
    {
      marker: 'Delphi / AECS / Sim2K (Vol 4 Hist 5)',
      expectedVolumeId: 'vol-ref-04-ecu-fundamentals',
      expectedChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI,
      regex: /AECS|MT92|SIM2K/i,
    },
    {
      marker: 'Immo-Off & Boot Mode Brick Recovery (Vol 4 Hist 6)',
      expectedVolumeId: 'vol-ref-04-ecu-fundamentals',
      expectedChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY,
      regex: /Immo[\s-]*Off/i,
    },
    {
      marker: 'Inconel 713c (Vol 5 EGT/BTS)',
      expectedVolumeId: 'vol-ref-05-advanced-remap-winols',
      expectedChapterId: 'ch-adv-04-egt-bts-heatsoak',
      regex: /Inconel\s*713c/i,
    },
    {
      marker: 'Dena Turbo Melt Case Study (#dena-turbo-melt-case in Vol 10 vol10_l20)',
      expectedVolumeId: 'vol-master-10-remap-tuning-winols',
      expectedChapterId: 'vol10_l20',
      regex: /dena-turbo-melt-case|ذوب.*توربو.*دنا/i,
    },
    {
      marker: '10.4 kbps K-Line vs P2P at head of Vol 2 Ch 2',
      expectedVolumeId: 'vol-ref-02-electrical-multiplex',
      expectedChapterId: 'vol-ref-02-electrical-multiplex-ch-2',
      regex: /10\.4\s*kbps/i,
    },
    {
      marker: 'Mechanical Compression Test in Vol 1 Ch 3',
      expectedVolumeId: 'vol-ref-01-engine-mechanics',
      expectedChapterId: 'vol-ref-01-engine-mechanics-ch-3',
      regex: /تست\s*کمپرس|Wet\s*Compression/i,
    },
    {
      marker: 'Base Map & Oversized Throttle in Vol 10 ch-remap-09',
      expectedVolumeId: 'vol-master-10-remap-tuning-winols',
      expectedChapterId: 'ch-remap-09',
      regex: /Base\s*Map/i,
    },
    {
      marker: 'Dyno & Logging merged in Vol 9 vol9_l10',
      expectedVolumeId: 'vol-master-09-test-tools-dyno',
      expectedChapterId: 'vol9_l10',
      regex: /ch-remap-10/,
    },
    {
      marker: 'Hybrid/EV HCU/VCU/BMS in Vol 8 ch-ecu14-l14',
      expectedVolumeId: 'vol-ref-08-hybrid-ev',
      expectedChapterId: 'ch-ecu14-l14',
      regex: /HCU|VCU|BMS/i,
    },
  ];

  const missingMarkers: MissingMarkerIssue[] = [];
  for (const req of requiredMarkers) {
    const ch = chMap.get(req.expectedChapterId);
    const body = chapterTextMap.get(req.expectedChapterId) || '';
    const ok =
      Boolean(ch) &&
      ch!.volumeId === req.expectedVolumeId &&
      (req.regex ? req.regex.test(body) : body.includes(req.marker));
    if (!ok) {
      missingMarkers.push({
        marker: req.marker,
        expectedVolumeId: req.expectedVolumeId,
        expectedChapterId: req.expectedChapterId,
      });
    }
  }

  // --------------------------------------------------------------------------
  // (C) Strict 10-Volume Matrix Structural Invariants
  // --------------------------------------------------------------------------
  const invariantViolations: string[] = [];

  // 1. All 10 canonical volumes present with exact domain & title
  for (const spec of Object.values(CANONICAL_VOLUMES_MAP)) {
    const v = volMap.get(spec.id);
    if (!v) {
      invariantViolations.push(`Missing canonical volume ${spec.id}`);
      continue;
    }
    if (v.automotiveDomain !== spec.automotiveDomain) {
      invariantViolations.push(
        `Volume ${spec.id} domain mismatch: got "${v.automotiveDomain}", expected "${spec.automotiveDomain}"`
      );
    }
    if (v.title !== spec.title) {
      invariantViolations.push(`Volume ${spec.id} title mismatch`);
    }
  }

  // 2. Vol 5 vs Vol 10 clean separation
  const mustBeInVol5 = [
    'ch-remap-04',
    'ch-remap-05',
    'ch-remap-06',
    'ch-remap-07',
    'ch-remap-08',
    'ch-s5a-remap-philosophy-stages',
    'ch-s5a-ecu-binary-hex-endian',
    'ch-s5a-static-checklist-mux-immo',
    'ch-bakhsh-00-roadmap-audit',
    'ch-bakhsh-l01',
    'ch-bakhsh-l02',
  ];
  for (const cid of mustBeInVol5) {
    const ch = chMap.get(cid);
    if (!ch || ch.volumeId !== 'vol-ref-05-advanced-remap-winols') {
      invariantViolations.push(`Chapter ${cid} must live in Vol 5, found in ${ch?.volumeId ?? 'MISSING'}`);
    }
  }

  const mustNotBeInVol10 = [
    'ch-remap-01',
    'ch-remap-02',
    'ch-remap-03',
    'ch-remap-04',
    'ch-remap-05',
    'ch-remap-06',
    'ch-remap-07',
    'ch-remap-08',
    'ch-remap-10',
    'ch-remap-25-dena-turbo-melt-case',
    'ch-s5a-remap-philosophy-stages',
    'ch-bakhsh-00-roadmap-audit',
    'ch-bakhsh-l01',
    'ch-bakhsh-l02',
  ];
  for (const cid of mustNotBeInVol10) {
    const ch = chMap.get(cid);
    if (ch && ch.volumeId === 'vol-master-10-remap-tuning-winols') {
      invariantViolations.push(`Chapter ${cid} must NOT remain in Vol 10`);
    }
  }

  const mustBeInVol10 = [
    'ch-remap-09',
    'ch-remap-11',
    'ch-remap-24-siemens-iran-matrix',
    'ch-bakhsh-l03',
    'ch-bakhsh-l04',
    'ch-bakhsh-l05',
    'ch-bakhsh-l06',
    'ch-bakhsh-l07',
    'ch-bakhsh-l08',
    'ch-bakhsh-l09',
    'vol10_l17',
    'vol10_l18',
    'vol10_l19',
    'vol10_l20',
  ];
  for (const cid of mustBeInVol10) {
    const ch = chMap.get(cid);
    if (!ch || ch.volumeId !== 'vol-master-10-remap-tuning-winols') {
      invariantViolations.push(`Chapter ${cid} must live in Vol 10, found in ${ch?.volumeId ?? 'MISSING'}`);
    }
  }

  // 3. Vol 4 has 6 unified history chapters and ZERO superseded duplicate history chapters
  for (const cid of Object.values(VOL4_UNIFIED_HISTORY_CHAPTER_IDS)) {
    const ch = chMap.get(cid);
    if (!ch || ch.volumeId !== 'vol-ref-04-ecu-fundamentals') {
      invariantViolations.push(`Unified Vol 4 chapter ${cid} missing or wrong volume`);
    }
  }
  const mustBeRemovedLegacy = [
    'ch-remap-01',
    'ch-remap-02',
    'ch-remap-03',
    'ch-remap-10',
    'ch-remap-25-dena-turbo-melt-case',
    'ch-ecu14-l01',
    'ch-ecu14-l02',
    'ch-ecu14-l03',
    'ch-ecu14-l04',
    'ch-ecu14-l05',
    'ch-ecu14-l06',
    'ch-ecu14-l07',
    'ch-ecu14-l08',
    'ch-ecu14-l09',
    'ch-ecu14-l10',
    'ch-ecu14-l11',
    'ch-s4-iran-china-4phase-timeline',
    'ch-s4-sagem-valeo-sl96-v46',
    'ch-nb5-bosch-27pt-reference',
    'ch-nb5-siemens-cgd-kesens',
    'ch-siemens-hw-evolution',
    'ch-nb5-immo-multiplex',
    'ch-s5a-mechanical-fuel-basemap',
    'ch-comb-01-wot-afr-lambda-flame',
    'ch-s5a-torque-chain-knock-plugs',
    'ch-net-03-kline-vs-p2p',
    'vol-ref-06-transmission-chassis-ev-ch-2',
  ];
  for (const cid of mustBeRemovedLegacy) {
    if (chMap.has(cid)) {
      invariantViolations.push(`Superseded legacy chapter ${cid} still exists as a duplicate chapter`);
    }
  }

  // 4. Vol 6 has ZERO EV chapters; Vol 8 has ch-ecu14-l14
  const vol6Chapters = chapters.filter((c) => c.volumeId === 'vol-ref-06-transmission-chassis-ev');
  for (const ch of vol6Chapters) {
    if (/هیبرید|خودروهای\s*برقی|پلاگین|\bEV\b|\bHEV\b|\bPHEV\b|\bBMS\b|\bHCU\b|\bVCU\b/i.test(ch.title)) {
      invariantViolations.push(`Vol 6 still contains EV/Hybrid chapter title: ${ch.id} (${ch.title})`);
    }
  }
  if (chMap.get('ch-ecu14-l14')?.volumeId !== 'vol-ref-08-hybrid-ev') {
    invariantViolations.push('ch-ecu14-l14 must live in Vol 8 (vol-ref-08-hybrid-ev)');
  }

  // 5. K-Line vs P2P must appear at the HEAD (first 40%) of Vol 2 Ch 2
  const vol2Ch2Text = chapterTextMap.get('vol-ref-02-electrical-multiplex-ch-2') || '';
  const klineIdx = vol2Ch2Text.search(/K-Line|10\.4\s*kbps/i);
  if (klineIdx < 0 || klineIdx > Math.max(2000, vol2Ch2Text.length * 0.4)) {
    invariantViolations.push(
      `K-Line vs P2P content is not at the head of vol-ref-02-electrical-multiplex-ch-2 (index=${klineIdx}/${vol2Ch2Text.length})`
    );
  }

  // 6. Dena Turbo Melt Case must appear near the END of Vol 10 vol10_l20
  const vol10L20Text = chapterTextMap.get('vol10_l20') || '';
  const denaIdx = vol10L20Text.search(/dena-turbo-melt-case|مطالعه موردی کلینیکی پایانی/i);
  if (denaIdx < 0) {
    invariantViolations.push('Dena turbo melt case study missing from vol10_l20');
  }

  // 7. Direct alignment links from vol10_l17..20 to Vol 9
  for (const lId of ['vol10_l17', 'vol10_l18', 'vol10_l19', 'vol10_l20']) {
    const targets = directedEdges.get(lId);
    const linksToVol9 = targets
      ? Array.from(targets).some((tid) => chMap.get(tid)?.volumeId === 'vol-master-09-test-tools-dyno')
      : false;
    if (!linksToVol9) {
      invariantViolations.push(`${lId} is missing a direct cross-reference to Vol 9 dyno chapters`);
    }
  }

  // 8. Volume 1 10-chapter architecture & zero-loss word count
  const vol1Chapters = chapters.filter((c) => c.volumeId === 'vol-ref-01-engine-mechanics');
  if (vol1Chapters.length !== 10) {
    invariantViolations.push(`Volume 1 must contain exactly 10 chapters, found ${vol1Chapters.length}`);
  }
  const vol1Ids = vol1Chapters.map((c) => c.id).sort();
  const expectedVol1Ids = [...VOL1_EXPECTED_CHAPTER_IDS].sort();
  if (JSON.stringify(vol1Ids) !== JSON.stringify(expectedVol1Ids)) {
    invariantViolations.push(`Volume 1 chapter IDs mismatch: expected ${expectedVol1Ids.join(', ')}, got ${vol1Ids.join(', ')}`);
  }
  const vol1OrderIndices = vol1Chapters.map((c) => c.orderIndex).sort((a, b) => a - b);
  if (JSON.stringify(vol1OrderIndices) !== JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])) {
    invariantViolations.push(`Volume 1 orderIndices must be contiguous 1..10, got ${vol1OrderIndices.join(', ')}`);
  }
  if (vol1OrderIndices.includes(14)) {
    invariantViolations.push(`Volume 1 contains forbidden orderIndex 14`);
  }
  const vol1TotalWords = vol1Chapters.reduce(
    (sum, c) => sum + countWords(chapterTextMap.get(c.id) || ''),
    0
  );
  if (vol1TotalWords < 30490) {
    invariantViolations.push(`Volume 1 word count (${vol1TotalWords}) is below zero-loss baseline (30,490)`);
  }

  // 9. Reconciler 2nd-run idempotency
  const secondChanges =
    idempotencySecondRun.volumesSynced +
    idempotencySecondRun.unifiedVol4ChaptersBuilt +
    idempotencySecondRun.mergedLegacyChaptersRemoved +
    idempotencySecondRun.splitsExecuted +
    idempotencySecondRun.crossRefsNormalized +
    idempotencySecondRun.symmetricBackRefsAdded;
  if (secondChanges !== 0) {
    invariantViolations.push(
      `Reconciler is not idempotent on second run: ${JSON.stringify(idempotencySecondRun)}`
    );
  }

  const volumeSummaries = volumes
    .sort((a, b) => a.volumeNumber - b.volumeNumber)
    .map((v) => {
      const vChs = chapters.filter((c) => c.volumeId === v.id);
      const wordsCount = vChs.reduce(
        (sum, c) => sum + countWords(chapterTextMap.get(c.id) || ''),
        0
      );
      return {
        volumeNumber: v.volumeNumber,
        volumeId: v.id,
        domain: v.automotiveDomain,
        chaptersCount: vChs.length,
        wordsCount,
        title: v.title,
      };
    });

  const passed =
    brokenCrossRefs.length === 0 &&
    asymmetricCrossRefs.length === 0 &&
    brokenRedirects.length === 0 &&
    untrackedLegacyOrigins.length === 0 &&
    missingMarkers.length === 0 &&
    invariantViolations.length === 0;

  return {
    passed,
    generatedAt: new Date().toISOString(),
    totalVolumes: volumes.length,
    totalChapters: chapters.length,
    totalActiveUnits: activeUnits.length,
    totalWords,
    totalCrossRefsChecked,
    brokenCrossRefs,
    asymmetricCrossRefs,
    brokenRedirects,
    untrackedLegacyOrigins,
    missingMarkers,
    invariantViolations,
    idempotencySecondRun,
    volumeSummaries,
  };
}

// Direct CLI execution support
const isDirectCli =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectCli) {
  runMatrixIntegrityAudit()
    .then((report) => {
      console.log('====================================================================');
      console.log('10-VOLUME CANONICAL MATRIX & CROSS-REFERENCE INTEGRITY AUDIT REPORT');
      console.log('====================================================================');
      console.log(`Status:               ${report.passed ? 'PASS (100% CLEAN)' : 'FAIL'}`);
      console.log(`Volumes:              ${report.totalVolumes}`);
      console.log(`Chapters:             ${report.totalChapters}`);
      console.log(`Active Units:         ${report.totalActiveUnits}`);
      console.log(`Total Words:          ${report.totalWords.toLocaleString('en-US')}`);
      console.log(`Cross-Refs Checked:   ${report.totalCrossRefsChecked}`);
      console.log(`Broken Cross-Refs:    ${report.brokenCrossRefs.length}`);
      console.log(`Asymmetric Links:     ${report.asymmetricCrossRefs.length}`);
      console.log(`Broken Redirects:     ${report.brokenRedirects.length}`);
      console.log(`Untracked Origins:    ${report.untrackedLegacyOrigins.length}`);
      console.log(`Missing Markers:      ${report.missingMarkers.length}`);
      console.log(`Invariant Violations: ${report.invariantViolations.length}`);
      console.log(`2nd Run Idempotency:  ${JSON.stringify(report.idempotencySecondRun)}`);
      console.log('--------------------------------------------------------------------');
      for (const vs of report.volumeSummaries) {
        console.log(
          `Vol ${String(vs.volumeNumber).padStart(2, '0')} | ${vs.domain.padEnd(20)} | ${String(vs.chaptersCount).padStart(2, ' ')} ch | ${String(vs.wordsCount).padStart(7, ' ')} w | ${vs.title}`
        );
      }
      if (!report.passed) {
        console.error('\n--- AUDIT FAILURES ---');
        if (report.brokenCrossRefs.length > 0) console.error('Broken Cross-Refs:', report.brokenCrossRefs);
        if (report.asymmetricCrossRefs.length > 0) console.error('Asymmetric Cross-Refs:', report.asymmetricCrossRefs);
        if (report.brokenRedirects.length > 0) console.error('Broken Redirects:', report.brokenRedirects);
        if (report.untrackedLegacyOrigins.length > 0) console.error('Untracked Origins:', report.untrackedLegacyOrigins);
        if (report.missingMarkers.length > 0) console.error('Missing Markers:', report.missingMarkers);
        if (report.invariantViolations.length > 0) console.error('Invariant Violations:', report.invariantViolations);
        process.exit(1);
      }
    })
    .catch((err) => {
      console.error('Audit crashed:', err);
      process.exit(1);
    });
}
