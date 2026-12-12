/**
 * Volume 1 (`vol-ref-01-engine-mechanics`) — Canonical 10-Chapter Architecture,
 * Zero-Loss WinOLS Eviction Extractors & Visual Manifest Validator.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildVol1Chapters1To5,
  type Vol1ChapterBlueprint,
} from './vol1Chapters1To5.ts';
import { buildVol1Chapters6To10 } from './vol1Chapters6To10.ts';

export const VOL_01_CANONICAL_ID = 'vol-ref-01-engine-mechanics';

export const VOL1_EXPECTED_CHAPTER_IDS = [
  'vol-ref-01-engine-mechanics-ch-1',
  'vol-ref-01-engine-mechanics-ch-2',
  'vol-ref-01-engine-mechanics-ch-3',
  'vol-ref-01-engine-mechanics-ch-4',
  'vol-ref-01-engine-mechanics-ch-5',
  'vol-ref-01-engine-mechanics-ch-6',
  'vol-ref-01-engine-mechanics-ch-7',
  'vol-ref-01-engine-mechanics-ch-8',
  'vol-ref-01-engine-mechanics-ch-9',
  'vol-ref-01-engine-mechanics-ch-10',
] as const;

export const VOL1_ARCHIVED_SOURCE_CHAPTER_IDS = [
  'ch-remap-01',
  'ch-comb-01-wot-afr-lambda-flame',
  'ch-s5a-torque-chain-knock-plugs',
  'ch-s5a-mechanical-fuel-basemap',
] as const;

export const VOL1_PREVIOUS_BASELINE_WORDS = 30_490;
export const VOL1_10CH_RECONCILE_MARKER = 'vol1-10ch-session1-v1';

export type { Vol1ChapterBlueprint };

export function buildVol1TenChapters(): Vol1ChapterBlueprint[] {
  const ch1to5 = buildVol1Chapters1To5();
  const ch6to10 = buildVol1Chapters6To10();
  return [...ch1to5, ...ch6to10].sort((a, b) => a.orderIndex - b.orderIndex);
}

/**
 * Repairs known LaTeX corruption artifacts inherited from raw scraped sources
 * (specifically `$$Δheta=nimesf$$` or broken `\theta` / `\times` escapes).
 */
export function repairEvictedLatexArtifacts(markdown: string): string {
  return markdown
    .replace(/\$\$\s*Δ\s*heta\s*=\s*n\s*imes\s*f\s*\$\$/gi, '$$\\Delta \\theta = n \\times f$$')
    .replace(/Δ\s*heta\s*=\s*n\s*imes\s*f/gi, '\\Delta \\theta = n \\times f')
    .replace(/\$\$\\Delta\\theta\s*=\s*n\\times\s*f\$\$/gi, '$$\\Delta \\theta = n \\times f$$');
}

/**
 * Zero-Loss extraction of WinOLS calibration sections (`1-6..1-11` + `1-12` knock/timing)
 * out of legacy `ch-remap-01` so Volume 1 remains 100% mechanical/physical
 * while Volume 5 (`vol-ref-05-advanced-remap-winols-ch-2` & `ch-adv-03-knock-lspi-draper`)
 * preserves every formula, parameter, and calibration rule without loss.
 */
export function extractEvictedWinOlsFromRemap01(rawMd: string): {
  fuelAndWinOlsForVol5Ch2: string;
  knockAndAdvanceForVol5Adv03: string;
} {
  const clean = repairEvictedLatexArtifacts((rawMd || '').replace(/\r\n/g, '\n')).trim();
  if (!clean) {
    return { fuelAndWinOlsForVol5Ch2: '', knockAndAdvanceForVol5Adv03: '' };
  }

  const lines = clean.split('\n');
  const sections: Array<{ heading: string; body: string }> = [];
  let currentHeading = '';
  let buf: string[] = [];

  for (const line of lines) {
    if (/^##(?!#)\s+/.test(line.trim())) {
      if (currentHeading || buf.length > 0) {
        sections.push({ heading: currentHeading, body: buf.join('\n').trim() });
      }
      currentHeading = line.trim();
      buf = [line];
    } else {
      buf.push(line);
    }
  }
  if (currentHeading || buf.length > 0) {
    sections.push({ heading: currentHeading, body: buf.join('\n').trim() });
  }

  const winOlsFuelParts: string[] = [];
  const knockAdvanceParts: string[] = [];

  for (const sec of sections) {
    const h = sec.heading;
    if (
      /^##\s+۱-(?:۶|۷|۸|۹)\./.test(h) ||
      /Lambda Min\/Max|WOT Threshold|Start Spark|Warmup/i.test(h)
    ) {
      winOlsFuelParts.push(sec.body);
    } else if (/^##\s+۱-(?:۱۰|۱۱|۱۲)\./.test(h)) {
      knockAdvanceParts.push(sec.body);
    }
  }

  const pointerNotice =
    '> **[انتقال تخصصی زیان‌صفر از مجلد ۱ به مجلد ۵ (`vol1-evicted-winols-zero-loss`)]**: بخش‌های کالیبراسیون نرم‌افزاری WinOLS (`Lambda Min/Max`، `WOT Threshold`، `Start Spark`، `Warmup`، `Cat Heating`، حذف ناک موتور کمپرس ۲۵۰ در WinOLS و اثر دانلود کامل بر حافظه تطبیقی) با حفظ ۱۰۰٪ متون و جداول از فصل ۱ قدیمی به جلد ۵ منتقل شده‌اند تا جلد ۱ منحصراً به مکانیک و فیزیک پیشرانه بپردازد.';

  const fuelAndWinOlsForVol5Ch2 =
    winOlsFuelParts.length > 0
      ? `${pointerNotice}\n\n${winOlsFuelParts.join('\n\n---\n\n')}`
      : '';
  const knockAndAdvanceForVol5Adv03 =
    knockAdvanceParts.length > 0
      ? `${pointerNotice}\n\n${knockAdvanceParts.join('\n\n---\n\n')}`
      : '';

  return {
    fuelAndWinOlsForVol5Ch2,
    knockAndAdvanceForVol5Adv03,
  };
}

/**
 * Zero-Loss extraction of deep WinOLS calibration tables (`LAMFA`, `KFLBTS`, `Optimum Torque`,
 * `Driver's Wish`, Siemens/Bosch WOT calibration strategy) from legacy `ch-comb-01-wot-afr-lambda-flame`
 * and `ch-s5a-torque-chain-knock-plugs` into Volume 5 (`vol-ref-05-advanced-remap-winols-ch-2`).
 */
export function extractEvictedCalibrationDetails(
  combMd: string,
  torqueMd: string
): {
  calibrationTablesForVol5Ch2: string;
  torqueAndSparkNotesForVol5Adv03: string;
} {
  const cleanComb = repairEvictedLatexArtifacts((combMd || '').replace(/\r\n/g, '\n')).trim();
  const cleanTorque = repairEvictedLatexArtifacts((torqueMd || '').replace(/\r\n/g, '\n')).trim();

  const extractHeadingBlocks = (md: string, matchers: RegExp[]): string[] => {
    if (!md) return [];
    const lines = md.split('\n');
    const kept: string[] = [];
    let active = false;
    let activeLevel = 0;

    for (const line of lines) {
      const m = line.trim().match(/^(#{2,4})\s+(.+)$/);
      if (m) {
        const level = m[1].length;
        const matched = matchers.some((rx) => rx.test(line.trim()));
        if (matched) {
          active = true;
          activeLevel = level;
          kept.push(line);
          continue;
        }
        if (active && level <= activeLevel) {
          active = false;
        }
      }
      if (active) kept.push(line);
    }
    return kept.length > 0 ? [kept.join('\n').replace(/\n{3,}/g, '\n\n').trim()] : [];
  };

  const combParts = extractHeadingBlocks(cleanComb, [
    /منطق جداول سوخت بار کامل/i,
    /LAMFA|KFLBTS|معماری بوش|معماری زیمنس/i,
    /تناقض استراتژی کارخانه و تیونینگ در AFR/i,
  ]);

  const torqueFuelParts = extractHeadingBlocks(cleanTorque, [
    /منطق بار موتور|Torque-Based/i,
    /استراتژی‌های کالیبراسیون سوخت/i,
  ]);

  const sparkParts = extractHeadingBlocks(cleanTorque, [
    /فیزیک آوانس جرقه|نقطه MBT/i,
    /تفکیک ناک قابل حل با ریمپ|واترمتانول/i,
  ]);

  const combAndFuelMerged = [...combParts, ...torqueFuelParts].filter(Boolean);
  const banner =
    '> **[کالیبراسیون انتقالی زیان‌صفر از فصول قدیمی جلد ۱ (`ch-comb-01` & `ch-s5a-torque-chain-knock-plugs`)]**';

  return {
    calibrationTablesForVol5Ch2:
      combAndFuelMerged.length > 0 ? `${banner}\n\n${combAndFuelMerged.join('\n\n---\n\n')}` : '',
    torqueAndSparkNotesForVol5Adv03:
      sparkParts.length > 0 ? `${banner}\n\n${sparkParts.join('\n\n---\n\n')}` : '',
  };
}

// ============================================================================
// VISUAL MANIFEST LOADER & VALIDATOR (240 ASSETS + 60 A4 TABLES)
// ============================================================================

export interface Vol1VisualManifestAsset {
  id: string;
  chapter: number;
  sessionTarget: number;
  origin: 'legacy' | 'web' | 'generated' | 'svg';
  localPath: string;
  sourceUrl: string;
  attribution: string;
  sha256: string;
  width: number;
  height: number;
  layout: 'full-width' | 'grid-2col';
  captionFa: string;
  status: 'pending' | 'verified';
}

export interface Vol1VisualManifest {
  schemaVersion: string;
  volumeId: string;
  paperStandard: string;
  lockedAt: string;
  quotas: {
    legacyVerified: number;
    web: number;
    generated: number;
    svg: number;
    totalVisualAssets: number;
    byOrigin: Record<'legacy' | 'web' | 'generated' | 'svg', number>;
    byChapterWeb: Record<string, number>;
    byChapterGenerated: Record<string, number>;
    tables: {
      total: number;
      maxColumnsA4: number;
      byChapter: Record<string, number>;
    };
  };
  assets: Vol1VisualManifestAsset[];
}

export function getVol1VisualManifestPath(): string {
  return path.resolve(process.cwd(), 'src', 'data', 'vol1VisualManifest.json');
}

export function loadVol1VisualManifest(): Vol1VisualManifest {
  const manifestPath = getVol1VisualManifestPath();
  const raw = fs.readFileSync(manifestPath, 'utf8');
  return JSON.parse(raw) as Vol1VisualManifest;
}

export interface Vol1VisualManifestAuditResult {
  valid: boolean;
  totalAssets: number;
  legacyVerifiedCount: number;
  webVerifiedCount: number;
  webPendingCount: number;
  generatedVerifiedCount: number;
  generatedPendingCount: number;
  svgPendingCount: number;
  tableQuotaTotal: number;
  maxColumnsA4: number;
  missingDirectories: string[];
  errors: string[];
}

export function validateVol1VisualManifest(): Vol1VisualManifestAuditResult {
  const errors: string[] = [];
  const manifest = loadVol1VisualManifest();

  const missingDirectories: string[] = [];
  for (const sub of ['web', 'generated', 'svg']) {
    const dir = path.resolve(process.cwd(), 'public', 'assets', 'encyclopedia', 'vol1', sub);
    const keepFile = path.join(dir, '.gitkeep');
    if (!fs.existsSync(dir) || !fs.existsSync(keepFile)) {
      missingDirectories.push(dir);
      errors.push(`Missing Vol 1 visual directory or .gitkeep: ${dir}`);
    }
  }

  let legacyVerifiedCount = 0;
  let webVerifiedCount = 0;
  let webPendingCount = 0;
  let generatedVerifiedCount = 0;
  let generatedPendingCount = 0;
  let svgPendingCount = 0;

  const seenIds = new Set<string>();
  const seenPaths = new Set<string>();

  for (const item of manifest.assets) {
    if (seenIds.has(item.id)) errors.push(`Duplicate manifest asset id: ${item.id}`);
    seenIds.add(item.id);
    if (seenPaths.has(item.localPath)) errors.push(`Duplicate manifest localPath: ${item.localPath}`);
    seenPaths.add(item.localPath);

    if (item.chapter < 1 || item.chapter > 10) {
      errors.push(`Invalid chapter index on asset ${item.id}: ${item.chapter}`);
    }

    if (item.status === 'verified') {
      const diskPath = path.resolve(process.cwd(), 'public', item.localPath.replace(/^\/+/, ''));
      if (!fs.existsSync(diskPath)) {
        errors.push(`Verified asset missing on disk: ${diskPath} (${item.id})`);
      } else {
        const bytes = fs.readFileSync(diskPath);
        if (bytes.byteLength <= 10_000) {
          errors.push(`Verified asset too small: ${diskPath} (${bytes.byteLength} bytes)`);
        }
        const sha = crypto.createHash('sha256').update(bytes).digest('hex');
        if (sha !== item.sha256) {
          errors.push(`Verified asset SHA-256 mismatch on ${item.id}: expected ${item.sha256}, got ${sha}`);
        }
      }

      if (item.origin === 'legacy') legacyVerifiedCount += 1;
      else if (item.origin === 'web') webVerifiedCount += 1;
      else if (item.origin === 'generated') generatedVerifiedCount += 1;
    } else if (item.status === 'pending') {
      if (item.origin === 'web') webPendingCount += 1;
      else if (item.origin === 'generated') generatedPendingCount += 1;
      else if (item.origin === 'svg') {
        svgPendingCount += 1;
        if (item.sessionTarget !== 15) {
          errors.push(`SVG asset ${item.id} must target Session 15`);
        }
      }
    } else {
      errors.push(`Unknown asset status on ${item.id}: ${item.status}`);
    }
  }

  const totalAssets = manifest.assets.length;
  if (totalAssets !== 240) errors.push(`Expected 240 assets in manifest, got ${totalAssets}`);
  if (legacyVerifiedCount !== 11) {
    errors.push(`Expected 11 verified legacy assets, got ${legacyVerifiedCount}`);
  }
  if (webVerifiedCount + webPendingCount !== 164) {
    errors.push(`Expected 164 total web assets, got ${webVerifiedCount + webPendingCount}`);
  }
  if (webVerifiedCount < 70) {
    errors.push(`Expected at least 70 verified web assets for Session 5, got ${webVerifiedCount}`);
  }
  if (generatedVerifiedCount + generatedPendingCount !== 50) {
    errors.push(`Expected 50 total generated assets, got ${generatedVerifiedCount + generatedPendingCount}`);
  }
  if (generatedVerifiedCount < 23) {
    errors.push(`Expected at least 23 verified generated assets for Session 5, got ${generatedVerifiedCount}`);
  }
  if (svgPendingCount !== 15) errors.push(`Expected 15 svg pending assets, got ${svgPendingCount}`);

  const tableByCh = Object.values(manifest.quotas.tables.byChapter || {});
  const tableQuotaTotal = tableByCh.reduce((a, b) => a + b, 0);
  if (tableQuotaTotal !== 60 || manifest.quotas.tables.total !== 60) {
    errors.push(`Expected 60 total table quotas, got ${tableQuotaTotal}`);
  }
  if (manifest.quotas.tables.maxColumnsA4 > 6) {
    errors.push(`A4 max table columns exceeded 6: ${manifest.quotas.tables.maxColumnsA4}`);
  }

  return {
    valid: errors.length === 0,
    totalAssets,
    legacyVerifiedCount,
    webVerifiedCount,
    webPendingCount,
    generatedVerifiedCount,
    generatedPendingCount,
    svgPendingCount,
    tableQuotaTotal,
    maxColumnsA4: manifest.quotas.tables.maxColumnsA4,
    missingDirectories,
    errors,
  };
}
