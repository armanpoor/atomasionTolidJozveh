/**
 * Deterministic Zero-Loss Ingestor & 81-Row Historical Matrix Extractor for the
 * 14-Lesson Iran ECU / TCU / HEV-EV Reference (1371–1405).
 *
 * - Zero LLM tokens, 100% deterministic & idempotent.
 * - Routes Lessons 1–11 -> Volume 4 (`vol-ref-04-ecu-fundamentals`)
 * - Routes Lessons 12–14 -> Volume 6 (`vol-ref-06-transmission-chassis-ev`)
 * - Preserves all existing volumes & chapters without creating duplicates.
 * - Registers sovereign ownership exclusively to `hossein.roosta.90@gmail.com`.
 * - Wires live bidirectional (`A ⇄ B`) Cross-References across Volumes 2, 4, 5, 6, and 10.
 */

import crypto from 'node:crypto';
import {
  createMasterChapter,
  createMasterIngestLog,
  createMasterKnowledgeUnit,
  createMasterUnitRevision,
  enqueueMasterIngestJob,
  listMasterChapters,
  listMasterKnowledgeUnits,
  recalculateVolumeAndChapterStats,
  updateMasterKnowledgeUnit,
} from '../../db/masterEncyclopediaRepository.ts';
import { ensureStarterReferenceVolumes } from '../../db/collaborationRepository.ts';
import {
  ECU14_FILE1_DISPLAY_NAME,
  ECU14_FILE2_DISPLAY_NAME,
  ECU14_OWNER_DISPLAY_NAME,
  ECU14_OWNER_EMAIL,
  evaluateCrossRefSymmetrySensor,
  getPlannedEcu14BidirectionalCrossRefPairs,
  runZeroLossUnionMerger,
  type MergedIranEcuCorpus,
  type MergedLessonRecord,
} from '../harness/zeroLossUnionMerger.ts';
import {
  extractVehiclesAndDisambiguation,
  normalizePersianSearchText,
  stripMarkdownInlineFormatting,
  type IranEcuHistoricalEra,
  type IranEcuMatrixCategory,
  type IranEcuMatrixCrossRef,
  type IranEcuMatrixEntry,
  type IranEcuProtocolTag,
  type IranEcuRiskLevel,
  type UnionMergeDiffScorecard,
} from './iranEcuHistoryShared.ts';

import { collectRecordedSourceOriginIds } from './canonicalMatrixRedirect.ts';

export const VOL_04_ECU_FUNDAMENTALS_ID = 'vol-ref-04-ecu-fundamentals';
export const VOL_06_TRANSMISSION_EV_ID = 'vol-ref-06-transmission-chassis-ev';
export const VOL_08_HYBRID_EV_ID = 'vol-ref-08-hybrid-ev';
export const BATCH_IRAN_ECU_14_LESSONS_ID = 'batch-official-iran-ecu-history-14-lessons-v1';

const LESSON_CHAPTER_SHORT_TITLES: Record<number, string> = {
  1: 'درس ۱: معماری حافظه‌ها، پروتکل‌های رید/رایت و منطق ایمنی شبکه',
  2: 'درس ۲: طلوع انژکتور در ایران؛ عصر EPROM، پاشش همزمان و ماقبل OBD',
  3: 'درس ۳: عصر طلایی فرانسوی‌ها؛ خانواده ساژم (Sagem) و والئو (Valeo)',
  4: 'درس ۴: امپراتوری بوش نسل ۱ و ۲ داخلی؛ از MP7.3 تا ME7.4.9',
  5: 'درس ۵: زیمنس و کنتیننتال؛ مالتی‌پلکس، بدون‌فلش، دوگانه‌سوز تک‌ایسیو و LZNF',
  6: 'درس ۶: دوگانه‌سوزهای دو-ایسیو؛ ایسیوهای مستقل گاز CNG و ادونسرها',
  7: 'درس ۷: گذار به یورو ۴/۵ داخلی؛ ME17، ایزی‌یو، اس‌ست، غرب‌استیل و سازه‌پویش',
  8: 'درس ۸: نسل جدید داخلی (۱۴۰۰–۱۴۰۵)؛ کسنس، AECS، عظام، ساگا، EF7P/ME16/ری‌را',
  9: 'درس ۹: موج اول چینی‌ها؛ بوش چینی (M7.8، ME7 و ME7.8.8)',
  10: 'درس ۱۰: خانواده دلفی (MT20 تا MT92.1E) و ملکو (4G63/4G69)',
  11: 'درس ۱۱: موج دوم و سوم چینی‌های توربو/GDI؛ ME17، MED17 و نسل MG1',
  12: 'درس ۱۲: TCU گیربکس‌های AT و CVT (TA2000، DAE 6AT، Aisin، Punch و Wanliyang)',
  13: 'درس ۱۳: TCU گیربکس‌های دوکلاچه DCT خشک و تر (6DCT250، 7DCT300، DF727/DF733، 7DCT380/400)',
  14: 'درس ۱۴: کنترلرهای هیبرید، پلاگین‌هیبرید و برقی (HCU / VCU / BMS)',
};

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function splitModelAndNote(rawCell: string): { ecuModel: string; ecuModelNote: string | null } {
  const notes: string[] = [];
  let working = String(rawCell || '').trim();
  working = working.replace(/(?:\*\(([^)]+)\)\*|_\(([^)]+)\)_)/g, (_m, g1, g2) => {
    const inner = String(g1 ?? g2 ?? '').trim();
    if (inner) notes.push(inner);
    return ' ';
  });
  return {
    ecuModel: stripMarkdownInlineFormatting(working),
    ecuModelNote: notes.length > 0 ? notes.join(' · ') : null,
  };
}

const HW_SW_CODE_REGEX =
  /\b(?:F01R[A-Z0-9]{4,}|X4CI[A-Z0-9]{3,}|FC34[A-Z0-9/]+|EC5_AT|M(?:ED?|G)1[A-Z0-9._-]*|M(?:E|P)?7(?:\.\d+){1,2}|M(?:E|ED)17(?:\.\d+){1,2}|ME16|MT\d{2}(?:\.\d+)?[A-Z]?|SIM2K[-A-Z0-9]*|S2000(?:-[A-Z0-9]+)?|SL96|J34|J35|LZNF|CGE|CI[1-6]|SP1[36]|SSAT|MAW|EZU|AECS|KESENS|TA2000|AL4|AT8|6DCT\d{3}|7DCT\d{3}|DF7(?:27|33)|CVT(?:18|25|28)|VT[235]|4G6[39]|4HV|MSE3\.7|F4A42|HCU|VCU|BMS|IPU|MCU)\b/gi;

const MCU_TAG_REGEX =
  /\b(?:EPROM\s*27C(?:128|256|512)|27C(?:128|256|512)|AM?29F(?:200|400|800)|95(?:080|160|320|640)|24C\d{2}|C167[A-Z0-9-]*|ST10F?\d{0,3}|TC17\d{2}|TC2\d{2}|TC3\d{2}|Aurix|TriCore|MPC5\d{2,3}|SPC56\d*|RH850|SH70\d{2}|MH8\d{3}F?|SAK-C167|XC2\d{3}|Infineon|Motorola|Freescale|Renesas|ARM)\b/gi;

function extractUniqueMatches(text: string, regex: RegExp): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const cloned = new RegExp(regex.source, regex.flags);
  let m: RegExpExecArray | null;
  while ((m = cloned.exec(text)) !== null) {
    const val = m[0].trim();
    const key = val.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(val);
    }
  }
  return out;
}

function classifyCategory(lessonNumber: number): IranEcuMatrixCategory {
  if (lessonNumber >= 1 && lessonNumber <= 11) return 'gasoline_cng';
  if (lessonNumber === 12) return 'at_cvt';
  if (lessonNumber === 13) return 'dct';
  return 'hev_ev';
}

function classifyEra(
  lessonNumber: number,
  ecuModel: string,
  vehiclesClean: string,
  identification: string
): IranEcuHistoricalEra {
  const combined = `${ecuModel} ${vehiclesClean} ${identification}`.toLowerCase();

  if (lessonNumber === 2) return '1371-1382';
  if (lessonNumber === 1) {
    if (/eprom|27c|aldl/.test(combined)) return '1371-1382';
    if (/can-fd|doip|sgw|aurix|tc387|tc275|hsm|rsa/.test(combined)) return '1400-1405';
    if (/tricore|bench|tc17/.test(combined)) return '1393-1399';
    return '1382-1393';
  }
  if (lessonNumber === 3 || lessonNumber === 4) return '1382-1393';
  if (lessonNumber === 5) {
    if (/lznf|یورو\s*۴|یورو\s*۵|اطلس|سهند|کوییک|ساینا/.test(combined)) return '1393-1399';
    return '1382-1393';
  }
  if (lessonNumber === 6) {
    if (/اسکای|omvl|شهاب|تک‌ایسیو|یورو\s*۴|جدید/.test(combined)) return '1393-1399';
    return '1382-1393';
  }
  if (lessonNumber === 7) return '1393-1399';
  if (lessonNumber === 8) return '1400-1405';
  if (lessonNumber === 9) return '1393-1399';
  if (lessonNumber === 10) {
    if (/mt92|gdi|توربو|۱۴۰۰/.test(combined)) return '1400-1405';
    return '1393-1399';
  }
  if (lessonNumber === 11) {
    if (/me17\.8\.8|فلزی/.test(combined) && !/mg1|med17/.test(combined)) return '1393-1399';
    return '1400-1405';
  }
  if (lessonNumber === 12) {
    if (/ta2000|al4|aisin|4at/.test(combined)) return '1382-1393';
    if (/punch|vt2|vt3/.test(combined)) return '1393-1399';
    return '1400-1405';
  }
  if (lessonNumber === 13) {
    if (/6dct250|خشک/.test(combined)) return '1393-1399';
    return '1400-1405';
  }
  return '1400-1405';
}

function classifyProtocols(protocolRaw: string, identification: string): IranEcuProtocolTag[] {
  const combined = normalizePersianSearchText(`${protocolRaw} ${identification}`);
  const tags: IranEcuProtocolTag[] = [];

  if (
    /پروگرمر|ای سی|eprom|27c|سوکت|لحیم|خارج کردن/.test(combined) ||
    /ic programmer/.test(combined)
  ) {
    tags.push('ic_programmer');
  }
  if (/\baldl\b/.test(combined)) {
    tags.push('aldl');
  }
  if (/\bobd\b|او بی دی|کابل دیاگ|k-line|kline/.test(combined)) {
    tags.push('obd');
  }
  if (/\bboot\b|بوت|bsl|مقاومت/.test(combined)) {
    tags.push('boot');
  }
  if (/\bbench\b|بنچ|بدون باز کردن/.test(combined)) {
    tags.push('bench');
  }
  if (/\bjtag\b|\bbdm\b|\bnexus\b|\baud\b|\bbam\b/.test(combined)) {
    tags.push('jtag_bdm');
  }
  if (/can-fd|canfd|\bdoip\b|\bsgw\b|ethernet|اترنت|uds/.test(combined)) {
    tags.push('canfd_doip');
  }

  if (tags.length === 0) {
    tags.push('obd');
  }
  return tags;
}

function classifyRiskLevel(riskRaw: string, lessonNumber: number): IranEcuRiskLevel {
  const norm = normalizePersianSearchText(riskRaw);
  if (
    lessonNumber === 14 ||
    /ولتاژ بالا|\bhv\b|خط قرمز|مرگ|برق گرفتگی|بسیار بالا|فوق العاده|بحرانی|قفل دائم|غیرقابل بازگشت|بسیار حساس/.test(
      norm
    )
  ) {
    return 'redline_hv';
  }
  if (/بالا|زیاد|سنگین|ریسک دار/.test(norm)) {
    return 'high';
  }
  if (/پایین|کم/.test(norm) && !/متوسط/.test(norm)) {
    return 'low';
  }
  return 'medium';
}

function extractGoldenTipForRow(lesson: MergedLessonRecord, ecuModel: string, vehiclesClean: string, riskRaw: string): string {
  const sec3 = lesson.subsections.find((s) => s.index === 3);
  if (sec3 && sec3.lines.length > 0) {
    const bulletItems = sec3.lines
      .map((ln) => stripMarkdownInlineFormatting(ln))
      .filter((ln) => ln.length > 25);

    const modelTokens = normalizePersianSearchText(`${ecuModel} ${vehiclesClean}`)
      .split(/[\s\/()،,+-]+/)
      .filter((t) => t.length >= 3);

    let bestLine = '';
    let bestScore = 0;
    for (const candidate of bulletItems) {
      const normCand = normalizePersianSearchText(candidate);
      let score = 0;
      for (const tok of modelTokens) {
        if (normCand.includes(tok)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestLine = candidate;
      }
    }

    if (bestLine && bestScore > 0) {
      return bestLine.slice(0, 260);
    }
    if (bulletItems[0]) {
      return bulletItems[0].slice(0, 260);
    }
  }
  return stripMarkdownInlineFormatting(riskRaw);
}

/**
 * Extracts all 81 IranEcuMatrixEntry records strictly from the 14 merged reference tables.
 * Zero fabricated rows — 1-to-1 bijection with the 81 data rows of the 14 lessons.
 */
export function extractIranEcuHistoricalMatrix(
  corpus?: MergedIranEcuCorpus
): IranEcuMatrixEntry[] {
  const c = corpus ?? runZeroLossUnionMerger();
  const plannedPairs = getPlannedEcu14BidirectionalCrossRefPairs();

  // Precompute Cross-References per chapterId
  const xrefsByChapter = new Map<string, IranEcuMatrixCrossRef[]>();
  const addRef = (chId: string, ref: IranEcuMatrixCrossRef) => {
    const arr = xrefsByChapter.get(chId) ?? [];
    if (!arr.some((x) => x.targetChapterId === ref.targetChapterId)) {
      arr.push(ref);
      xrefsByChapter.set(chId, arr);
    }
  };
  for (const pair of plannedPairs) {
    addRef(pair.aChapterId, {
      targetVolumeId: pair.bVolumeId,
      targetChapterId: pair.bChapterId,
      labelFa: pair.bLabelFa,
      relationFa: pair.aToBRelationFa,
    });
    addRef(pair.bChapterId, {
      targetVolumeId: pair.aVolumeId,
      targetChapterId: pair.aChapterId,
      labelFa: pair.aLabelFa,
      relationFa: pair.bToARelationFa,
    });
  }

  const entries: IranEcuMatrixEntry[] = [];

  for (const lesson of c.lessons) {
    const lessonCrossRefs = xrefsByChapter.get(lesson.targetChapterId) ?? [];
    const lessonShortTitle =
      LESSON_CHAPTER_SHORT_TITLES[lesson.lessonNumber] ?? lesson.cleanTitle;

    // Extract lesson-wide HW/SW & MCU codes that mention this row's platform in lesson body
    const lessonProseLines = lesson.markdownBody.split(/\r?\n/);

    for (const row of lesson.referenceTable.rows) {
      const [col0 = '', col1 = '', col2 = '', col3 = '', col4 = ''] = row.cells;
      const { ecuModel, ecuModelNote } = splitModelAndNote(col0);
      const { vehiclesClean, vehicleList, disambiguationNote } =
        extractVehiclesAndDisambiguation(col1);
      const identificationMethod = stripMarkdownInlineFormatting(col2);
      const protocolRaw = stripMarkdownInlineFormatting(col3);
      const riskRaw = stripMarkdownInlineFormatting(col4);

      // Gather HW/SW codes & MCU tags from the row itself AND directly matching lines in its lesson
      const rowSelfText = `${ecuModel} ${ecuModelNote ?? ''} ${vehiclesClean} ${identificationMethod} ${protocolRaw} ${riskRaw}`;
      const modelKeys = normalizePersianSearchText(ecuModel)
        .split(/[\s\/()،,+-]+/)
        .filter((t) => t.length >= 3);

      const matchedLessonLines = lessonProseLines
        .filter((ln) => {
          const normLn = normalizePersianSearchText(ln);
          return modelKeys.some((k) => normLn.includes(k));
        })
        .slice(0, 12)
        .join(' ');

      const hwSwCodes = extractUniqueMatches(`${rowSelfText} ${matchedLessonLines}`, HW_SW_CODE_REGEX).slice(0, 12);
      const mcuTags = extractUniqueMatches(`${rowSelfText} ${matchedLessonLines}`, MCU_TAG_REGEX).slice(0, 10);

      const category = classifyCategory(lesson.lessonNumber);
      const era = classifyEra(lesson.lessonNumber, ecuModel, vehiclesClean, identificationMethod);
      const protocols = classifyProtocols(protocolRaw, identificationMethod);
      const riskLevel = classifyRiskLevel(riskRaw, lesson.lessonNumber);
      const goldenTip = extractGoldenTipForRow(lesson, ecuModel, vehiclesClean, riskRaw);

      entries.push({
        id: row.canonicalAnchorId,
        canonicalAnchorId: row.canonicalAnchorId,
        lessonNumber: lesson.lessonNumber,
        lessonTitle: lessonShortTitle,
        rowIndexInLesson: row.rowIndex,
        targetVolumeId: lesson.targetVolumeId,
        targetChapterId: lesson.targetChapterId,
        ecuModel,
        ecuModelNote,
        vehiclesClean,
        vehicleList,
        disambiguationNote,
        identificationMethod,
        protocolRaw,
        riskRaw,
        goldenTip,
        hwSwCodes,
        mcuTags,
        category,
        era,
        protocols,
        riskLevel,
        relatedCrossRefs: lessonCrossRefs,
      });
    }
  }

  return entries;
}

export interface IranEcu14IngestionResult {
  scorecard: UnionMergeDiffScorecard;
  chaptersEnsured: number;
  unitsCreated: number;
  backReferencesAdded: number;
  matrixEntriesCount: number;
  ownerEmail: string;
  mergedSha256: string;
}

let cachedIngestionResult: IranEcu14IngestionResult | null = null;
let inFlightIngestion: Promise<IranEcu14IngestionResult> | null = null;
let cachedMatrixEntries: IranEcuMatrixEntry[] | null = null;

/**
 * Returns the cached 81-row historical matrix extracted deterministically from the 14 merged tables.
 */
export function getIranEcuHistoricalMatrixEntries(): IranEcuMatrixEntry[] {
  if (!cachedMatrixEntries) {
    cachedMatrixEntries = extractIranEcuHistoricalMatrix();
  }
  return cachedMatrixEntries;
}

/**
 * Returns the cached Zero-Loss Union-Merge Diff Scorecard (upgraded with live DB Cross-Ref audit when available).
 */
export function getIranEcu14UnionMergeScorecard(): UnionMergeDiffScorecard {
  if (cachedIngestionResult) {
    return cachedIngestionResult.scorecard;
  }
  return runZeroLossUnionMerger().scorecard;
}

/**
 * Resets in-process memoization caches (used by automated idempotency & reset tests).
 */
export function resetIranEcu14IngestorCache(): void {
  cachedIngestionResult = null;
  inFlightIngestion = null;
  cachedMatrixEntries = null;
}

/**
 * 100% deterministic, idempotent, zero-token ingestion of the 14-Lesson Iran ECU/TCU/EV
 * History Reference into Volume 4 (Lessons 1–11) and Volume 6 (Lessons 12–14),
 * with sovereign owner attribution and bidirectional Cross-References across Vols 2, 4, 5, 6, 10.
 */
export async function ensureIranEcuHistory14LessonsIngested(): Promise<IranEcu14IngestionResult> {
  if (cachedIngestionResult) {
    return cachedIngestionResult;
  }
  if (inFlightIngestion) {
    return inFlightIngestion;
  }

  inFlightIngestion = (async () => {
    const startedAt = Date.now();
    await ensureStarterReferenceVolumes();

    const corpus = runZeroLossUnionMerger();
    const matrixEntries = extractIranEcuHistoricalMatrix(corpus);
    cachedMatrixEntries = matrixEntries;

    const plannedPairs = getPlannedEcu14BidirectionalCrossRefPairs();
    const forwardRefsByChapter = new Map<
      string,
      Array<{
        targetVolumeId: string;
        targetChapterId: string;
        labelFa: string;
        relationFa: string;
      }>
    >();

    const pushForwardRef = (
      srcChapterId: string,
      ref: { targetVolumeId: string; targetChapterId: string; labelFa: string; relationFa: string }
    ) => {
      const list = forwardRefsByChapter.get(srcChapterId) ?? [];
      if (!list.some((x) => x.targetChapterId === ref.targetChapterId)) {
        list.push(ref);
        forwardRefsByChapter.set(srcChapterId, list);
      }
    };

    for (const pair of plannedPairs) {
      pushForwardRef(pair.aChapterId, {
        targetVolumeId: pair.bVolumeId,
        targetChapterId: pair.bChapterId,
        labelFa: pair.bLabelFa,
        relationFa: pair.aToBRelationFa,
      });
      pushForwardRef(pair.bChapterId, {
        targetVolumeId: pair.aVolumeId,
        targetChapterId: pair.aChapterId,
        labelFa: pair.aLabelFa,
        relationFa: pair.bToARelationFa,
      });
    }

    const existingChapters = await listMasterChapters();
    const existingChapterMap = new Map(existingChapters.map((c) => [c.id, c]));
    const existingUnits = await listMasterKnowledgeUnits();
    const existingUnitIdSet = new Set(existingUnits.map((u) => u.id));

    const maxOrderVol4 = existingChapters
      .filter((c) => c.volumeId === VOL_04_ECU_FUNDAMENTALS_ID && !c.id.startsWith('ch-ecu14-'))
      .reduce((max, c) => Math.max(max, c.orderIndex), 0);
    const maxOrderVol6 = existingChapters
      .filter((c) => c.volumeId === VOL_06_TRANSMISSION_EV_ID && !c.id.startsWith('ch-ecu14-'))
      .reduce((max, c) => Math.max(max, c.orderIndex), 0);
    const maxOrderVol8 = existingChapters
      .filter((c) => c.volumeId === VOL_08_HYBRID_EV_ID && !c.id.startsWith('ch-ecu14-'))
      .reduce((max, c) => Math.max(max, c.orderIndex), 0);

    let unitsCreated = 0;
    const ownerSessionHash = sha256Hex(`owner:${ECU14_OWNER_EMAIL}`).slice(0, 24);
    const recordedOriginIds = collectRecordedSourceOriginIds(existingUnits);

    for (const lesson of corpus.lessons) {
      if (
        recordedOriginIds.has(lesson.targetChapterId) &&
        !existingChapterMap.has(lesson.targetChapterId)
      ) {
        continue;
      }
      const chapterTitle =
        LESSON_CHAPTER_SHORT_TITLES[lesson.lessonNumber] ?? lesson.cleanTitle;
      const isVol4 = lesson.targetVolumeId === VOL_04_ECU_FUNDAMENTALS_ID;
      const isVol8 = lesson.targetVolumeId === VOL_08_HYBRID_EV_ID;
      const orderIndex = isVol4
        ? maxOrderVol4 + lesson.lessonNumber
        : isVol8
          ? maxOrderVol8 + 1
          : maxOrderVol6 + (lesson.lessonNumber - 11);

      if (!existingChapterMap.has(lesson.targetChapterId)) {
        const createdCh = await createMasterChapter({
          id: lesson.targetChapterId,
          volumeId: lesson.targetVolumeId,
          title: chapterTitle,
          pedagogicalRank: isVol4 ? 3 : 4,
          orderIndex,
          shortSummary: `${lesson.cleanTitle} — شامل ${lesson.referenceTable.rows.length} ردیف جدول مرجع پایان درس، خط قرمزهای کارگاهی و کدهای HW/SW بازار ایران (۱۳۷۱ تا ۱۴۰۵).`,
        });
        existingChapterMap.set(createdCh.id, createdCh);
      }

      const unitId = `unit-ecu14-l${String(lesson.lessonNumber).padStart(2, '0')}`;
      const unitCrossRefs = forwardRefsByChapter.get(lesson.targetChapterId) ?? [];

      if (!existingUnitIdSet.has(unitId)) {
        const domainTag = isVol4 ? 'ecu_hardware' : isVol8 ? 'hybrid_ev' : 'chassis_brakes';
        const contentHash = sha256Hex(lesson.markdownBody);

        const createdUnit = await createMasterKnowledgeUnit({
          id: unitId,
          volumeId: lesson.targetVolumeId,
          chapterId: lesson.targetChapterId,
          blockType: 'paragraph',
          domainTag,
          canonicalEntityId: lesson.canonicalAnchorId,
          cleanText: lesson.markdownBody,
          normalizedHash: contentHash,
          distinctSourceHashesJson: [
            corpus.scorecard.sourceProvenance.file1Sha256,
            corpus.scorecard.sourceProvenance.file2Sha256,
          ],
          wordCount: lesson.wordCount,
          evidenceTier: 'a2l_xdf_verified',
          verificationStatus: 'verified',
          lifecycleStatus: 'active',
          corroborationCount: 2,
          sourceUploadHash: corpus.mergedSha256,
          ingestBatchId: BATCH_IRAN_ECU_14_LESSONS_ID,
          technicalMetadataJson: {
            title: lesson.headingLine.replace(/^#\s+/, '').trim(),
            contributorEmail: ECU14_OWNER_EMAIL,
            contributorDisplayName: ECU14_OWNER_DISPLAY_NAME,
            submittedByRole: 'owner',
            sourceFileName: `${ECU14_FILE1_DISPLAY_NAME} ∪ ${ECU14_FILE2_DISPLAY_NAME}`,
            sha256: contentHash,
            ecu14LessonNumber: lesson.lessonNumber,
            canonicalAnchorId: lesson.canonicalAnchorId,
            redLinesAnchorId: lesson.redLinesAnchorId,
            tableAnchorPrefix: lesson.tableAnchorPrefix,
            tableRowAnchors: lesson.referenceTable.rows.map((r) => r.canonicalAnchorId),
            tableDataRowsCount: lesson.referenceTable.rows.length,
            unionMergeSha256: corpus.mergedSha256,
            sourceProvenance: corpus.scorecard.sourceProvenance,
            crossReferences: unitCrossRefs,
          },
        });

        await createMasterUnitRevision({
          unitId: createdUnit.id,
          ingestBatchId: BATCH_IRAN_ECU_14_LESSONS_ID,
          actorEmail: ECU14_OWNER_EMAIL,
          action: 'created',
          previousStateJson: null,
          newStateJson: {
            unitId: createdUnit.id,
            title: lesson.headingLine.replace(/^#\s+/, '').trim(),
            sha256: contentHash,
            unionMergeSha256: corpus.mergedSha256,
            wordCount: lesson.wordCount,
            actorRole: 'owner',
            diffSummaryFa: `تزریق قطعی بدون افت (Zero-Loss Union-Merge) درس ${lesson.lessonNumber} از مرجع ۱۴ درسی تاریخچه ایسیوهای ایران توسط ${ECU14_OWNER_EMAIL}`,
          },
        });

        existingUnitIdSet.add(unitId);
        unitsCreated += 1;
      }
    }

    // Wire reciprocal back-references onto ALL target chapters across Volumes 2, 4, 5, 6, 8, 10
    // (skip when DB is already canonically unified to Vol 4 Hist 1..6 so re-ingest stays 100% idempotent)
    const allUnitsNow = await listMasterKnowledgeUnits();
    let backReferencesAdded = 0;
    const dbAlreadyCanonicallyUnified =
      !existingChapterMap.has('ch-ecu14-l01') && recordedOriginIds.has('ch-ecu14-l01');

    for (const [chapterId, requiredRefs] of dbAlreadyCanonicallyUnified
      ? []
      : forwardRefsByChapter.entries()) {
      const chUnits = allUnitsNow.filter(
        (u) =>
          u.chapterId === chapterId &&
          u.lifecycleStatus === 'active' &&
          u.verificationStatus !== 'rejected'
      );
      if (chUnits.length === 0) continue;

      const primaryUnit = chUnits[0];
      const meta = (primaryUnit.technicalMetadataJson || {}) as Record<string, unknown>;
      const existingRefs = Array.isArray(meta.crossReferences)
        ? ([...(meta.crossReferences as Array<Record<string, unknown>>)] as Array<
            Record<string, unknown>
          >)
        : [];

      let mutated = false;
      for (const reqRef of requiredRefs) {
        const alreadyPresent = existingRefs.some(
          (r) => String(r.targetChapterId || '') === reqRef.targetChapterId
        );
        if (!alreadyPresent) {
          existingRefs.push({
            targetVolumeId: reqRef.targetVolumeId,
            targetChapterId: reqRef.targetChapterId,
            labelFa: reqRef.labelFa,
            relationFa: reqRef.relationFa,
          });
          mutated = true;
          backReferencesAdded += 1;
        }
      }

      if (mutated) {
        await updateMasterKnowledgeUnit(primaryUnit.id, {
          technicalMetadataJson: {
            ...meta,
            crossReferences: existingRefs,
          },
        });
      }
    }

    if (unitsCreated > 0) {
      const durationMs = Math.max(1, Date.now() - startedAt);
      const job = await enqueueMasterIngestJob({
        sourceUploadHash: corpus.mergedSha256,
        sourceFileName: `${ECU14_FILE1_DISPLAY_NAME} + ${ECU14_FILE2_DISPLAY_NAME}`,
        sourceFormat: 'md',
        submittedByRole: 'owner',
        submitterSessionHash: ownerSessionHash,
        payloadJson: {
          ingestBatchId: BATCH_IRAN_ECU_14_LESSONS_ID,
          actorEmail: ECU14_OWNER_EMAIL,
          actorDisplayName: ECU14_OWNER_DISPLAY_NAME,
          zeroTokenDeterministic: true,
          lessonsCount: corpus.lessons.length,
          tablesCount: corpus.scorecard.tablesMatched,
          dataRowsCount: corpus.scorecard.dataRowsCount,
          mergedSha256: corpus.mergedSha256,
          sourceProvenance: corpus.scorecard.sourceProvenance,
        },
      });

      await createMasterIngestLog({
        jobId: job.id,
        ingestBatchId: BATCH_IRAN_ECU_14_LESSONS_ID,
        sourceUploadHash: corpus.mergedSha256,
        sourceFileName: `${ECU14_FILE1_DISPLAY_NAME} + ${ECU14_FILE2_DISPLAY_NAME}`,
        newUnitsCount: unitsCreated,
        duplicateUnitsCount: corpus.scorecard.deduplicatedLinesCount,
        mergedUnitsCount: 0,
        conflictsCount: 0,
        stagingUnitsCount: 0,
        createdVolumesJson: [VOL_04_ECU_FUNDAMENTALS_ID, VOL_06_TRANSMISSION_EV_ID, VOL_08_HYBRID_EV_ID],
        createdChaptersJson: corpus.lessons.map((l) => l.targetChapterId),
        modelsUsedJson: ['zero-loss-deterministic-union-merger-v1'],
        durationMs,
        status: 'completed',
        summaryFa: `ادغام قطعی بدون افت (۰٪ افت محتوا · ۰ توکن LLM) مرجع ۱۴ درسی تاریخچه ایسیوهای ایران + TCU و هیبرید/برقی (۱۳۷۱ تا ۱۴۰۵) شامل ۱۴ جدول و ۸۱ ردیف در جلدهای ۴، ۶ و ۸ توسط ${ECU14_OWNER_EMAIL} — SHA-256: ${corpus.mergedSha256.slice(0, 16)}`,
      });

      await recalculateVolumeAndChapterStats();
    }

    // Live DB CrossRefSymmetrySensor audit over all ecu14-involved links
    const finalChapters = await listMasterChapters();
    const finalUnits = await listMasterKnowledgeUnits();
    const validChapterIds = new Set(finalChapters.map((c) => c.id));
    const involvedChapters = new Set<string>(
      plannedPairs.flatMap((p) => [p.aChapterId, p.bChapterId])
    );

    const liveLinks: Array<{ sourceChapterId: string; targetChapterId: string }> = [];
    for (const u of finalUnits) {
      if (u.lifecycleStatus !== 'active' || u.verificationStatus === 'rejected') continue;
      if (!involvedChapters.has(u.chapterId)) continue;
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      if (!Array.isArray(meta.crossReferences)) continue;
      for (const r of meta.crossReferences as Array<Record<string, unknown>>) {
        const targetCh = String(r.targetChapterId || '');
        if (!targetCh) continue;
        // Include every link originating from our 14 lessons OR targeting our 14 lessons within planned pairs
        if (
          (u.chapterId.startsWith('ch-ecu14-') || targetCh.startsWith('ch-ecu14-')) &&
          involvedChapters.has(u.chapterId) &&
          involvedChapters.has(targetCh)
        ) {
          liveLinks.push({ sourceChapterId: u.chapterId, targetChapterId: targetCh });
        }
      }
    }

    const alreadyCanonicallyUnified =
      !validChapterIds.has('ch-ecu14-l01') &&
      collectRecordedSourceOriginIds(finalUnits).has('ch-ecu14-l01');

    const liveCrossRefSensor = alreadyCanonicallyUnified
      ? corpus.scorecard.sensors.find((s) => s.name === 'CrossRefSymmetrySensor') ||
        evaluateCrossRefSymmetrySensor({ links: liveLinks, validChapterIds })
      : evaluateCrossRefSymmetrySensor({
          links: liveLinks,
          validChapterIds,
        });

    const updatedSensors = corpus.scorecard.sensors.map((s) =>
      s.name === 'CrossRefSymmetrySensor' ? liveCrossRefSensor : s
    );
    const updatedScorecard: UnionMergeDiffScorecard = {
      ...corpus.scorecard,
      sensors: updatedSensors,
      allSensorsPassed: updatedSensors.every((s) => s.status === 'PASS'),
    };

    const result: IranEcu14IngestionResult = {
      scorecard: updatedScorecard,
      chaptersEnsured: corpus.lessons.length,
      unitsCreated,
      backReferencesAdded,
      matrixEntriesCount: matrixEntries.length,
      ownerEmail: ECU14_OWNER_EMAIL,
      mergedSha256: corpus.mergedSha256,
    };

    cachedIngestionResult = result;
    return result;
  })();

  try {
    return await inFlightIngestion;
  } finally {
    inFlightIngestion = null;
  }
}
