import { computeDeterministicChecksum, validateDynoPhysics, validateWinolsMatrix } from './skillValidator';
import { skillRepository } from './skillRepository';
import type { VisualRenderPayload } from '../components/visual/AdaptiveVisualRenderer';
import { wrapUntrustedDocument } from '../config/models';

export interface StagedPipelineInput {
  documentText: string;
  filename?: string;
  topicTitle?: string;
}

export interface StagedPipelineSectionResult {
  sectionTitle: string;
  routeType: 'A_QUANTITATIVE' | 'B_DIAGRAM' | 'C_MECHANICAL';
  skillId: string;
  skillVersion: number;
  isStagingSkill: boolean;
  renderPayload: VisualRenderPayload;
}

export interface StagedPipelineOutput {
  uploadHash: string;
  sectionsProcessed: number;
  results: StagedPipelineSectionResult[];
}

function extractRealDynoPointsFromText(text: string): Array<{ rpm: number; powerHp: number; torqueNm: number }> {
  const points: Array<{ rpm: number; powerHp: number; torqueNm: number }> = [];
  const rx = /(\d{3,4})\s*(?:rpm|دور)[^\n]{0,40}?(\d+(?:\.\d+)?)\s*(?:hp|bhp|اسب)[^\n]{0,40}?(\d+(?:\.\d+)?)\s*(?:nm|نیوتن)/gi;
  for (const m of text.matchAll(rx)) {
    const rpm = Number(m[1]);
    const powerHp = Number(m[2]);
    const torqueNm = Number(m[3]);
    if (Number.isFinite(rpm) && Number.isFinite(powerHp) && Number.isFinite(torqueNm)) {
      points.push({ rpm, powerHp, torqueNm });
    }
  }
  return points;
}

function extractRealDtcCodesFromText(text: string): string[] {
  return Array.from(new Set((text.match(/\b[PBCU][0-3][0-9A-Fa-f]{3}\b/g) || []).map((c) => c.toUpperCase())));
}

function extractRealSpecPairsFromText(
  text: string
): Array<{ parameterFa: string; tunedValue: string; unit: string; safetyNoteFa: string }> {
  const rows: Array<{ parameterFa: string; tunedValue: string; unit: string; safetyNoteFa: string }> = [];
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const m = line.trim().match(/^([^:=\n]{3,48})[:=]\s*([-+]?\d+(?:\.\d+)?)\s*([A-Za-z%°/]{1,12})?(.*)$/);
    if (!m) continue;
    rows.push({
      parameterFa: m[1].trim(),
      tunedValue: m[2].trim(),
      unit: (m[3] || '-').trim(),
      safetyNoteFa: (m[4] || 'استخراج مستقیم از متن منبع').trim().slice(0, 80) || 'استخراج مستقیم از متن منبع',
    });
    if (rows.length >= 16) break;
  }
  return rows;
}

/**
 * Deterministic Real-Data Adaptive Visual Pipeline (Zero Mock Payloads):
 * Only builds chart/table payloads from structured numbers & tokens genuinely present in `input.documentText`.
 * When keywords appear without tabular/numeric measurements, transparently flags `validationError`
 * rather than substituting canned `samplePayload` data.
 */
export async function executeAdaptiveVisualPipeline(
  input: StagedPipelineInput
): Promise<StagedPipelineOutput> {
  const uploadHash = computeDeterministicChecksum(input.documentText);
  const secureUntrustedDoc = wrapUntrustedDocument(input.documentText, input.filename);

  const approvedSkills = await skillRepository.getSkills({ status: 'approved' });
  const docLower = secureUntrustedDoc.toLowerCase();
  const results: StagedPipelineSectionResult[] = [];

  const hasDyno = /داینو|dyno|اسب بخار|گشتاور|torque|bhp|پیک توان/i.test(docLower);
  const hasWinols = /winols|کالیبراسیون|مپ ایسیو|kfzw|آدرس هگز|0x[0-9a-fA-F]+/i.test(docLower);
  const hasDiagTree = /عیب‌یابی|کد خطا|dtc|p0[0-9]{3}|شبکه can|پین‌اوت|دیاگ/i.test(docLower);

  // 1. Dyno Segment — strictly grounded in extracted RPM/HP/Nm points
  if (hasDyno) {
    const dynoSkill = approvedSkills.find((s) => s.id === 'dyno-graph-analyzer');
    if (dynoSkill) {
      const v = dynoSkill.versions.find((ver) => ver.version === dynoSkill.activeVersion) || dynoSkill.versions[0];
      const realPoints = extractRealDynoPointsFromText(input.documentText);

      let renderStatus: 'success' | 'repaired' | 'fallback_error' = 'success';
      let errorMsg: string | undefined;
      let payloadData: Record<string, unknown>;

      if (realPoints.length >= 2) {
        payloadData = {
          titleFa: input.topicTitle || 'منحنی توان و گشتاور استخراج‌شده از متن',
          xAxisLabel: 'RPM',
          points: realPoints,
        };
        const pCheck = validateDynoPhysics(payloadData);
        if (!pCheck.valid) {
          renderStatus = 'fallback_error';
          errorMsg = pCheck.errors.join(' · ');
        }
      } else {
        renderStatus = 'fallback_error';
        errorMsg = 'داده عددی کافی (جفت‌های RPM / HP / Nm) در متن منبع برای رسم منحنی داینو یافت نشد.';
        payloadData = {
          titleFa: input.topicTitle || 'تحلیل گراف داینومتر',
          points: realPoints,
        };
      }

      await skillRepository.logRenderEvent({
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        uploadHash,
        sectionTitle: input.topicTitle || 'تحلیل گراف داینومتر و ریمپ',
        skillId: dynoSkill.id,
        skillVersion: v.version,
        status: renderStatus,
        errorMessage: errorMsg,
        timestamp: new Date().toISOString(),
      });

      results.push({
        sectionTitle: input.topicTitle || 'تحلیل گراف داینومتر و ریمپ',
        routeType: 'A_QUANTITATIVE',
        skillId: dynoSkill.id,
        skillVersion: v.version,
        isStagingSkill: false,
        renderPayload: {
          rendererType: v.rendererType,
          skillId: dynoSkill.id,
          skillVersion: v.version,
          status: dynoSkill.status,
          uploadHash,
          data: payloadData,
          validationError: errorMsg,
        },
      });
    }
  }

  // 2. WinOLS Segment — extract real Markdown pipe matrix if present
  if (hasWinols) {
    const winolsSkill = approvedSkills.find((s) => s.id === 'winols-calibration-map');
    if (winolsSkill) {
      const v = winolsSkill.versions.find((ver) => ver.version === winolsSkill.activeVersion) || winolsSkill.versions[0];
      const hexMatches = Array.from(new Set(input.documentText.match(/\b0x[0-9A-Fa-f]{2,}\b/g) || []));
      const pipeRows = input.documentText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => /^\|.*\|$/.test(l) && !/^\|[\s:\-|]+\|$/.test(l))
        .map((l) =>
          l
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((c) => c.trim())
        );

      let renderStatus: 'success' | 'repaired' | 'fallback_error' = 'success';
      let errorMsg: string | undefined;
      const payloadData: Record<string, unknown> = {
        titleFa: 'داده‌های کالیبراسیون استخراج‌شده از منبع',
        hexAddresses: hexMatches,
        tableHeaders: pipeRows[0] || [],
        tableRows: pipeRows.slice(1),
      };

      if (pipeRows.length >= 2) {
        const mCheck = validateWinolsMatrix(payloadData);
        if (!mCheck.valid) {
          renderStatus = 'fallback_error';
          errorMsg = mCheck.errors.join(' · ');
        }
      } else {
        renderStatus = 'fallback_error';
        errorMsg = 'جدول ماتریس ساختاریافته WinOLS در متن منبع وجود ندارد (فقط توکن‌های متنی حفظ شدند).';
      }

      await skillRepository.logRenderEvent({
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        uploadHash,
        sectionTitle: 'جدول کالیبراسیون و مپ ایسیو در WinOLS',
        skillId: winolsSkill.id,
        skillVersion: v.version,
        status: renderStatus,
        errorMessage: errorMsg,
        timestamp: new Date().toISOString(),
      });

      results.push({
        sectionTitle: 'جدول کالیبراسیون و مپ ایسیو در WinOLS',
        routeType: 'A_QUANTITATIVE',
        skillId: winolsSkill.id,
        skillVersion: v.version,
        isStagingSkill: false,
        renderPayload: {
          rendererType: v.rendererType,
          skillId: winolsSkill.id,
          skillVersion: v.version,
          status: winolsSkill.status,
          uploadHash,
          data: payloadData,
          validationError: errorMsg,
        },
      });
    }
  }

  // 3. Diagnostic Segment — ground in actual DTC codes present in text
  if (hasDiagTree) {
    const diagSkill = approvedSkills.find((s) => s.id === 'ecu-diagnostic-flow');
    if (diagSkill) {
      const v = diagSkill.versions.find((ver) => ver.version === diagSkill.activeVersion) || diagSkill.versions[0];
      const dtcCodes = extractRealDtcCodesFromText(input.documentText);
      const hasEnoughData = dtcCodes.length > 0;
      const errorMsg = hasEnoughData
        ? undefined
        : 'کد خطای مشخص (DTC) در متن منبع برای تشکیل فلوچارت استخراج نشد.';

      await skillRepository.logRenderEvent({
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        uploadHash,
        sectionTitle: 'درخت تصمیم و عیب‌یابی کدهای خطا (DTC)',
        skillId: diagSkill.id,
        skillVersion: v.version,
        status: hasEnoughData ? 'success' : 'fallback_error',
        errorMessage: errorMsg,
        timestamp: new Date().toISOString(),
      });

      results.push({
        sectionTitle: 'درخت تصمیم و عیب‌یابی کدهای خطا (DTC)',
        routeType: 'B_DIAGRAM',
        skillId: diagSkill.id,
        skillVersion: v.version,
        isStagingSkill: false,
        renderPayload: {
          rendererType: v.rendererType,
          skillId: diagSkill.id,
          skillVersion: v.version,
          status: diagSkill.status,
          uploadHash,
          data: {
            titleFa: 'کدهای خطای استخراج‌شده از منبع',
            dtcCodes,
          },
          validationError: errorMsg,
        },
      });
    }
  }

  // 4. General / Engineering Spec Table grounded strictly from extracted key:value lines
  if (results.length === 0) {
    const realSpecRows = extractRealSpecPairsFromText(input.documentText);
    const hasSpecs = realSpecRows.length > 0;

    results.push({
      sectionTitle: input.topicTitle || 'مشخصات فنی استخراج‌شده از منبع',
      routeType: 'A_QUANTITATIVE',
      skillId: 'native-spec-table',
      skillVersion: 1,
      isStagingSkill: false,
      renderPayload: {
        rendererType: 'native-spec-table',
        skillId: 'native-spec-table',
        skillVersion: 1,
        status: 'approved',
        uploadHash,
        data: {
          titleFa: input.topicTitle || 'پارامترهای استخراج‌شده از منبع',
          rows: realSpecRows,
        },
        validationError: hasSpecs
          ? undefined
          : 'پارامتر عددی با قالب کلید:مقدار در متن منبع یافت نشد.',
      },
    });
  }

  return {
    uploadHash,
    sectionsProcessed: results.length,
    results,
  };
}
