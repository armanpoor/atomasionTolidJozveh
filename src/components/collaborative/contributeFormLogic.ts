import type { TeamContributionRecord } from '../../lib/collaboration/platformTypes';
import type { ProjectHealthMonitorReport } from '../../lib/masterEncyclopedia/smartClusteringAndHealthMonitor';

export type QuickMarkdownSnippetKind = 'heading' | 'note' | 'code';

export interface TextEditorStats {
  trimmedLength: number;
  wordCount: number;
  remainingCharsForSubmit: number;
  isSubmitReady: boolean;
  isDryRunReady: boolean;
}

export interface SnippetInsertResult {
  nextValue: string;
  nextSelectionStart: number;
  nextSelectionEnd: number;
}

export const MIN_SUBMIT_TEXT_CHARS = 25;
export const MIN_DRY_RUN_TEXT_CHARS = 20;

export function computeTextEditorStats(rawText: string): TextEditorStats {
  const trimmed = rawText.trim();
  const trimmedLength = trimmed.length;
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  const remainingCharsForSubmit = Math.max(0, MIN_SUBMIT_TEXT_CHARS - trimmedLength);
  return {
    trimmedLength,
    wordCount,
    remainingCharsForSubmit,
    isSubmitReady: trimmedLength >= MIN_SUBMIT_TEXT_CHARS,
    isDryRunReady: trimmedLength >= MIN_DRY_RUN_TEXT_CHARS,
  };
}

/**
 * Derives a concise, clean fallback title when the user leaves the optional title field blank.
 * Uses the first Markdown heading or first meaningful line of technical prose.
 */
export function deriveSmartTitleSuggestion(explicitTitle: string, rawText: string): string {
  const cleanExplicit = explicitTitle.trim();
  if (cleanExplicit) return cleanExplicit;

  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const cleaned = line
      .replace(/^#{1,6}\s+/, '')
      .replace(/^>\s*/, '')
      .replace(/\*\*/g, '')
      .replace(/`/g, '')
      .trim();
    if (cleaned.length >= 3) {
      return cleaned.length > 72 ? `${cleaned.slice(0, 69).trimEnd()}...` : cleaned;
    }
  }
  return '';
}

/**
 * Inserts a clean Markdown snippet (heading, technical note callout, or inline/block code)
 * at the active selection range in the textarea.
 */
export function insertMarkdownSnippet(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  kind: QuickMarkdownSnippetKind
): SnippetInsertResult {
  const safeStart = Math.max(0, Math.min(selectionStart, value.length));
  const safeEnd = Math.max(safeStart, Math.min(selectionEnd, value.length));
  const before = value.slice(0, safeStart);
  const selected = value.slice(safeStart, safeEnd);
  const after = value.slice(safeEnd);

  const needsLeadingNewline = before.length > 0 && !before.endsWith('\n');
  const leadBreak = needsLeadingNewline ? '\n' : '';

  const isPlaceholderSelection =
    selected === 'عنوان بخش فنی' ||
    selected === 'نکته عیب‌یابی یا کالیبراسیون را بنویسید' ||
    selected === '0x0000';

  if ((kind === 'heading' || kind === 'note') && isPlaceholderSelection && /#{1,6}\s*$/.test(before)) {
    const linePrefix = kind === 'heading' ? '## عنوان بخش فنی' : '> **نکته فنی:** نکته عیب‌یابی یا کالیبراسیون را بنویسید';
    const placeholderText = kind === 'heading' ? 'عنوان بخش فنی' : 'نکته عیب‌یابی یا کالیبراسیون را بنویسید';
    const nextValue = `${before}${selected}\n${linePrefix}${after}`;
    const caretStart = before.length + selected.length + 1 + (linePrefix.length - placeholderText.length);
    return {
      nextValue,
      nextSelectionStart: caretStart,
      nextSelectionEnd: caretStart + placeholderText.length,
    };
  }

  if (kind === 'heading') {
    const body = selected.trim() || 'عنوان بخش فنی';
    const prefix = `${leadBreak}## `;
    const suffix = after.startsWith('\n') || after.length === 0 ? '' : '\n';
    const nextValue = `${before}${prefix}${body}${suffix}${after}`;
    const caretStart = before.length + prefix.length;
    return {
      nextValue,
      nextSelectionStart: caretStart,
      nextSelectionEnd: caretStart + body.length,
    };
  }

  if (kind === 'note') {
    const body = selected.trim() || 'نکته عیب‌یابی یا کالیبراسیون را بنویسید';
    const prefix = `${leadBreak}> **نکته فنی:** `;
    const suffix = after.startsWith('\n') || after.length === 0 ? '' : '\n';
    const nextValue = `${before}${prefix}${body}${suffix}${after}`;
    const caretStart = before.length + prefix.length;
    return {
      nextValue,
      nextSelectionStart: caretStart,
      nextSelectionEnd: caretStart + body.length,
    };
  }

  // 'code'
  if (selected.includes('\n')) {
    const prefix = `${leadBreak}\`\`\`\n`;
    const suffix = `\n\`\`\`${after.startsWith('\n') || after.length === 0 ? '' : '\n'}`;
    const nextValue = `${before}${prefix}${selected}${suffix}${after}`;
    const caretStart = before.length + prefix.length;
    return {
      nextValue,
      nextSelectionStart: caretStart,
      nextSelectionEnd: caretStart + selected.length,
    };
  }

  const inlineBody = selected || '0x0000';
  const nextValue = `${before}\`${inlineBody}\`${after}`;
  const caretStart = before.length + 1;
  return {
    nextValue,
    nextSelectionStart: caretStart,
    nextSelectionEnd: caretStart + inlineBody.length,
  };
}

/**
 * Determines whether the vehicle/ECU metadata accordion should auto-expand.
 * Auto-expands whenever a WinOLS (.ols / .kp) file is picked or an active wishlist bounty is attached.
 */
export function shouldAutoExpandMetadata(params: {
  isWinolsSelected: boolean;
  hasActiveBounty: boolean;
}): boolean {
  return Boolean(params.isWinolsSelected || params.hasActiveBounty);
}

/**
 * Summarizes filled metadata fields for the collapsed accordion subtitle.
 */
export function summarizeMetadataFields(params: {
  vehicleModel: string;
  ecuModel: string;
  mapList: string;
}): string {
  const parts = [
    params.vehicleModel.trim(),
    params.ecuModel.trim(),
    params.mapList.trim() ? 'فهرست نقشه‌ها' : '',
  ].filter(Boolean);
  return parts.join(' · ');
}

export function formatFileSizeLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(0.1, bytes / 1024).toFixed(1)} KB`;
}

export interface ContributionOutcomeSummary {
  isAccepted: boolean;
  isRejected: boolean;
  isDuplicate: boolean;
  canOpenInLibrary: boolean;
  destinationVolumeTitle: string;
  destinationChapterTitle: string | null;
  driveStatusLabel: string;
  sheetsStatusLabel: string;
}

export function resolveContributionOutcomeSummary(
  contribution: TeamContributionRecord,
  projectHealthReport?: ProjectHealthMonitorReport | null
): ContributionOutcomeSummary {
  const isAccepted =
    contribution.status === 'added' || contribution.status === 'partial_merge';
  const isRejected = contribution.status === 'rejected';
  const isDuplicate = contribution.status === 'duplicate';
  const canOpenInLibrary = Boolean(contribution.detectedVolumeId && !isRejected);

  const destinationChapterTitle =
    projectHealthReport?.primaryCluster?.subChapterTitleFa?.trim() ||
    projectHealthReport?.primaryCluster?.clusterTitleFa?.trim() ||
    null;

  const driveStatusLabel = contribution.driveWebViewLink
    ? 'ذخیره‌شده در Google Drive'
    : isAccepted
      ? 'ذخیره در سامانه (آماده ارسال به Drive)'
      : 'بدون نیاز به آپلود مجدد در Drive';

  const sheetsStatusLabel = contribution.sheetSynced
    ? 'ثبت‌شده در Google Sheets'
    : 'در صف ثبت Google Sheets';

  return {
    isAccepted,
    isRejected,
    isDuplicate,
    canOpenInLibrary,
    destinationVolumeTitle: contribution.detectedVolumeTitle || 'کتابخانه مرجع خودرو',
    destinationChapterTitle,
    driveStatusLabel,
    sheetsStatusLabel,
  };
}
