/**
 * Deterministic Figure Blueprint Engine (Session 5A).
 *
 * Parses all 43 `🖼️ **[شکل X-Y | فایل مرجع: ... | بخش ویدئو: ... | شرح تصویر/اسکرین‌شات مورد نیاز: ...]**`
 * blueprint tags in Lessons 1–10 cleanly (including glued bold-heading lines with zero dropped text),
 * normalizes them to standalone canonical lines, and builds the inspectable & exportable
 * `MissingVisualsManifest` (JSON & Markdown).
 *
 * Zero LLM tokens · 100% deterministic.
 */

import {
  splitLineWithFigureBlueprint,
  type FigureBlueprintEntry,
} from '../masterEncyclopedia/notebook20LessonsPart1Shared.ts';

export interface LessonBlueprintExtractionResult {
  normalizedMarkdown: string;
  blueprints: FigureBlueprintEntry[];
}

/**
 * Scans a lesson's cleaned lines (with original 1-indexed file line numbers),
 * extracts every `🖼️ **[شکل ...]**` blueprint, detaches any glued trailing bold heading
 * cleanly onto its own paragraph without dropping a single character, and returns
 * the normalized Markdown + structured `FigureBlueprintEntry[]`.
 */
export function extractAndNormalizeLessonFigureBlueprints(params: {
  lessonNumber: number;
  targetVolumeId: string;
  targetChapterId: string;
  lines: Array<{ lineNumber: number; text: string }>;
  sessionTag?: 's5a' | 's5b';
}): LessonBlueprintExtractionResult {
  const tag = params.sessionTag || 's5a';
  const outLines: string[] = [];
  const blueprints: FigureBlueprintEntry[] = [];
  let seq = 0;

  for (const item of params.lines) {
    if (!item.text.includes('🖼️')) {
      outLines.push(item.text);
      continue;
    }

    const split = splitLineWithFigureBlueprint(item.text);
    if (!split.blueprint) {
      outLines.push(item.text);
      continue;
    }

    seq += 1;
    const entry: FigureBlueprintEntry = {
      id: `fig-${tag}-l${String(params.lessonNumber).padStart(2, '0')}-${String(seq).padStart(2, '0')}`,
      figureCode: split.blueprint.figureCode,
      lessonNumber: params.lessonNumber,
      targetVolumeId: params.targetVolumeId,
      targetChapterId: params.targetChapterId,
      sourceLineNumber: item.lineNumber,
      referenceVideoFile: split.blueprint.referenceVideoFile,
      videoSection: split.blueprint.videoSection,
      requiredScreenshotDescFa: split.blueprint.requiredScreenshotDescFa,
      status: 'pending_upload',
      rawTag: split.blueprint.rawTag,
    };
    blueprints.push(entry);

    if (split.beforeText) {
      outLines.push(split.beforeText);
      outLines.push('');
    }

    // Emit normalized standalone blueprint tag so MasterUnitRichRenderer & masterExporters render it as a card/box
    outLines.push(split.blueprint.rawTag);

    if (split.afterText) {
      outLines.push('');
      outLines.push(split.afterText);
    }
  }

  return {
    normalizedMarkdown: outLines.join('\n'),
    blueprints,
  };
}

/**
 * Counts all `🖼️` figure blueprint markers inside a raw text slice (used for DeferredToPart2Ledger accounting).
 */
export function countFigureMarkersInText(rawText: string): number {
  const matches = rawText.match(/🖼️/g);
  return matches ? matches.length : 0;
}

/**
 * Exports the Session 5A `MissingVisualsManifest` as a structured Markdown production checklist.
 */
export function exportMissingVisualsManifestMarkdown(
  manifest: FigureBlueprintEntry[]
): string {
  const lines: string[] = [
    '# مانیفست جامع ۴۳ شکل و بلوپرینت تصویری سشن ۵A (MissingVisualsManifest — دروس ۱ تا ۱۰)',
    '',
    `> تعداد کل بلوپرینت‌های استخراج‌شده: **${manifest.length}** شکل · وضعیت فعلی: **در انتظار اسکرین‌شات / تصویر مرجع (Pending Upload)**`,
    '',
    '| ردیف | کد شکل | درس | فصل مقصد | فایل ویدئوی مرجع | بخش ویدئو | شرح تصویر/اسکرین‌شات مورد نیاز | خط منبع |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ];

  manifest.forEach((fig, idx) => {
    const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
    lines.push(
      `| ${idx + 1} | ${esc(fig.figureCode)} | درس ${fig.lessonNumber} | \`${fig.targetChapterId}\` | ${esc(fig.referenceVideoFile)} | ${esc(fig.videoSection)} | ${esc(fig.requiredScreenshotDescFa)} | L${fig.sourceLineNumber} |`
    );
  });

  return lines.join('\n');
}

export function exportMissingVisualsManifestJson(
  manifest: FigureBlueprintEntry[]
): string {
  return JSON.stringify(
    {
      manifestVersion: 'session5a-v1',
      totalFigures: manifest.length,
      pendingCount: manifest.filter((f) => f.status === 'pending_upload').length,
      readyCount: manifest.filter((f) => f.status === 'asset_ready').length,
      items: manifest,
    },
    null,
    2
  );
}

/**
 * Exports the Session 5B `MissingVisualsManifest` (44 Figures, Lessons 11–20) as Markdown & JSON.
 */
export function exportMissingVisualsManifestMarkdownPart2(
  manifest: FigureBlueprintEntry[]
): string {
  const lines: string[] = [
    '# مانیفست جامع ۴۴ شکل و بلوپرینت تصویری سشن ۵B (MissingVisualsManifest — دروس ۱۱ تا ۲۰)',
    '',
    `> تعداد کل بلوپرینت‌های استخراج‌شده: **${manifest.length}** شکل · وضعیت فعلی: **رندر شماتیک برداری SVG فعال + آماده جایگزینی اسکرین‌شات نهایی**`,
    '',
    '| ردیف | کد شکل | درس | فصل مقصد | فایل ویدئوی مرجع | بخش ویدئو | شرح تصویر/اسکرین‌شات مورد نیاز | خط منبع |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ];

  manifest.forEach((fig, idx) => {
    const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
    lines.push(
      `| ${idx + 1} | ${esc(fig.figureCode)} | درس ${fig.lessonNumber} | \`${fig.targetChapterId}\` | ${esc(fig.referenceVideoFile)} | ${esc(fig.videoSection)} | ${esc(fig.requiredScreenshotDescFa)} | L${fig.sourceLineNumber} |`
    );
  });

  return lines.join('\n');
}

export function exportMissingVisualsManifestJsonPart2(
  manifest: FigureBlueprintEntry[]
): string {
  return JSON.stringify(
    {
      manifestVersion: 'session5b-v1',
      totalFigures: manifest.length,
      pendingCount: manifest.filter((f) => f.status === 'pending_upload').length,
      readyCount: manifest.filter((f) => f.status === 'asset_ready').length,
      items: manifest,
    },
    null,
    2
  );
}
