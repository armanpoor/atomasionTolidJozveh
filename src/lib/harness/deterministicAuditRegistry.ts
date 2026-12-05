/**
 * Unified Deterministic Harness Audit Registry (Sessions 2, 3, 4, 5A, and 5B).
 *
 * Provides a scalable, single-source-of-truth snapshot aggregating all deterministic
 * zero-token ingestion sessions without duplicating per-session UI plumbing.
 */

import { WORKSHOP_TRAP_AND_TOOL_BUG_REGISTRY } from '../masterEncyclopedia/automotiveDomainEngine.ts';
import { getIranEcu14UnionMergeScorecard } from '../masterEncyclopedia/iranEcuHistory14LessonsIngestor.ts';
import {
  SESSION5A_OWNER_EMAIL,
  type UnifiedAuditRegistrySnapshot,
  type UnifiedAuditSessionSummary,
} from '../masterEncyclopedia/notebook20LessonsPart1Shared.ts';
import { getNotebook5ChatsScorecard } from '../masterEncyclopedia/notebook5ChatsIngestor.ts';
import { getNotebook6ChatsSession4Scorecard } from '../masterEncyclopedia/notebook6ChatsSession4Ingestor.ts';
import { getSession5AScorecard } from './notebook20LessonsPart1Parser.ts';
import { getSession5BScorecard } from './notebook20LessonsPart2Parser.ts';

export function buildUnifiedAuditRegistrySnapshot(): UnifiedAuditRegistrySnapshot {
  const s2 = getIranEcu14UnionMergeScorecard();
  const s3 = getNotebook5ChatsScorecard();
  const s4 = getNotebook6ChatsSession4Scorecard();
  const s5a = getSession5AScorecard();
  const s5b = getSession5BScorecard();

  const sessions: UnifiedAuditSessionSummary[] = [
    {
      sessionId: 'session2_ecu14',
      badgeFa: 'سشن ۲',
      titleFa: 'ادغام اتحاد ۱۴ درس تاریخچه ایسیوهای ایران',
      subtitleFa: 'ادغام بدون افت دو فایل منبع با کشف سطرهای انحصاری و جدول جامع',
      ownerEmail: s2.sourceProvenance?.ownerEmail || SESSION5A_OWNER_EMAIL,
      inputWordCount: s2.mergedWordCount,
      outputWordCount: s2.mergedWordCount,
      quarantinedCount: s2.removedArtifactsLedger.length,
      sensorsPassed: s2.sensors.filter((x) => x.status === 'PASS').length,
      sensorsTotal: s2.sensors.length,
      allSensorsPassed: s2.allSensorsPassed,
      outputSha256: s2.mergedSha256,
      chaptersRoutedCount: s2.lessonsMatched,
      highlightMetricFa: `${s2.lessonsMatched} درس · ${s2.tablesMatched} جدول · ۰٪ افت`,
    },
    {
      sessionId: 'session3_nb5',
      badgeFa: 'سشن ۳',
      titleFa: 'آرشیو ۵ چت تخصصی (بوش ۲۷بندی، ۸ ناحیه WinOLS، ایمو)',
      subtitleFa: 'تزریق قطعی مرجع ۲۷بندی بوش، زیمنس CGD/کسنس و ترمیم جدول ۱۶ستونه',
      ownerEmail: s3.sourceProvenance?.ownerEmail || SESSION5A_OWNER_EMAIL,
      inputWordCount: s3.inputWordCount,
      outputWordCount: s3.outputWordCount,
      quarantinedCount: s3.quarantinedArtifactsCount,
      sensorsPassed: s3.sensors.filter((x) => x.status === 'PASS').length,
      sensorsTotal: s3.sensors.length,
      allSensorsPassed: s3.allSensorsPassed,
      outputSha256: s3.outputSha256,
      chaptersRoutedCount: 4,
      highlightMetricFa: `${s3.astCounts.bosch27PtProfiles} پروفایل بوش · ${s3.astCounts.winolsIgnitionZones} ناحیه جرقه`,
    },
    {
      sessionId: 'session4_6chats',
      badgeFa: 'سشن ۴',
      titleFa: 'آرشیو ۶ چت تخصصی (ساژم/والئو، CNG نسل ۱، تایم‌لاین ۴ فاز)',
      subtitleFa: 'تزریق ۵ فصل در ۳ جلد موجود با ۱۴ جفت لینک دوطرفه متقارن',
      ownerEmail: s4.sourceProvenance?.ownerEmail || SESSION5A_OWNER_EMAIL,
      inputWordCount: s4.inputWordCount,
      outputWordCount: s4.outputWordCount,
      quarantinedCount: s4.quarantinedArtifactsCount,
      sensorsPassed: s4.sensors.filter((x) => x.status === 'PASS').length,
      sensorsTotal: s4.sensors.length,
      allSensorsPassed: s4.allSensorsPassed,
      outputSha256: s4.outputSha256,
      chaptersRoutedCount: 5,
      highlightMetricFa: `${s4.crossRefPairsCount} جفت لینک دوطرفه · ${s4.chatsParsed} چت`,
    },
    {
      sessionId: 'session5a_20l_part1',
      badgeFa: 'سشن ۵A',
      titleFa: 'نیمه اول کتاب ۲۰ درسی (دروس ۱ تا ۱۰) + هم‌پوشانی‌زدایی سطح بلوک',
      subtitleFa: 'بازچینش قطعی دروس ۱←۱۰، تکمیل پل انتقال به ۵B و مانیفست ۴۳ بلوپرینت شکل',
      ownerEmail: s5a.ownerEmail,
      inputWordCount: s5a.half1RawWordCount,
      outputWordCount: s5a.half1InjectedWordCount,
      quarantinedCount: s5a.removedArtifactsLedger.length,
      sensorsPassed: s5a.sensors.filter((x) => x.status === 'PASS').length,
      sensorsTotal: s5a.sensors.length,
      allSensorsPassed: s5a.allSensorsPassed,
      outputSha256: s5a.outputSha256,
      chaptersRoutedCount: s5a.chapterRoutes.length,
      highlightMetricFa: `${s5a.half1FiguresCount} بلوپرینت شکل · ${s5a.dedupSummary.totalSubsectionsAudited} زیربخش ممیزی‌شده`,
    },
    {
      sessionId: 'session5b_20l_part2',
      badgeFa: 'سشن ۵B',
      titleFa: 'نیمه دوم کتاب ۲۰ درسی (دروس ۱۱ تا ۲۰) + مهندسی معکوس و بحران',
      subtitleFa: 'تکمیل ۱۰۰٪ بایت کتاب (۹۴۷٬۸۹۱ B)، داینو، NOREAD/چک‌سام و مانیفست ۴۴ شکل',
      ownerEmail: s5b.ownerEmail,
      inputWordCount: s5b.half2RawWordCount,
      outputWordCount: s5b.half2InjectedWordCount,
      quarantinedCount: s5b.removedArtifactsLedger.length,
      sensorsPassed: s5b.sensors.filter((x) => x.status === 'PASS').length,
      sensorsTotal: s5b.sensors.length,
      allSensorsPassed: s5b.allSensorsPassed,
      outputSha256: s5b.outputSha256,
      chaptersRoutedCount: s5b.chapterRoutes.length,
      highlightMetricFa: `${s5b.half2FiguresCount} بلوپرینت شکل · ${s5b.dedupSummary.totalSubsectionsAudited} زیربخش · ۹۴۷٬۸۹۱ بایت`,
    },
  ];

  const totalDeterministicWordsManaged = sessions.reduce((sum, s) => sum + s.outputWordCount, 0);
  const totalQuarantinedArtifacts = sessions.reduce((sum, s) => sum + s.quarantinedCount, 0);
  const totalSensorsPassed = sessions.reduce((sum, s) => sum + s.sensorsPassed, 0);
  const totalSensorsCount = sessions.reduce((sum, s) => sum + s.sensorsTotal, 0);

  const pendingPart1 = s5a.missingVisualsManifest.filter(
    (f) => f.status === 'pending_upload'
  ).length;
  const pendingPart2 = s5b.missingVisualsManifest.filter(
    (f) => f.status === 'pending_upload'
  ).length;

  return {
    generatedAt: new Date().toISOString(),
    totalSessions: sessions.length,
    allSessionsHealthy: sessions.every((s) => s.allSensorsPassed),
    aggregateTelemetry: {
      totalDeterministicWordsManaged,
      totalQuarantinedArtifacts,
      totalSensorsPassed,
      totalSensorsCount,
      totalPendingFigureBlueprints: pendingPart1 + pendingPart2,
      totalPendingFigureBlueprintsPart1: pendingPart1,
      totalPendingFigureBlueprintsPart2: pendingPart2,
      totalDeferredPart2Words: 0,
      totalDedupSubsectionsAudited:
        s5a.dedupSummary.totalSubsectionsAudited + s5b.dedupSummary.totalSubsectionsAudited,
      totalAntiBrickTrapsInRegistry: WORKSHOP_TRAP_AND_TOOL_BUG_REGISTRY.length,
    },
    sessions,
  };
}
