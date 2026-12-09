import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTextEditorStats,
  deriveSmartTitleSuggestion,
  formatFileSizeLabel,
  insertMarkdownSnippet,
  resolveContributionOutcomeSummary,
  shouldAutoExpandMetadata,
  summarizeMetadataFields,
} from './contributeFormLogic';
import type { TeamContributionRecord } from '../../lib/collaboration/platformTypes';

test('computeTextEditorStats calculates words, chars, and submit/dry-run thresholds accurately', () => {
  const short = computeTextEditorStats('  سلام موتور  ');
  assert.equal(short.wordCount, 2);
  assert.equal(short.trimmedLength, 10);
  assert.equal(short.remainingCharsForSubmit, 15);
  assert.equal(short.isSubmitReady, false);
  assert.equal(short.isDryRunReady, false);

  const ready = computeTextEditorStats('عیب‌یابی افت فشار سوخت ریل در موتور TU5 با اسکنر دیاگ');
  assert.equal(ready.isDryRunReady, true);
  assert.equal(ready.isSubmitReady, true);
  assert.equal(ready.remainingCharsForSubmit, 0);
});

test('deriveSmartTitleSuggestion prefers explicit title and extracts clean heading fallback when blank', () => {
  assert.equal(
    deriveSmartTitleSuggestion('عنوان دستی', '## عنوان دیگر\nمتن'),
    'عنوان دستی'
  );
  assert.equal(
    deriveSmartTitleSuggestion('   ', '\n## عیب‌یابی سنسور مپ Bosch ME7.4.4\nتوضیحات فنی'),
    'عیب‌یابی سنسور مپ Bosch ME7.4.4'
  );
  assert.equal(deriveSmartTitleSuggestion('', '   '), '');
});

test('insertMarkdownSnippet inserts heading, technical note, and inline/block code around selection', () => {
  const heading = insertMarkdownSnippet('متن اولیه', 9, 9, 'heading');
  assert.equal(heading.nextValue, 'متن اولیه\n## عنوان بخش فنی');
  assert.equal(
    heading.nextValue.slice(heading.nextSelectionStart, heading.nextSelectionEnd),
    'عنوان بخش فنی'
  );

  const noteInput = 'فشار سوخت ۳.۵ بار است';
  const wrappedNote = insertMarkdownSnippet(noteInput, 0, noteInput.length, 'note');
  assert.equal(wrappedNote.nextValue, '> **نکته فنی:** فشار سوخت ۳.۵ بار است');

  const inlineCode = insertMarkdownSnippet('آدرس هگز ', 10, 10, 'code');
  assert.equal(inlineCode.nextValue, 'آدرس هگز `0x0000`');

  const blockCode = insertMarkdownSnippet('line1\nline2', 0, 11, 'code');
  assert.equal(blockCode.nextValue, '```\nline1\nline2\n```');

  const chainedNote = insertMarkdownSnippet(
    heading.nextValue,
    heading.nextSelectionStart,
    heading.nextSelectionEnd,
    'note'
  );
  assert.equal(
    chainedNote.nextValue,
    'متن اولیه\n## عنوان بخش فنی\n> **نکته فنی:** نکته عیب‌یابی یا کالیبراسیون را بنویسید'
  );
});

test('shouldAutoExpandMetadata and summarizeMetadataFields handle WinOLS and Bounty states', () => {
  assert.equal(shouldAutoExpandMetadata({ isWinolsSelected: false, hasActiveBounty: false }), false);
  assert.equal(shouldAutoExpandMetadata({ isWinolsSelected: true, hasActiveBounty: false }), true);
  assert.equal(shouldAutoExpandMetadata({ isWinolsSelected: false, hasActiveBounty: true }), true);

  assert.equal(
    summarizeMetadataFields({ vehicleModel: 'پژو ۲۰۶', ecuModel: 'ME7.4.4', mapList: 'KFZW' }),
    'پژو ۲۰۶ · ME7.4.4 · فهرست نقشه‌ها'
  );
  assert.equal(
    summarizeMetadataFields({ vehicleModel: ' ', ecuModel: '', mapList: '' }),
    ''
  );
});

test('formatFileSizeLabel formats KB and MB cleanly', () => {
  assert.equal(formatFileSizeLabel(0), '0 KB');
  assert.equal(formatFileSizeLabel(2048), '2.0 KB');
  assert.equal(formatFileSizeLabel(2 * 1024 * 1024), '2.00 MB');
});

test('resolveContributionOutcomeSummary computes accepted destination chapter and workspace states', () => {
  const sampleContribution: TeamContributionRecord = {
    id: 'c1',
    ingestBatchId: 'b1',
    sourceUploadHash: 'hash',
    uploaderUid: 'u1',
    uploaderEmail: 'tech@example.com',
    uploaderDisplayName: 'Tech',
    uploaderType: 'email',
    fileName: 'tu5-notes.md',
    fileExtension: 'md',
    fileCategory: 'text',
    vehicleModel: '206 TU5',
    ecuModel: 'ME7.4.4',
    mapList: null,
    detectedVolumeId: 'vol-ref-09-remap-praktik',
    detectedVolumeTitle: 'جلد ۹: ریمپ و کالیبراسیون عملی ECU',
    detectedDomain: 'remap_tuning',
    newPercent: 85,
    duplicatePercent: 15,
    newUnitsCount: 4,
    mergedUnitsCount: 1,
    duplicateUnitsCount: 1,
    status: 'added',
    statusLabelFa: 'اضافه‌شده به مرجع',
    reasonFa: 'اطلاعات جدید اضافه شد.',
    score: 95,
    scoreBreakdown: { baseNoveltyScore: 95, winolsBonus: 0, bountyBonus: 0 },
    bountyId: null,
    driveFileId: 'drive123',
    driveWebViewLink: 'https://drive.google.com/file/d/drive123/view',
    driveFolderPath: 'اسناد-مرجع/جلد۹',
    sheetSynced: true,
    tokensUsed: 120,
    assetId: null,
    createdAt: '2026-12-08T12:00:00.000Z',
  };

  const summary = resolveContributionOutcomeSummary(sampleContribution, {
    evaluatedAt: '2026-12-08T12:00:00.000Z',
    healthy: true,
    healthScorePercent: 94,
    crossReferenceRoutedCount: 2,
    phoneticCorrectionsCount: 0,
    primaryCluster: {
      familyId: 'general',
      clusterTitleFa: 'خوشه Bosch ME7',
      subChapterTitleFa: 'جداول جرقه و سوخت Bosch ME7.4.4',
    },
    winOls224Audit: {
      tnmChipModel: 'AM29F400BB',
      recommendedBaseOffsetHex: '0x10000',
      architectureLabelFa: 'C167 / 29F400BB',
      issuesCount: 0,
      issues: [],
      factorPreviews: [],
    },
    tokenAccounting: {
      inputHexCount: 3,
      outputHexCount: 3,
      inputDtcCount: 1,
      outputDtcCount: 1,
      zeroLossVerified: true,
    },
    ecuCompletenessSnapshot: [],
    routedLinesPreview: [],
    recommendations: [],
  });

  assert.equal(summary.isAccepted, true);
  assert.equal(summary.canOpenInLibrary, true);
  assert.equal(summary.destinationChapterTitle, 'جداول جرقه و سوخت Bosch ME7.4.4');
  assert.equal(summary.driveStatusLabel, 'ذخیره‌شده در Google Drive');
  assert.equal(summary.sheetsStatusLabel, 'ثبت‌شده در Google Sheets');
});
