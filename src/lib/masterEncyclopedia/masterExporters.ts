import fs from 'node:fs';
import path from 'node:path';
import type {
  MasterChapterRow,
  MasterKnowledgeUnitRow,
  MasterVolumeRow,
} from '../../db/masterEncyclopediaRepository.ts';
import {
  STRICT_NULL_DISPLAY_FA,
  formatStrictNullableField,
  getAutomotiveDomainDefinition,
  normalizeRemapMapRecord,
} from './automotiveDomainEngine.ts';
import type { StrictCalibrationMapSpec } from './ecuBinaryAnalyzer.ts';
import { stripBase64ImagesFromMarkdown } from './multimodalExtractors.ts';
import { parseMarkdownDocument, toPersianDigits } from '../formatParsers.ts';
import { generateDocxUint8Array } from '../docxGenerator.ts';
import {
  DEFAULT_DOCX_CONFIG,
  type ChapterNode,
  type CheatSheetEntry,
  type ContentBlock,
  type EmbeddedImageBlock,
  type FigureBlock,
  type ParsedBook,
  type SectionNode,
  type TableBlock,
  type TableIndexEntry,
  type VolumeNode,
} from '../bookTypes.ts';
import { enrichBookPedagogyForDocx } from './docxPedagogyEnricher.ts';

// Unicode Left-to-Right Isolate (LRI) and Pop Directional Isolate (PDI)
export const UNICODE_LRI = '\u2066';
export const UNICODE_PDI = '\u2069';

const LTR_TECHNICAL_TOKEN_REGEX =
  /(?<![\u2066A-Za-z0-9_])((?:0x[0-9A-Fa-f]{2,}|[PBCU][0-3][0-9A-Fa-f]{3}|(?:AFR|Lambda)\s*[0-9]+(?:\.[0-9]+)?(?::1)?|\d{1,3}\s*[xX×]\s*\d{1,3}|(?:8|16|32)-bit(?:\s+(?:HiLo|LoHi))?|(?:ME7(?:\.\d+)*|MED17(?:\.\d+)*|EDC17[A-Z0-9._-]*|SIM2K[-A-Z0-9]*|MS43|CAN-FD|CAN-BUS|LIN-BUS|DoIP|OBDonUDS|ZEVonUDS|SAE\s+J1979-2|SFD2?|SGW|WinOLS|KFZW|LAMFA|LDRXN|0261\d{6}|0281\d{6}|1037\d{6})))(?![\u2069A-Za-z0-9_])/g;

/**
 * Wraps LTR technical tokens (hex addresses, map dimensions, DTC codes, AFR/Lambda, ECU IDs)
 * inside Unicode Isolates (U+2066 ... U+2069) so Persian RTL Markdown renders with zero BiDi reversal.
 */
export function applyMarkdownBidiIsolates(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  let inCodeFence = false;
  const out: string[] = [];

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inCodeFence = !inCodeFence;
      out.push(line);
      continue;
    }
    if (inCodeFence) {
      out.push(line);
      continue;
    }
    const isolated = line.replace(LTR_TECHNICAL_TOKEN_REGEX, (match) => {
      return `${UNICODE_LRI}${match}${UNICODE_PDI}`;
    });
    out.push(isolated);
  }

  return out.join('\n');
}

export function buildSafeVolumeDocxFileName(volume: {
  volumeNumber: number;
  title: string;
}): string {
  const padded = String(Math.max(1, volume.volumeNumber || 1)).padStart(2, '0');
  const strippedTitle = String(volume.title || '')
    .replace(/^(?:جلد|مجلد)\s*[۰-۹0-9]+\s*[:：\-—]?\s*/i, '')
    .trim();
  const slug = strippedTitle
    .replace(/[^\u0600-\u06FFA-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return slug ? `جلد_${padded}_${slug}.docx` : `جلد_${padded}_مرجع_تخصصی_خودرو.docx`;
}

export interface LocalAssetImagePayload {
  dataUrl: string;
  mimeType: 'image/png' | 'image/jpeg';
  widthPx?: number;
  heightPx?: number;
}

export type LocalAssetLoader = (assetSrc: string) => LocalAssetImagePayload | null;

function readImageDimensions(
  bytes: Buffer,
  mimeType: 'image/png' | 'image/jpeg'
): { widthPx?: number; heightPx?: number } {
  try {
    if (
      mimeType === 'image/png' &&
      bytes.length >= 24 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return {
        widthPx: bytes.readUInt32BE(16),
        heightPx: bytes.readUInt32BE(20),
      };
    }
    if (mimeType === 'image/jpeg' && bytes.length >= 16 && bytes[0] === 0xff && bytes[1] === 0xd8) {
      let offset = 2;
      while (offset + 9 < bytes.length) {
        if (bytes[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const marker = bytes[offset + 1];
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          return {
            heightPx: bytes.readUInt16BE(offset + 5),
            widthPx: bytes.readUInt16BE(offset + 7),
          };
        }
        if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
          offset += 2;
        } else {
          const segLen = bytes.readUInt16BE(offset + 2);
          if (segLen < 2) break;
          offset += 2 + segLen;
        }
      }
    }
  } catch {
    // ignore malformed header
  }
  return {};
}

export function loadPublicImageAsDataUrl(assetSrc: string): LocalAssetImagePayload | null {
  try {
    if (!assetSrc || typeof assetSrc !== 'string') return null;
    const cleanRel = assetSrc.replace(/^\/+/, '');
    const publicRoot = path.resolve(process.cwd(), 'public');
    const resolved = path.resolve(publicRoot, cleanRel);
    if (!resolved.startsWith(publicRoot + path.sep)) return null;
    if (!fs.existsSync(resolved)) return null;
    const lower = resolved.toLowerCase();
    const mimeType: 'image/png' | 'image/jpeg' | null = lower.endsWith('.png')
      ? 'image/png'
      : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
        ? 'image/jpeg'
        : null;
    if (!mimeType) return null;
    const bytes = fs.readFileSync(resolved);
    if (!bytes || bytes.length === 0) return null;
    const dims = readImageDimensions(bytes, mimeType);
    return {
      dataUrl: `data:${mimeType};base64,${bytes.toString('base64')}`,
      mimeType,
      ...dims,
    };
  } catch {
    return null;
  }
}

export interface ChapterStructureAuditItem {
  id: string;
  orderIndex: number;
  pedagogicalRank: number;
  title: string;
  shortSummary: string | null;
  unitsCount: number;
  wordCount: number;
  estimatedPages: number;
  hasRichVisuals: boolean;
  isOutlineOnly: boolean;
}

export interface VolumeStructureAuditItem {
  id: string;
  volumeNumber: number;
  title: string;
  automotiveDomain: string;
  domainLabelFa: string;
  status: string;
  docxFileName: string;
  chaptersCount: number;
  populatedChaptersCount: number;
  outlineOnlyChaptersCount: number;
  unitsCount: number;
  wordCount: number;
  estimatedPages: number;
  imagesCount: number;
  visualPayloadsCount: number;
  warningsFa: string[];
  chapters: ChapterStructureAuditItem[];
}

export interface EncyclopediaStructureAuditReport {
  generatedAt: string;
  totalVolumes: number;
  totalChapters: number;
  populatedChapters: number;
  outlineOnlyChapters: number;
  totalUnits: number;
  totalWords: number;
  totalEstimatedPages: number;
  totalImages: number;
  totalVisualPayloads: number;
  missingVolumeNumbers: number[];
  volumes: VolumeStructureAuditItem[];
}

export function auditAllEncyclopediaVolumesStructure(params: {
  volumes: MasterVolumeRow[];
  chapters: MasterChapterRow[];
  units: MasterKnowledgeUnitRow[];
}): EncyclopediaStructureAuditReport {
  const sortedVolumes = [...params.volumes].sort((a, b) => a.volumeNumber - b.volumeNumber);
  const activeUnits = params.units.filter(
    (u) => u.lifecycleStatus === 'active' && u.verificationStatus !== 'rejected'
  );

  const volumeNumbers = new Set(sortedVolumes.map((v) => v.volumeNumber));
  const missingVolumeNumbers: number[] = [];
  if (sortedVolumes.length > 0) {
    const maxNum = Math.max(...sortedVolumes.map((v) => v.volumeNumber));
    for (let n = 1; n <= maxNum; n++) {
      if (!volumeNumbers.has(n)) missingVolumeNumbers.push(n);
    }
  }

  let totalChapters = 0;
  let populatedChapters = 0;
  let outlineOnlyChapters = 0;
  let totalUnits = 0;
  let totalWords = 0;
  let totalEstimatedPages = 0;
  let totalImages = 0;
  let totalVisualPayloads = 0;

  const volumesAudit: VolumeStructureAuditItem[] = sortedVolumes.map((vol) => {
    const volChapters = params.chapters
      .filter((c) => c.volumeId === vol.id)
      .sort((a, b) => a.pedagogicalRank - b.pedagogicalRank || a.orderIndex - b.orderIndex);

    let volWords = 0;
    let volUnitsCount = 0;
    let volPopulated = 0;
    let volOutlineOnly = 0;
    let volImages = 0;
    let volVisualPayloads = 0;

    const chapterItems: ChapterStructureAuditItem[] = volChapters.map((ch) => {
      const chUnits = activeUnits.filter((u) => u.chapterId === ch.id);
      const chWords = chUnits.reduce((sum, u) => {
        const w =
          u.wordCount ||
          u.cleanText
            .trim()
            .split(/\s+/)
            .filter(Boolean).length;
        return sum + w;
      }, 0);

      let chVisualCount = 0;
      for (const u of chUnits) {
        const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
        if (Array.isArray(meta.figureAssets)) {
          volImages += meta.figureAssets.length;
          chVisualCount += meta.figureAssets.length;
        }
        if (Array.isArray(meta.calibrationComparisons)) {
          volImages += meta.calibrationComparisons.length * 2;
          chVisualCount += meta.calibrationComparisons.length;
        }
        if (Array.isArray(meta.visualPayloads)) {
          volVisualPayloads += meta.visualPayloads.length;
          chVisualCount += meta.visualPayloads.length;
        }
      }

      const effectiveWords = Math.max(ch.wordCount || 0, chWords);
      const isOutlineOnly = chUnits.length === 0;
      if (isOutlineOnly) volOutlineOnly += 1;
      else volPopulated += 1;

      volWords += effectiveWords;
      volUnitsCount += chUnits.length;

      const estPages = isOutlineOnly
        ? 1
        : Math.max(1, Math.round(effectiveWords / 250) + (chVisualCount > 0 ? Math.ceil(chVisualCount * 0.5) : 0));

      return {
        id: ch.id,
        orderIndex: ch.orderIndex,
        pedagogicalRank: ch.pedagogicalRank,
        title: ch.title,
        shortSummary: ch.shortSummary,
        unitsCount: chUnits.length,
        wordCount: effectiveWords,
        estimatedPages: estPages,
        hasRichVisuals: chVisualCount > 0,
        isOutlineOnly,
      };
    });

    const effectiveVolWords = Math.max(vol.wordCount || 0, volWords);
    const estVolPages = Math.max(
      chapterItems.length > 0 ? chapterItems.length : 1,
      Math.round(effectiveVolWords / 250) + Math.ceil(volImages * 0.4)
    );

    const warningsFa: string[] = [];
    if (volChapters.length === 0) {
      warningsFa.push('این جلد هنوز فصل تعریف‌شده ندارد.');
    } else if (volPopulated === 0) {
      warningsFa.push(`تمامی ${volChapters.length} فصل این جلد در مرحله سرفصل پایه (آماده مشارکت تیم) هستند.`);
    } else if (volOutlineOnly > 0) {
      warningsFa.push(`${volOutlineOnly} فصل از ${volChapters.length} فصل هنوز فاقد بند متنی است و در نسخه Word به صورت کارت سرفصل ثبت می‌شود.`);
    }

    totalChapters += volChapters.length;
    populatedChapters += volPopulated;
    outlineOnlyChapters += volOutlineOnly;
    totalUnits += volUnitsCount;
    totalWords += effectiveVolWords;
    totalEstimatedPages += estVolPages;
    totalImages += volImages;
    totalVisualPayloads += volVisualPayloads;

    const domainDef = getAutomotiveDomainDefinition(vol.automotiveDomain as never);

    return {
      id: vol.id,
      volumeNumber: vol.volumeNumber,
      title: vol.title,
      automotiveDomain: vol.automotiveDomain,
      domainLabelFa: domainDef?.titleFa || vol.automotiveDomain,
      status: vol.status,
      docxFileName: buildSafeVolumeDocxFileName(vol),
      chaptersCount: volChapters.length,
      populatedChaptersCount: volPopulated,
      outlineOnlyChaptersCount: volOutlineOnly,
      unitsCount: volUnitsCount,
      wordCount: effectiveVolWords,
      estimatedPages: estVolPages,
      imagesCount: volImages,
      visualPayloadsCount: volVisualPayloads,
      warningsFa,
      chapters: chapterItems,
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    totalVolumes: sortedVolumes.length,
    totalChapters,
    populatedChapters,
    outlineOnlyChapters,
    totalUnits,
    totalWords,
    totalEstimatedPages,
    totalImages,
    totalVisualPayloads,
    missingVolumeNumbers,
    volumes: volumesAudit,
  };
}

function demoteInternalH1Headings(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  let inFence = false;
  return lines
    .map((line) => {
      if (line.trim().startsWith('```')) {
        inFence = !inFence;
        return line;
      }
      if (inFence) return line;
      if (/^#\s+/.test(line)) {
        return `#${line}`;
      }
      return line;
    })
    .join('\n');
}

function buildVisualPayloadDocxBlocks(
  payload: Record<string, unknown>,
  seqPrefix: string
): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  const rendererType = String(payload.rendererType || '');
  const data = (payload.data || {}) as Record<string, unknown>;

  if (rendererType === 'native-spec-table') {
    const titleFa = String(data.titleFa || 'جدول مشخصات مهندسی');
    const disclaimerFa = typeof data.disclaimerFa === 'string' ? data.disclaimerFa : '';
    const columns = Array.isArray(data.columns) && data.columns.length > 0
      ? data.columns.map(String)
      : ['پارامتر کالیبراسیون', 'مقدار فابریک (Stock)', 'مقدار ریمپ (Tuned)', 'واحد / دلتا', 'نکات ایمنی'];
    const rawRows = Array.isArray(data.rows) ? (data.rows as Array<Record<string, unknown>>) : [];
    if (rawRows.length > 0) {
      const tableRows = rawRows.map((r) => {
        const c0 = String(r.parameterFa ?? '—');
        const c1 = String(r.stockValue ?? '—');
        const c2 = String(r.tunedValue ?? '—');
        const c3 = r.delta !== undefined ? String(r.delta) : String(r.unit ?? '—');
        const c4 = String(r.safetyNoteFa ?? r.notesFa ?? '—');
        const full = [c0, c1, c2, c3, c4];
        return full.slice(0, columns.length);
      });
      blocks.push({
        type: 'table',
        id: `${seqPrefix}_spec_tbl`,
        caption: titleFa,
        headers: columns,
        rows: tableRows,
      });
    }
    if (disclaimerFa) {
      blocks.push({
        type: 'callout',
        id: `${seqPrefix}_spec_warn`,
        variant: 'warning',
        title: 'نکته ایمنی جدول مرجع',
        paragraphs: [disclaimerFa],
      });
    }
  } else if (rendererType === 'native-winols') {
    const mapCode = String(data.mapCode || 'WinOLS Map');
    const hexAddress = String(data.hexAddress || STRICT_NULL_DISPLAY_FA);
    const factorOffset = String(data.factorOffset || '—');
    const unit = String(data.unit || '—');
    const ecuPlatform = String(data.ecuPlatform || '—');
    const disclaimerFa = String(data.safetyDisclaimerFa || '');
    const rpmAxis = Array.isArray(data.rpmAxis) ? data.rpmAxis.map(String) : [];
    const loadAxis = Array.isArray(data.loadAxis) ? data.loadAxis.map(String) : [];
    const tunedMatrix = Array.isArray(data.tunedMatrix) ? (data.tunedMatrix as unknown[][]) : [];

    blocks.push({
      type: 'callout',
      id: `${seqPrefix}_winols_meta`,
      variant: 'engineering',
      title: `جدول WinOLS: ${mapCode}`,
      paragraphs: [
        `**پلتفرم ECU:** ${ecuPlatform} · **آدرس هگز:** ${hexAddress}`,
        `**ضریب و آفست:** ${factorOffset} · **واحد:** ${unit}`,
        ...(disclaimerFa ? [`**هشدار ایمنی:** ${disclaimerFa}`] : []),
      ],
    });

    if (rpmAxis.length > 0 && tunedMatrix.length > 0) {
      const headers = ['بار / RPM', ...rpmAxis.slice(0, 10)];
      const rows = tunedMatrix.slice(0, 10).map((rowArr, idx) => [
        loadAxis[idx] ?? `ردیف ${idx + 1}`,
        ...(Array.isArray(rowArr) ? rowArr.slice(0, headers.length - 1).map((v) => String(v ?? '—')) : []),
      ]);
      blocks.push({
        type: 'table',
        id: `${seqPrefix}_winols_grid`,
        caption: `ماتریس کالیبراسیون ${mapCode} (${unit})`,
        headers,
        rows,
      });
    }
  } else if (rendererType === 'native-dyno') {
    const stageLabel = String(data.stageLabel || 'منحنی داینو');
    const vehicleModel = String(data.vehicleModel || '');
    const ecuModel = String(data.ecuModel || '');
    const peakStockHp = data.peakStockHp ?? '—';
    const peakTunedHp = data.peakTunedHp ?? '—';
    const peakStockTq = data.peakStockTorqueNm ?? '—';
    const peakTunedTq = data.peakTunedTorqueNm ?? '—';
    const points = Array.isArray(data.points) ? (data.points as Array<Record<string, unknown>>) : [];

    blocks.push({
      type: 'callout',
      id: `${seqPrefix}_dyno_sum`,
      variant: 'engineering',
      title: `گزارش تست داینو: ${stageLabel}`,
      paragraphs: [
        `**خودرو / ECU:** ${[vehicleModel, ecuModel].filter(Boolean).join(' · ') || 'ثبت‌نشده'}`,
        `**حداکثر توان:** ${peakStockHp} HP (فابریک) ← **${peakTunedHp} HP** (تیون‌شده)`,
        `**حداکثر گشتاور:** ${peakStockTq} Nm (فابریک) ← **${peakTunedTq} Nm** (تیون‌شده)`,
      ],
    });

    if (points.length > 0) {
      blocks.push({
        type: 'table',
        id: `${seqPrefix}_dyno_pts`,
        caption: `داده نقاط منحنی داینو — ${stageLabel}`,
        headers: ['دور موتور (RPM)', 'توان فابریک (HP)', 'توان تیون (HP)', 'گشتاور فابریک (Nm)', 'گشتاور تیون (Nm)', 'AFR تیون'],
        rows: points.slice(0, 14).map((pt) => [
          String(pt.rpm ?? '—'),
          String(pt.stockHp ?? '—'),
          String(pt.tunedHp ?? '—'),
          String(pt.stockTorqueNm ?? '—'),
          String(pt.tunedTorqueNm ?? '—'),
          String(pt.tunedAfr ?? '—'),
        ]),
      });
    }
  } else if (rendererType === 'native-mermaid' || rendererType === 'sanitized-svg') {
    const titleFa = String(data.titleFa || data.title || 'نمودار فرآیند مهندسی');
    const descriptionFa = typeof data.descriptionFa === 'string' ? data.descriptionFa : '';
    const mermaidCode = typeof data.mermaidCode === 'string' ? data.mermaidCode : '';
    const nodeLabels: string[] = [];
    if (mermaidCode) {
      const rx = /\["([^"]+)"\]/g;
      let m: RegExpExecArray | null;
      while ((m = rx.exec(mermaidCode)) !== null) {
        const clean = m[1].replace(/<br\s*\/?>/gi, ' — ').trim();
        if (clean) nodeLabels.push(`• ${clean}`);
      }
    }
    blocks.push({
      type: 'callout',
      id: `${seqPrefix}_diag`,
      variant: 'project',
      title: `دیاگرام و فلوچارت: ${titleFa}`,
      paragraphs: [
        ...(descriptionFa ? [descriptionFa] : []),
        ...(nodeLabels.length > 0 ? nodeLabels.slice(0, 12) : ['گراف فنی این بخش در نسخه تعاملی وب به صورت وکتور با کیفیت بالا قابل مشاهده است.']),
      ],
    });
  }

  return blocks;
}

export function buildParsedBookForEncyclopedia(params: {
  volumes: MasterVolumeRow[];
  chapters: MasterChapterRow[];
  units: MasterKnowledgeUnitRow[];
  volumeId?: string;
  assetLoader?: LocalAssetLoader;
}): ParsedBook {
  const targetVolumes = (params.volumeId
    ? params.volumes.filter((v) => v.id === params.volumeId)
    : params.volumes.filter((v) => v.status === 'published')
  ).sort((a, b) => a.volumeNumber - b.volumeNumber);

  const activeVerified = params.units.filter(
    (u) => u.lifecycleStatus === 'active' && u.verificationStatus !== 'rejected'
  );
  const loadAsset: LocalAssetLoader = params.assetLoader ?? loadPublicImageAsDataUrl;

  const isSingleVolume = Boolean(params.volumeId && targetVolumes.length === 1);
  const singleVol = isSingleVolume ? targetVolumes[0] : null;
  const bookTitle = singleVol ? singleVol.title : 'دایرةالمعارف مرجع جامع مهندسی و عیب‌یابی خودرو';
  const domainLabel = singleVol
    ? getAutomotiveDomainDefinition(singleVol.automotiveDomain as never)?.titleFa || ''
    : '';
  const bookSubtitle = singleVol
    ? `${domainLabel ? `${domainLabel} · ` : ''}نسخه صفحه‌آرایی‌شده مهندسی (راست‌چین کامل با ایزولاسیون BiDi داده‌های فنی)`
    : 'مجموعه جامع مراجع مهندسی، عیب‌یابی، سخت‌افزار ECU و کالیبراسیون WinOLS';

  const volumesNodes: VolumeNode[] = [];
  const chaptersNodes: ChapterNode[] = [];
  const tableIndex: TableIndexEntry[] = [];
  const cheatSheets: CheatSheetEntry[] = [];
  const glossaryEntries: Array<{ term: string; definition: string; chapters: number[] }> = [];
  const sourceFileSet = new Set<string>();
  let totalWords = 0;
  let globalChapterCounter = 0;
  let imgSeq = 0;

  for (const vol of targetVolumes) {
    volumesNodes.push({
      id: vol.id,
      index: vol.volumeNumber,
      title: vol.title,
      subtitle: vol.description || undefined,
    });

    const volChapters = params.chapters
      .filter((c) => c.volumeId === vol.id)
      .sort((a, b) => a.pedagogicalRank - b.pedagogicalRank || a.orderIndex - b.orderIndex);

    for (const ch of volChapters) {
      globalChapterCounter += 1;
      const chUnits = activeVerified
        .filter((u) => u.chapterId === ch.id)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

      const introBlocks: ContentBlock[] = [];
      const sections: SectionNode[] = [];
      const contributorSet = new Set<string>();
      const chSourceSet = new Set<string>();
      let chWordCount = 0;

      if (ch.shortSummary?.trim()) {
        introBlocks.push({
          type: 'callout',
          id: `ch_summary_${ch.id}`,
          variant: 'concept',
          title: 'چکیده و هدف مهندسی فصل',
          paragraphs: [ch.shortSummary.trim()],
        });
      }

      if (chUnits.length === 0) {
        introBlocks.push({
          type: 'callout',
          id: `ch_outline_${ch.id}`,
          variant: 'project',
          title: 'ساختار و وضعیت تکمیل فصل',
          paragraphs: [
            'سرفصل رسمی این فصل در کتاب مرجع تعریف شده و آماده دریافت مستندات فنی، جداول مهندسی و فایل‌های کالیبراسیون تیم است.',
          ],
        });
      } else {
        for (let uIdx = 0; uIdx < chUnits.length; uIdx++) {
          const u = chUnits[uIdx];
          const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
          const contributorName = String(
            meta.contributorDisplayName || meta.contributorEmail || 'تیم مهندسی خودرو'
          );
          contributorSet.add(contributorName);
          const srcName = String(meta.sourceFileName || '').trim();
          if (srcName) {
            chSourceSet.add(srcName);
            sourceFileSet.add(srcName);
          }

          chWordCount +=
            u.wordCount ||
            u.cleanText
              .trim()
              .split(/\s+/)
              .filter(Boolean).length;

          // 1. Embed local high-resolution technical figures cleanly (e.g. Vol 4 hardware photos & Vol 1–9 diagrams)
          if (Array.isArray(meta.figureAssets)) {
            for (const rawFig of meta.figureAssets as Array<Record<string, unknown>>) {
              const src = String(rawFig.src || '');
              const caption = String(rawFig.captionFa || rawFig.altFa || 'تصویر مرجع سخت‌افزار');
              const connectionFa =
                typeof rawFig.connectionFa === 'string' ? rawFig.connectionFa.trim() : '';
              const inspectionGuideFa =
                typeof rawFig.inspectionGuideFa === 'string' ? rawFig.inspectionGuideFa.trim() : '';
              const loaded = loadAsset(src);
              if (loaded) {
                const imgBlock: EmbeddedImageBlock = {
                  type: 'image',
                  id: `fig_${ch.id}_${++imgSeq}`,
                  dataUrl: loaded.dataUrl,
                  mimeType: loaded.mimeType,
                  caption,
                  widthPx: loaded.widthPx,
                  heightPx: loaded.heightPx,
                };
                const targetArr =
                  sections.length > 0 ? sections[sections.length - 1].blocks : introBlocks;
                targetArr.push(imgBlock);

                if (connectionFa || inspectionGuideFa) {
                  targetArr.push({
                    type: 'callout',
                    id: `fig_guide_${ch.id}_${imgSeq}`,
                    variant: 'concept',
                    title: 'راهنمای بررسی تصویر و پیوند با متن',
                    paragraphs: [
                      ...(connectionFa ? [connectionFa] : []),
                      ...(inspectionGuideFa ? [`**چه چیزهایی را در تصویر ببینید:** ${inspectionGuideFa}`] : []),
                    ],
                  });
                }
              }
            }
          }

          // 2. Parse Markdown content into structured Sections & Blocks
          const { cleanMarkdown } = stripBase64ImagesFromMarkdown(u.cleanText);
          const preparedUnitMd = `# سرمقاله\n\n${demoteInternalH1Headings(cleanMarkdown.trim())}`;
          const parsedUnit = parseMarkdownDocument(preparedUnitMd, srcName || `${ch.id}.md`);

          for (const parsedCh of parsedUnit.chapters) {
            for (const b of parsedCh.introBlocks) {
              if (sections.length > 0) {
                sections[sections.length - 1].blocks.push(b);
              } else {
                introBlocks.push(b);
              }
            }
            for (const sec of parsedCh.sections) {
              sections.push({
                ...sec,
                id: `${u.id}_${sec.id}`,
                numberLabel: sec.numberLabel || toPersianDigits(sections.length + 1),
              });
            }
          }
          for (const g of parsedUnit.glossary || []) {
            glossaryEntries.push({
              term: g.term,
              definition: g.definition,
              chapters: [globalChapterCounter],
            });
          }

          // 3. Embed Valeo J34 (or other calibration) Before/After screenshot pairs!
          if (Array.isArray(meta.calibrationComparisons)) {
            for (const rawPair of meta.calibrationComparisons as Array<Record<string, unknown>>) {
              const mapName = String(rawPair.mapName || 'جدول کالیبراسیون');
              const dimensions = String(rawPair.dimensions || '');
              const summaryFa = String(rawPair.summaryFa || '');
              const safetyWarningFa =
                typeof rawPair.safetyWarningFa === 'string' ? rawPair.safetyWarningFa : '';

              const pairSectionBlocks: ContentBlock[] = [];
              if (summaryFa || safetyWarningFa) {
                pairSectionBlocks.push({
                  type: 'callout',
                  id: `pair_info_${ch.id}_${++imgSeq}`,
                  variant: safetyWarningFa ? 'warning' : 'engineering',
                  title: `تحلیل کالیبراسیون: ${mapName} (${dimensions})`,
                  paragraphs: [
                    ...(summaryFa ? [summaryFa] : []),
                    ...(safetyWarningFa ? [`**هشدار:** ${safetyWarningFa}`] : []),
                  ],
                });
              }

              const beforeImg = loadAsset(String(rawPair.beforeImagePath || ''));
              if (beforeImg) {
                pairSectionBlocks.push({
                  type: 'image',
                  id: `pair_before_${ch.id}_${++imgSeq}`,
                  dataUrl: beforeImg.dataUrl,
                  mimeType: beforeImg.mimeType,
                  caption: String(rawPair.beforeCaptionFa || `${mapName} — قبل از تغییر (ORI)`),
                  widthPx: beforeImg.widthPx,
                  heightPx: beforeImg.heightPx,
                });
              }
              const afterImg = loadAsset(String(rawPair.afterImagePath || ''));
              if (afterImg) {
                pairSectionBlocks.push({
                  type: 'image',
                  id: `pair_after_${ch.id}_${++imgSeq}`,
                  dataUrl: afterImg.dataUrl,
                  mimeType: afterImg.mimeType,
                  caption: String(rawPair.afterCaptionFa || `${mapName} — بعد از تغییر / Diff`),
                  widthPx: afterImg.widthPx,
                  heightPx: afterImg.heightPx,
                });
              }

              if (pairSectionBlocks.length > 0) {
                sections.push({
                  id: `sec_pair_${u.id}_${imgSeq}`,
                  numberLabel: toPersianDigits(sections.length + 1),
                  title: `مقایسه تصویری ${mapName} (${dimensions})`,
                  originalTitle: mapName,
                  blocks: pairSectionBlocks,
                });
              }
            }
          }

          // 4. Convert declarative A2UI Visual Payloads into crisp Word Tables & Callouts
          if (Array.isArray(meta.visualPayloads)) {
            for (let vIdx = 0; vIdx < meta.visualPayloads.length; vIdx++) {
              const vp = meta.visualPayloads[vIdx] as Record<string, unknown>;
              const vpBlocks = buildVisualPayloadDocxBlocks(vp, `${u.id}_vp${vIdx}`);
              if (vpBlocks.length > 0) {
                if (sections.length > 0) {
                  sections[sections.length - 1].blocks.push(...vpBlocks);
                } else {
                  introBlocks.push(...vpBlocks);
                }
              }
            }
          }

          // 4.5 Render grounded WEB_SEARCH technical figure placement guides
          if (Array.isArray(meta.webFigures)) {
            for (let wfIdx = 0; wfIdx < meta.webFigures.length; wfIdx++) {
              const wf = meta.webFigures[wfIdx] as Record<string, unknown>;
              const figBlock: FigureBlock = {
                type: 'figure',
                id: `webf_${u.id}_${wfIdx}`,
                imageStrategy: 'WEB_SEARCH',
                caption: String(wf.caption || 'تصویر مرجع تکمیلی'),
                description: String(wf.description || ''),
                searchQuery: typeof wf.searchQuery === 'string' ? wf.searchQuery : undefined,
                sourceTitle: typeof wf.sourceTitle === 'string' ? wf.sourceTitle : undefined,
                sourceUri: typeof wf.sourceUri === 'string' ? wf.sourceUri : undefined,
              };
              if (sections.length > 0) {
                sections[sections.length - 1].blocks.push(figBlock);
              } else {
                introBlocks.push(figBlock);
              }
            }
          }

          // 5. Render Cross-References cleanly at end of chapter/unit
          if (Array.isArray(meta.crossReferences) && meta.crossReferences.length > 0) {
            const refLines = (meta.crossReferences as Array<Record<string, unknown>>).map((r) => {
              const lbl = String(r.labelFa || r.targetLabelFa || r.targetTitleFa || r.targetVolumeId || '');
              const reason = String(r.relationFa || r.reasonFa || r.descriptionFa || '');
              return `↗ **${lbl}**${reason ? ` — ${reason}` : ''}`;
            });
            const xrefBox: ContentBlock = {
              type: 'callout',
              id: `xref_${u.id}`,
              variant: 'revision',
              title: 'ارجاعات متقابل دانشنامه‌ای',
              paragraphs: refLines,
            };
            if (sections.length > 0) {
              sections[sections.length - 1].blocks.push(xrefBox);
            } else {
              introBlocks.push(xrefBox);
            }
          }
        }
      }

      totalWords += Math.max(ch.wordCount || 0, chWordCount);

      const effectiveSourceLabel =
        Array.from(chSourceSet).slice(0, 3).join('، ') || vol.title;

      chaptersNodes.push({
        id: ch.id,
        chapterNumber: globalChapterCounter,
        title: ch.title,
        volumeIndex: vol.volumeNumber,
        volumeTitle: vol.title,
        meta: [
          { label: 'جلد مرجع', value: vol.title },
          {
            label: 'حجم و وضعیت',
            value:
              chUnits.length > 0
                ? `${toPersianDigits(chUnits.length)} واحد تأییدشده · حدود ${toPersianDigits(Math.max(ch.wordCount || 0, chWordCount))} کلمه`
                : 'فصل ساختاریافته پایه (آماده تکمیل تیم)',
          },
          {
            label: 'مؤلف و مشارکت‌کننده',
            value:
              Array.from(contributorSet).slice(0, 3).join('، ') ||
              'حسین روستا (hossein.roosta.90@gmail.com)',
          },
          ...(chSourceSet.size > 0
            ? [{ label: 'منبع فنی مبنا', value: Array.from(chSourceSet).slice(0, 4).join('، ') }]
            : []),
        ],
        introBlocks,
        sections,
        sourceFileName: effectiveSourceLabel,
      });
    }
  }

  const allSourceNames = Array.from(sourceFileSet);
  const displaySources =
    allSourceNames.length > 0
      ? allSourceNames.slice(0, 6)
      : [singleVol ? singleVol.title : 'دایرةالمعارف مرجع خودرو'];

  const rawBook: ParsedBook = {
    title: bookTitle,
    subtitle: bookSubtitle,
    editionNote: `مجموعه ${toPersianDigits(totalWords)} کلمه · تهیه و تدوین در استودیو مرجع تخصصی خودرو`,
    sourceFiles: displaySources,
    volumes: volumesNodes,
    chapters: chaptersNodes,
    footnotes: [],
    glossary: glossaryEntries.slice(0, 350),
    tableIndex: [],
    cheatSheets: [],
    visualSuggestions: [],
    sourceMapRows: [],
  };

  // Pedagogically enrich every populated chapter cleanly (Q&A, checklists, scenarios, tables, figure guides, readable breaks)
  const enrichedBook = enrichBookPedagogyForDocx(rawBook);

  // Recompute authoritative Table Index & Master Cheat Sheet after enrichment
  for (const ch of enrichedBook.chapters) {
    const allBlocks: ContentBlock[] = [
      ...ch.introBlocks,
      ...ch.sections.flatMap((s) => s.blocks),
    ];
    let chTableSeq = 0;
    const chapterHighlights: string[] = [];
    for (const blk of allBlocks) {
      if (blk.type === 'table') {
        chTableSeq += 1;
        const tblNum = `${toPersianDigits(ch.chapterNumber)}-${toPersianDigits(chTableSeq)}`;
        tableIndex.push({
          tableNumber: tblNum,
          caption: (blk as TableBlock).caption || `جدول ${tblNum}`,
          chapterNumber: ch.chapterNumber,
          chapterTitle: ch.title,
          sectionTitle: ch.title,
        });
      } else if (blk.type === 'callout' && blk.variant === 'warning' && chapterHighlights.length < 2) {
        const text = blk.paragraphs.join(' ').trim();
        if (text) chapterHighlights.push(text.slice(0, 220));
      }
    }
    if (chapterHighlights.length > 0) {
      cheatSheets.push({
        id: `cs_${ch.id}`,
        chapterNumber: ch.chapterNumber,
        chapterTitle: ch.title,
        title: ch.title,
        highlights: chapterHighlights,
      });
    }
  }

  return {
    ...enrichedBook,
    tableIndex,
    cheatSheets,
  };
}

export function compileEncyclopediaToMarkdown(params: {
  volumes: MasterVolumeRow[];
  chapters: MasterChapterRow[];
  units: MasterKnowledgeUnitRow[];
  volumeId?: string;
}): string {
  const targetVolumes = (params.volumeId
    ? params.volumes.filter((v) => v.id === params.volumeId)
    : params.volumes.filter((v) => v.status === 'published')
  ).sort((a, b) => a.volumeNumber - b.volumeNumber);

  const activeVerified = params.units.filter(
    (u) => u.lifecycleStatus === 'active' && u.verificationStatus === 'verified'
  );

  const lines: string[] = [
    '# دایرةالمعارف مرجع جامع مهندسی و عیب‌یابی خودرو',
    '',
    '> **نسخه کامپایل‌شده از پایگاه‌داده مرجع:** این خروجی صرفاً شامل واحدهای دانش تأییدشده (Verified) بدون داده شخصی (PII) و بدون باینری خام است.',
    '',
  ];

  if (targetVolumes.length === 0) {
    lines.push('هنوز هیچ جلد منتشرشده‌ای در دایرةالمعارف مرجع ثبت نشده است.');
    return lines.join('\n');
  }

  // Table of Contents
  lines.push('## فهرست مجلدات و فصل‌ها', '');
  for (const vol of targetVolumes) {
    lines.push(`- **${vol.title}** (${vol.wordCount} کلمه · حدود ${vol.estimatedPages} صفحه)`);
    const volChapters = params.chapters
      .filter((c) => c.volumeId === vol.id)
      .sort((a, b) => a.pedagogicalRank - b.pedagogicalRank || a.orderIndex - b.orderIndex);
    for (const ch of volChapters) {
      lines.push(`  - ${ch.title}`);
    }
  }
  lines.push('');

  for (const vol of targetVolumes) {
    lines.push(`# ${vol.title}`, '');
    if (vol.description) {
      lines.push(`> ${vol.description}`, '');
    }

    const volChapters = params.chapters
      .filter((c) => c.volumeId === vol.id)
      .sort((a, b) => a.pedagogicalRank - b.pedagogicalRank || a.orderIndex - b.orderIndex);

    for (const ch of volChapters) {
      const chUnits = activeVerified.filter((u) => u.chapterId === ch.id);
      if (chUnits.length === 0) continue;
      lines.push(`## ${ch.title}`, '');
      for (const u of chUnits) {
        const { cleanMarkdown } = stripBase64ImagesFromMarkdown(u.cleanText);
        lines.push(cleanMarkdown.trim(), '');
      }
    }
  }

  return applyMarkdownBidiIsolates(lines.join('\n'));
}

/**
 * Compiles verified Master Encyclopedia volumes/chapters directly into a polished RTL Persian `.docx`
 * with embedded high-resolution figures, Valeo J34 before/after screenshots, RTL tables,
 * architectural cover page, pre-rendered RTL Table of Contents, and `<w:rtl w:val="0"/>` BiDi runs.
 */
export async function compileEncyclopediaToDocxBuffer(params: {
  volumes: MasterVolumeRow[];
  chapters: MasterChapterRow[];
  units: MasterKnowledgeUnitRow[];
  volumeId?: string;
  assetLoader?: LocalAssetLoader;
}): Promise<Uint8Array> {
  const parsed = buildParsedBookForEncyclopedia(params);
  const isSingleVolume = Boolean(params.volumeId);

  return generateDocxUint8Array(parsed, {
    ...DEFAULT_DOCX_CONFIG,
    includeCoverPage: true,
    includeAutoToc: true,
    includeVolumeDividers: !isSingleVolume,
    includeChapterMetaCards: true,
    includeVisualSuggestions: false,
    includeMasterCheatSheet: parsed.cheatSheets.length > 0,
    includeListOfTables: parsed.tableIndex.length > 0,
    includeGlossary: parsed.glossary.length > 0,
    includeFootnotesSection: parsed.footnotes.length > 0,
    includeHeadersAndFooters: true,
  });
}

// ============================================================================
// EXTRACT CALIBRATION MAPS FROM KNOWLEDGE UNITS
// ============================================================================

export function extractCalibrationMapsFromUnits(
  units: MasterKnowledgeUnitRow[]
): StrictCalibrationMapSpec[] {
  const byKey = new Map<string, StrictCalibrationMapSpec>();

  for (const unit of units) {
    if (unit.lifecycleStatus !== 'active' || unit.verificationStatus !== 'verified') continue;
    const meta = unit.technicalMetadataJson as
      | { extractedMaps?: Partial<StrictCalibrationMapSpec>[] }
      | null
      | undefined;

    if (Array.isArray(meta?.extractedMaps)) {
      for (const rawMap of meta.extractedMaps) {
        if (!rawMap?.hexAddress) continue;
        const normalized = normalizeRemapMapRecord({
          ...rawMap,
          hexAddress: rawMap.hexAddress,
          evidenceTier: rawMap.evidenceTier ?? (unit.evidenceTier as StrictCalibrationMapSpec['evidenceTier']),
        });
        byKey.set(`${normalized.hexAddress}:${normalized.mapName}`, normalized);
      }
    }

    // Also detect explicit hex address mentions with dimensions in unit text (as text_or_screenshot_reported)
    const hexDimRegex = /\b(0x[0-9A-Fa-f]{4,})\b[^\n]{0,80}?(\d{1,2})\s*[xX×]\s*(\d{1,2})/g;
    let m: RegExpExecArray | null;
    while ((m = hexDimRegex.exec(unit.cleanText)) !== null) {
      const hex = `0x${m[1].replace(/^0x/i, '').toUpperCase()}`;
      const cols = Number(m[2]);
      const rows = Number(m[3]);
      const keyPrefix = `${hex}:`;
      const alreadyExists = Array.from(byKey.keys()).some((k) => k.startsWith(keyPrefix));
      if (alreadyExists) continue;

      const nearby = unit.cleanText.slice(Math.max(0, m.index - 40), m.index + 120);
      const nameMatch = nearby.match(/\b(KFZWOP|KFZW|LAMFA|LDRXN|KFMIRL|KFMIOP|KFLBTS|KFMRES)\b/i);
      const bitsMatch = nearby.match(/\b(8|16|32)[-\s]*bit\b/i);
      const orderMatch = nearby.match(/\b(HiLo|LoHi)\b/i);

      const normalized = normalizeRemapMapRecord({
        hexAddress: hex,
        mapName: nameMatch?.[1]?.toUpperCase() ?? '',
        cols,
        rows,
        dimensions: `${cols}x${rows}`,
        bitWidth: bitsMatch ? (Number(bitsMatch[1]) as 8 | 16 | 32) : null,
        byteOrder: orderMatch
          ? orderMatch[1].toLowerCase() === 'hilo'
            ? 'HiLo'
            : 'LoHi'
          : null,
        stockValue: null,
        safeChangeRange: null,
        evidenceTier: 'text_or_screenshot_reported',
      });
      byKey.set(`${normalized.hexAddress}:${normalized.mapName}`, normalized);
    }
  }

  return Array.from(byKey.values());
}

// ============================================================================
// REAL WINOLS 2.24 & 5 COMPATIBLE ASAP2 v1.60 (.a2l) EXPORTER + VALIDATOR
// ============================================================================

function sanitizeAsap2Ident(name: string, fallbackHex: string): string {
  const cleaned = name
    .replace(/[^A-Za-z0-9_]/g, '_')
    .replace(/^_+/, '')
    .slice(0, 64);
  if (!cleaned || /^[0-9]/.test(cleaned)) {
    return `UNKNOWN_MAP_${fallbackHex.replace(/^0x/i, '')}`;
  }
  return cleaned;
}

export function isMapCompleteForAsap2(map: StrictCalibrationMapSpec): {
  complete: boolean;
  missingFields: string[];
} {
  const missing: string[] = [];
  if (!/^0x[0-9A-Fa-f]+$/.test(map.hexAddress)) missing.push('hexAddress');
  if (!map.rows || !map.cols || map.rows <= 0 || map.cols <= 0) missing.push('dimensions');
  if (!map.bitWidth) missing.push('bitWidth');
  if (map.factor === null || !Number.isFinite(map.factor)) missing.push('factor');
  if (map.offset === null || !Number.isFinite(map.offset)) missing.push('offset');
  return { complete: missing.length === 0, missingFields: missing };
}

export function validateAsap2Syntax(a2lContent: string): {
  valid: boolean;
  errors: string[];
  characteristicCount: number;
} {
  const errors: string[] = [];
  if (!/ASAP2_VERSION\s+1\s+(?:51|60|61|71)/.test(a2lContent)) {
    errors.push('Missing valid ASAP2_VERSION header (expected 1 51 or 1 60).');
  }

  const stack: string[] = [];
  const tokenRegex = /\/(begin|end)\s+([A-Z0-9_]+)/g;
  let m: RegExpExecArray | null;
  let characteristicCount = 0;

  while ((m = tokenRegex.exec(a2lContent)) !== null) {
    const kind = m[1];
    const blockName = m[2];
    if (kind === 'begin') {
      stack.push(blockName);
      if (blockName === 'CHARACTERISTIC') characteristicCount += 1;
    } else {
      const top = stack.pop();
      if (top !== blockName) {
        errors.push(`Mismatched /end ${blockName} (expected /end ${top ?? 'NONE'}).`);
      }
    }
  }

  if (stack.length > 0) {
    errors.push(`Unclosed ASAP2 blocks: ${stack.join(', ')}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    characteristicCount,
  };
}

/**
 * Generates a real, syntax-validated ASAP2 v1.60 (.a2l) compatible with WinOLS 2.24 & 5.
 * Strictly exports ONLY maps with complete address, dimensions, bit-width, factor, and offset.
 * Incomplete maps are listed in `excludedMaps` rather than guessed or fabricated!
 */
export function generateValidatedAsap2A2l(
  maps: StrictCalibrationMapSpec[],
  projectTitle = 'Automotive_Master_Calibration'
): {
  a2lContent: string;
  exportedCount: number;
  excludedMaps: Array<{ mapName: string; hexAddress: string; missingFields: string[] }>;
  validation: ReturnType<typeof validateAsap2Syntax>;
} {
  const safeProj = sanitizeAsap2Ident(projectTitle, 'PROJ');
  const exported: StrictCalibrationMapSpec[] = [];
  const excludedMaps: Array<{ mapName: string; hexAddress: string; missingFields: string[] }> = [];

  for (const map of maps) {
    const check = isMapCompleteForAsap2(map);
    if (check.complete) {
      exported.push(map);
    } else {
      excludedMaps.push({
        mapName: map.mapName,
        hexAddress: map.hexAddress,
        missingFields: check.missingFields,
      });
    }
  }

  const lines: string[] = [
    'ASAP2_VERSION 1 60',
    `/begin PROJECT ${safeProj} "Exported from Master Automotive Encyclopedia — Human Review Required (NOT flash-ready)"`,
    '  /begin HEADER "Verified Complete Maps Only — Strict Null Policy Enforced"',
    '    VERSION "1.60"',
    '  /end HEADER',
    '  /begin MODULE ECU_CALIBRATION "WinOLS 2.24 / WinOLS 5 Compatible ASAP2"',
    '    /begin MOD_COMMON "Standard Calibration Layout"',
    '      BYTE_ORDER MSB_FIRST',
    '      ALIGNMENT_BYTE 1',
    '      ALIGNMENT_WORD 2',
    '      ALIGNMENT_LONG 4',
    '    /end MOD_COMMON',
    '    /begin RECORD_LAYOUT RL_UBYTE_8 FNC_VALUES 1 UBYTE ROW_DIR DIRECT /end RECORD_LAYOUT',
    '    /begin RECORD_LAYOUT RL_SBYTE_8 FNC_VALUES 1 SBYTE ROW_DIR DIRECT /end RECORD_LAYOUT',
    '    /begin RECORD_LAYOUT RL_UWORD_16 FNC_VALUES 1 UWORD ROW_DIR DIRECT /end RECORD_LAYOUT',
    '    /begin RECORD_LAYOUT RL_SWORD_16 FNC_VALUES 1 SWORD ROW_DIR DIRECT /end RECORD_LAYOUT',
    '    /begin RECORD_LAYOUT RL_ULONG_32 FNC_VALUES 1 ULONG ROW_DIR DIRECT /end RECORD_LAYOUT',
    '    /begin RECORD_LAYOUT RL_SLONG_32 FNC_VALUES 1 SLONG ROW_DIR DIRECT /end RECORD_LAYOUT',
  ];

  const usedIdents = new Set<string>();
  exported.forEach((map, idx) => {
    const baseIdent = sanitizeAsap2Ident(map.mapName, map.hexAddress);
    let ident = baseIdent;
    let dupCounter = 2;
    while (usedIdents.has(ident)) {
      ident = `${baseIdent}_${dupCounter}`;
      dupCounter += 1;
    }
    usedIdents.add(ident);

    const compuId = `CM_${ident}_${idx + 1}`;
    const unitStr = (map.unit ?? '-').replace(/"/g, "'");
    const layoutName =
      map.bitWidth === 32
        ? map.signed
          ? 'RL_SLONG_32'
          : 'RL_ULONG_32'
        : map.bitWidth === 16
        ? map.signed
          ? 'RL_SWORD_16'
          : 'RL_UWORD_16'
        : map.signed
        ? 'RL_SBYTE_8'
        : 'RL_UBYTE_8';
    const charType =
      map.rows === 1 && map.cols === 1
        ? 'VALUE'
        : map.rows === 1 || map.cols === 1
        ? 'CURVE'
        : 'MAP';
    const byteOrderDirective = map.byteOrder === 'LoHi' ? 'MSB_LAST' : 'MSB_FIRST';

    lines.push(
      `    /begin COMPU_METHOD ${compuId} "Linear scaling for ${ident}"`,
      `      LINEAR "%8.4" "${unitStr}"`,
      `      COEFFS_LINEAR ${map.factor} ${map.offset}`,
      '    /end COMPU_METHOD',
      `    /begin CHARACTERISTIC ${ident} "Tier: ${map.evidenceTier} | Human review required"`,
      `      ${charType} ${map.hexAddress} ${layoutName} 0 ${compuId} -100000 100000`,
      `      BYTE_ORDER ${byteOrderDirective}`
    );

    if (charType === 'CURVE') {
      const count = Math.max(map.cols ?? 1, map.rows ?? 1);
      lines.push(
        `      /begin AXIS_DESCR STD_AXIS NO_INPUT_QUANTITY NO_COMPU_METHOD ${count} 0 ${count}`,
        '      /end AXIS_DESCR'
      );
    } else if (charType === 'MAP') {
      lines.push(
        `      /begin AXIS_DESCR STD_AXIS NO_INPUT_QUANTITY NO_COMPU_METHOD ${map.cols} 0 ${map.cols}`,
        '      /end AXIS_DESCR',
        `      /begin AXIS_DESCR STD_AXIS NO_INPUT_QUANTITY NO_COMPU_METHOD ${map.rows} 0 ${map.rows}`,
        '      /end AXIS_DESCR'
      );
    }

    lines.push('    /end CHARACTERISTIC');
  });

  lines.push('  /end MODULE', '/end PROJECT');

  const a2lContent = lines.join('\n') + '\n';
  const validation = validateAsap2Syntax(a2lContent);

  return {
    a2lContent,
    exportedCount: exported.length,
    excludedMaps,
    validation,
  };
}

// ============================================================================
// REAL TUNERPRO (.xdf) XML EXPORTER + VALIDATOR
// ============================================================================

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function validateXdfXml(xml: string): { valid: boolean; errors: string[]; tableCount: number } {
  const errors: string[] = [];
  if (!xml.includes('<XDFFORMAT') || !xml.includes('</XDFFORMAT>')) {
    errors.push('Missing root <XDFFORMAT> element.');
  }
  if (!xml.includes('<XDFHEADER>') || !xml.includes('</XDFHEADER>')) {
    errors.push('Missing <XDFHEADER> element.');
  }
  if (!xml.includes('<BASEOFFSET')) {
    errors.push('Missing <BASEOFFSET> definition.');
  }
  const openTables = (xml.match(/<XDFTABLE\b/g) ?? []).length;
  const closeTables = (xml.match(/<\/XDFTABLE>/g) ?? []).length;
  const openConsts = (xml.match(/<XDFCONSTANT\b/g) ?? []).length;
  const closeConsts = (xml.match(/<\/XDFCONSTANT>/g) ?? []).length;
  if (openTables !== closeTables) errors.push('Unbalanced <XDFTABLE> tags.');
  if (openConsts !== closeConsts) errors.push('Unbalanced <XDFCONSTANT> tags.');

  return {
    valid: errors.length === 0,
    errors,
    tableCount: openTables + openConsts,
  };
}

export function generateValidatedTunerProXdf(
  maps: StrictCalibrationMapSpec[],
  projectTitle = 'Automotive Master Calibration',
  baseOffsetHex = '0x0'
): {
  xdfXml: string;
  exportedCount: number;
  validation: ReturnType<typeof validateXdfXml>;
} {
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<XDFFORMAT version="1.60">',
    '  <XDFHEADER>',
    '    <flags>0x1</flags>',
    `    <deftitle>${escapeXml(projectTitle)}</deftitle>`,
    '    <description>Generated by Master Automotive Encyclopedia — Human calibration review required. NOT flash-ready.</description>',
    `    <BASEOFFSET offset="${escapeXml(baseOffsetHex)}" subtract="0" />`,
    '    <DEFAULTS datasizeinbits="16" sigdigits="2" outputtype="1" signed="0" lsbfirst="0" float="0" />',
    '  </XDFHEADER>',
  ];

  let exportedCount = 0;

  maps.forEach((map, idx) => {
    if (!/^0x[0-9A-Fa-f]+$/.test(map.hexAddress)) return;
    exportedCount += 1;

    const uid = `0x${(idx + 1).toString(16).toUpperCase()}`;
    const bits = map.bitWidth ?? 16;
    const typeFlags = (map.signed ? 0x01 : 0x00) | (map.byteOrder === 'LoHi' ? 0x02 : 0x00);
    const typeFlagsHex = `0x${typeFlags.toString(16).padStart(2, '0')}`;
    const factor = map.factor ?? 1;
    const offset = map.offset ?? 0;
    const offsetPart = offset === 0 ? '' : offset > 0 ? `+${offset}` : `${offset}`;
    const equation = `X*${factor}${offsetPart}`;
    const desc = `Evidence Tier: ${map.evidenceTier} | Stock: ${formatStrictNullableField(map.stockValue)} | Safe Range: ${formatStrictNullableField(map.safeChangeRange)} | Human review required`;

    const isConstant = map.rows === 1 && map.cols === 1;
    if (isConstant) {
      lines.push(
        `  <XDFCONSTANT uniqueid="${uid}">`,
        `    <title>${escapeXml(map.mapName)}</title>`,
        `    <description>${escapeXml(desc)}</description>`,
        `    <EMBEDDEDDATA mmedaddress="${map.hexAddress}" mmedelementsizebits="${bits}" mmedtypeflags="${typeFlagsHex}" />`,
        `    <units>${escapeXml(map.unit ?? '-')}</units>`,
        `    <MATH equation="${escapeXml(equation)}"><VAR id="X" /></MATH>`,
        '  </XDFCONSTANT>'
      );
    } else {
      const rows = map.rows ?? 1;
      const cols = map.cols ?? 1;
      lines.push(
        `  <XDFTABLE uniqueid="${uid}" flags="0x0">`,
        `    <title>${escapeXml(map.mapName)}</title>`,
        `    <description>${escapeXml(desc)}</description>`,
        `    <XDFAXIS id="z">`,
        `      <EMBEDDEDDATA mmedaddress="${map.hexAddress}" mmedelementsizebits="${bits}" mmedtypeflags="${typeFlagsHex}" mmedrowcount="${rows}" mmedcolcount="${cols}" />`,
        `      <units>${escapeXml(map.unit ?? '-')}</units>`,
        `      <MATH equation="${escapeXml(equation)}"><VAR id="X" /></MATH>`,
        '    </XDFAXIS>',
        '  </XDFTABLE>'
      );
    }
  });

  lines.push('</XDFFORMAT>');
  const xdfXml = lines.join('\n') + '\n';
  const validation = validateXdfXml(xdfXml);

  return { xdfXml, exportedCount, validation };
}

// ============================================================================
// GOOGLE SHEETS / EXCEL CSV & JSON CALIBRATION SPEC MANIFEST
// ============================================================================

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  const trimmedStart = str.replace(/^[\s\uFEFF]+/, '');
  const isPureSignedNumber = /^[+-]?\d+(?:\.\d+)?%?$/.test(trimmedStart);
  const safe = !isPureSignedNumber && /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function generateGoogleSheetsCalibrationCsv(maps: StrictCalibrationMapSpec[]): string {
  const headers = [
    'نام نقشه (Map Name)',
    'آدرس هگز (Hex Address)',
    'ابعاد (Dimensions)',
    'محور X / Y',
    'بیت و ترتیب بایت (Bit / Byte Order)',
    'ضریب (Factor)',
    'آفست (Offset)',
    'واحد (Unit)',
    'مقدار فابریک (Stock Value)',
    'محدوده تغییر ایمن (Safe Change Range)',
    'سطح سند (evidence_tier)',
    'هشدار بازبینی انسانی (Human Review)',
    'یادداشت فنی',
  ];

  const rows: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const map of maps) {
    const axes =
      map.xAxisLabel || map.yAxisLabel
        ? `${map.xAxisLabel ?? STRICT_NULL_DISPLAY_FA} × ${map.yAxisLabel ?? STRICT_NULL_DISPLAY_FA}`
        : STRICT_NULL_DISPLAY_FA;
    const bitOrder =
      map.bitWidth && map.byteOrder
        ? `${map.bitWidth}-bit ${map.byteOrder}${map.signed === true ? ' Signed' : map.signed === false ? ' Unsigned' : ''}`
        : map.bitWidth
        ? `${map.bitWidth}-bit`
        : STRICT_NULL_DISPLAY_FA;

    const cells = [
      map.mapName,
      map.hexAddress,
      map.dimensions ?? STRICT_NULL_DISPLAY_FA,
      axes,
      bitOrder,
      map.factor !== null ? String(map.factor) : STRICT_NULL_DISPLAY_FA,
      map.offset !== null ? String(map.offset) : STRICT_NULL_DISPLAY_FA,
      map.unit ?? STRICT_NULL_DISPLAY_FA,
      formatStrictNullableField(map.stockValue),
      formatStrictNullableField(map.safeChangeRange),
      map.evidenceTier,
      'نیازمند بازبینی متخصص — آماده فلش مستقیم نیست',
      map.notesFa ?? STRICT_NULL_DISPLAY_FA,
    ];
    rows.push(cells.map(escapeCsvCell).join(','));
  }

  // UTF-8 BOM for clean Persian rendering in Excel & Google Sheets
  return `\uFEFF${rows.join('\n')}\n`;
}

export function generateCalibrationSpecJson(
  maps: StrictCalibrationMapSpec[],
  meta: { projectTitle?: string; volumeCount?: number; unitCount?: number } = {}
): string {
  const manifest = {
    schemaVersion: '1.0.0',
    projectTitle: meta.projectTitle ?? 'Master Automotive Reference Encyclopedia',
    generatedAt: new Date().toISOString(),
    rawBinaryStored: false,
    flashReady: false,
    humanReviewRequired: true,
    safetyWarningFa:
      'این فایل صرفاً مشخصات فنی کالیبراسیون بدون باینری خام است و هیچ‌یک از نقشه‌ها بدون بررسی متخصص روی فایل خودرو آماده فلش مستقیم نیستند.',
    stats: {
      volumeCount: meta.volumeCount ?? 0,
      unitCount: meta.unitCount ?? 0,
      calibrationMapsCount: maps.length,
    },
    maps,
  };
  return JSON.stringify(manifest, null, 2);
}
