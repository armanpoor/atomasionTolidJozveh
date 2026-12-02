import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderTree,
  HardDrive,
  Layers,
  Sparkles,
  X,
} from 'lucide-react';
import type { TeamUploadedAssetRecord } from '../../lib/collaboration/platformTypes';
import type { LiveDriveBrowserEntry } from '../../lib/googleWorkspace';

export interface ProjectVolumeSummaryItem {
  id: string;
  volumeNumber: number;
  title: string;
  wordCount: number;
  chaptersCount: number;
  characterCount?: number;
  docxFileName?: string;
  googleDocUrl?: string | null;
}

export interface DriveProjectSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  volumes: ProjectVolumeSummaryItem[];
  assets: TeamUploadedAssetRecord[];
  liveDriveEntries: LiveDriveBrowserEntry[];
  driveRootFolderName: string;
  driveRootFolderId: string | null;
  workspaceConnected: boolean;
}

export interface SummaryRowItem {
  id: string;
  name: string;
  categoryFa: string;
  folderPath: string;
  sourceType: 'volume' | 'manuscript' | 'asset' | 'drive_file';
  wordCount?: number;
  characterCount?: number;
  sizeBytes?: number;
  estimatedPages: number;
  descriptionFa: string;
  statusFa: string;
  linkUrl?: string;
  formatTag: string;
}

// Iranian technical publishing standards:
// 1 standard A5/Vaziri page = 250 words or ~1,500 characters including spaces
const WORDS_PER_STANDARD_PAGE = 250;
const CHARS_PER_STANDARD_PAGE = 1500;
const BYTES_PER_PDF_PAGE = 45000;
const BYTES_PER_DOC_PAGE = 15000;

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '۰ بایت';
  if (bytes < 1024) return `${bytes} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DriveProjectSummaryModal: React.FC<DriveProjectSummaryModalProps> = ({
  isOpen,
  onClose,
  volumes,
  assets,
  liveDriveEntries,
  driveRootFolderName,
  driveRootFolderId,
}) => {
  const [filter, setFilter] = useState<'all' | 'volumes' | 'files'>('all');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Build the complete, deduplicated list of identified project contents
  const summaryRows = useMemo<SummaryRowItem[]>(() => {
    const rows: SummaryRowItem[] = [];
    const rootName = driveRootFolderName || 'دیتابیس مرجع تخصصی خودرو';

    // 1. Dedicated Source Manuscripts
    rows.push({
      id: 'doc-valeo-j34',
      name: 'راهنمای کالیبراسیون ایسیو والئو Valeo J34 و باگ‌های TNM ۱۴۰۴',
      categoryFa: 'سند کالیبراسیون و اطلس ۱۰ تصویر',
      folderPath: `${rootName}/جلد ۱۰ (ریمپ و WinOLS)`,
      sourceType: 'manuscript',
      wordCount: 162,
      characterCount: 162 * 6,
      sizeBytes: 1974 + 4436203,
      estimatedPages: 5, // 5 calibration maps (Before/After pairs) + text
      descriptionFa: 'شامل ۵ زوج جدول اصلی کالیبراسیون، رفع باگ پدال ۱/۲ TNM و ۱۰ تصویر واقعی',
      statusFa: 'ثبت‌شده در جلد ۱۰ (فصل ۲۳)',
      formatTag: 'MD + 10 PNG',
    });

    rows.push({
      id: 'doc-siemens-20y',
      name: 'دایره‌المعارف ۲۰ ساله، کدخوانی و جدول مرجع ۱۸ خانواده ایسیوهای زیمنس ایران',
      categoryFa: 'مرجع جامع سخت‌افزار و ریمپ',
      folderPath: `${rootName}/جلد ۴ و ۱۰`,
      sourceType: 'manuscript',
      wordCount: 3575,
      characterCount: 3575 * 6,
      sizeBytes: 37440,
      estimatedPages: 15,
      descriptionFa: 'شامل ۷ فصل، ماتریس ۱۸ خانواده، تله‌های مرگبار CCX/No-Flash و رفع عطسه LZNF',
      statusFa: 'ثبت‌شده در جلد ۴ و ۱۰',
      formatTag: 'DOCX / MD',
    });

    // 2. Project Master Volumes (all created volumes with Word .docx deliverables)
    for (const v of volumes) {
      const words = v.wordCount || 0;
      const chars = v.characterCount || words * 6;
      const pages = Math.max(2, Math.round(words / WORDS_PER_STANDARD_PAGE));
      rows.push({
        id: `vol-${v.id}`,
        name: v.title || `جلد ${v.volumeNumber}`,
        categoryFa: `کتاب مرجع جلد ${v.volumeNumber} · نسخه Word`,
        folderPath: `${rootName}/۰۱_جزوات_و_کتاب‌های_مرجع_Word (.docx)`,
        sourceType: 'volume',
        wordCount: words,
        characterCount: chars,
        sizeBytes: Math.max(18000, Math.round(words * 7.5)),
        estimatedPages: pages,
        descriptionFa:
          words > 0
            ? `${v.chaptersCount} فصل تخصصی · دارای نسخه Word (.docx) صفحه‌آرایی‌شده`
            : `${v.chaptersCount} سرفصل ساختاریافته پایه · آماده نسخه Word (.docx) و تکمیل تیم`,
        statusFa: v.googleDocUrl
          ? 'نسخه Word (.docx) آماده + متصل به Google Docs'
          : 'نسخه Word (.docx) آماده تولید و آپلود',
        linkUrl: v.googleDocUrl || undefined,
        formatTag: 'DOCX + GDOC',
      });
    }

    // 3. Team Uploaded Assets & WinOLS Packages (in Drive catalog)
    for (const a of assets) {
      let estPages = 1;
      let estWords = 0;
      let estChars = 0;

      if (a.fileCategory === 'pdf') {
        estPages = Math.max(1, Math.round(a.sizeBytes / BYTES_PER_PDF_PAGE));
        estWords = estPages * WORDS_PER_STANDARD_PAGE;
        estChars = estPages * CHARS_PER_STANDARD_PAGE;
      } else if (a.fileCategory === 'ols' || a.fileCategory === 'kp') {
        estPages = 6; // WinOLS calibration project report average
        estWords = 6 * WORDS_PER_STANDARD_PAGE;
        estChars = 6 * CHARS_PER_STANDARD_PAGE;
      } else if (a.fileCategory === 'word' || a.fileCategory === 'text') {
        estPages = Math.max(1, Math.round(a.sizeBytes / BYTES_PER_DOC_PAGE));
        estWords = estPages * WORDS_PER_STANDARD_PAGE;
        estChars = estPages * CHARS_PER_STANDARD_PAGE;
      } else {
        estPages = 2;
        estWords = 500;
        estChars = 3000;
      }

      const folder = a.driveFolderPath || `${rootName}/عمومی`;

      rows.push({
        id: `asset-${a.id}`,
        name: a.fileName,
        categoryFa:
          a.fileCategory === 'ols' || a.fileCategory === 'kp'
            ? 'پروژه WinOLS 2.24'
            : a.fileCategory === 'pdf'
            ? 'کتابچه فنی PDF'
            : 'سند مرجع',
        folderPath: folder,
        sourceType: 'asset',
        wordCount: estWords,
        characterCount: estChars,
        sizeBytes: a.sizeBytes,
        estimatedPages: estPages,
        descriptionFa: a.vehicleModel
          ? `${a.vehicleModel} · ${a.ecuModel || 'ECU'}`
          : a.fileName,
        statusFa: a.driveFileId ? 'آپلودشده در Google Drive' : 'ذخیره‌شده در پایگاه داده پروژه',
        linkUrl: a.driveWebViewLink || undefined,
        formatTag: (a.fileExtension || 'FILE').toUpperCase(),
      });
    }

    // 4. Live Files identified inside the Project Google Drive Root Folder
    for (const entry of liveDriveEntries) {
      const alreadyInList = rows.some(
        (r) => r.name.trim().toLowerCase() === entry.name.trim().toLowerCase()
      );
      if (!alreadyInList && !entry.isFolder) {
        let estPages = 2;
        let estWords = 500;
        let estChars = 3000;

        if (entry.mimeType.includes('pdf')) {
          estPages = entry.sizeBytes ? Math.max(1, Math.round(entry.sizeBytes / BYTES_PER_PDF_PAGE)) : 4;
          estWords = estPages * WORDS_PER_STANDARD_PAGE;
          estChars = estPages * CHARS_PER_STANDARD_PAGE;
        } else if (entry.mimeType.includes('document')) {
          estPages = 10;
          estWords = 10 * WORDS_PER_STANDARD_PAGE;
          estChars = 10 * CHARS_PER_STANDARD_PAGE;
        } else if (entry.mimeType.includes('spreadsheet')) {
          estPages = 5;
          estWords = 5 * WORDS_PER_STANDARD_PAGE;
          estChars = 5 * CHARS_PER_STANDARD_PAGE;
        }

        rows.push({
          id: `live-${entry.id}`,
          name: entry.name,
          categoryFa: 'فایل شناسایی‌شده در Google Drive',
          folderPath: rootName,
          sourceType: 'drive_file',
          wordCount: estWords,
          characterCount: estChars,
          sizeBytes: entry.sizeBytes || 0,
          estimatedPages: estPages,
          descriptionFa: 'موجود در پوشه اختصاصی پروژه در Google Drive',
          statusFa: 'در فضای ابری Drive',
          linkUrl: entry.webViewLink,
          formatTag: entry.name.split('.').pop()?.toUpperCase() || 'DRIVE',
        });
      }
    }

    return rows;
  }, [volumes, assets, liveDriveEntries, driveRootFolderName]);

  // Unique list of available folder paths for the selector
  const availableFolders = useMemo(() => {
    const set = new Set<string>();
    for (const r of summaryRows) {
      if (r.folderPath) {
        set.add(r.folderPath);
      }
    }
    return Array.from(set).sort();
  }, [summaryRows]);

  // Filtered rows matching both type filter and folder selector
  const filteredRows = useMemo(() => {
    return summaryRows.filter((row) => {
      // Type filter
      if (filter === 'volumes' && row.sourceType !== 'volume' && row.sourceType !== 'manuscript') {
        return false;
      }
      if (filter === 'files' && row.sourceType !== 'asset' && row.sourceType !== 'drive_file') {
        return false;
      }
      // Folder filter
      if (selectedFolder !== 'all' && row.folderPath !== selectedFolder) {
        return false;
      }
      return true;
    });
  }, [summaryRows, filter, selectedFolder]);

  // Instantaneous real-time calculation for the currently selected folder/view
  const activeMetrics = useMemo(() => {
    const totalPages = filteredRows.reduce((sum, r) => sum + r.estimatedPages, 0);
    const totalBytes = filteredRows.reduce((sum, r) => sum + (r.sizeBytes || 0), 0);
    const totalWords = filteredRows.reduce((sum, r) => sum + (r.wordCount || 0), 0);
    const totalCharacters = filteredRows.reduce(
      (sum, r) => sum + (r.characterCount || (r.wordCount ? r.wordCount * 6 : 0)),
      0
    );

    return {
      itemCount: filteredRows.length,
      totalPages,
      totalBytes,
      totalWords,
      totalCharacters,
    };
  }, [filteredRows]);

  // Project Grand Totals (across all files and volumes)
  const projectGrandTotals = useMemo(() => {
    const totalPages = summaryRows.reduce((sum, r) => sum + r.estimatedPages, 0);
    const totalBytes = summaryRows.reduce((sum, r) => sum + (r.sizeBytes || 0), 0);
    const totalWords = summaryRows.reduce((sum, r) => sum + (r.wordCount || 0), 0);
    return { totalPages, totalBytes, totalWords };
  }, [summaryRows]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1816]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-modal-title"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FFFFFF] dark:bg-[#161D27] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h3 id="summary-modal-title" className="text-base font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                خلاصه محتواهای شناسایی‌شده و تخمین صفحات پروژه
              </h3>
              <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                پوشه اختصاصی در Google Drive: <span className="font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">«{driveRootFolderName}»</span>
                {driveRootFolderId && <span className="mr-1 text-[11px] text-[#059669] dark:text-[#34D399]">✓ متصل</span>}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6B645B] dark:text-[#8E9BB0] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] hover:text-[#1A1816] dark:hover:text-[#E8ECF2] transition-colors"
            aria-label="بستن"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] px-6 py-2.5">
          <div className="inline-flex rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                filter === 'all' ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white font-bold' : 'text-[#5A544C] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              همه ردیف‌ها ({summaryRows.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('volumes')}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                filter === 'volumes' ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white font-bold' : 'text-[#5A544C] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              جلدهای اصلی و مستندات ({summaryRows.filter((r) => r.sourceType === 'volume' || r.sourceType === 'manuscript').length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('files')}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                filter === 'files' ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white font-bold' : 'text-[#5A544C] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              فایل‌ها و پروژه‌های کالیبراسیون ({summaryRows.filter((r) => r.sourceType === 'asset' || r.sourceType === 'drive_file').length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
            </span>
            <span className="text-[11px] font-medium text-[#059669] dark:text-[#34D399]">
              محاسبه آنی بر مبنای استاندارد ۲۵۰ کلمه / ۱٬۵۰۰ کاراکتر
            </span>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* NEW REAL-TIME FOLDER & ESTIMATED METRICS KPI BOX (Requested Feature)       */}
        {/* ========================================================================= */}
        <div className="border-b border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-6 py-3.5">
          {/* Folder Selector Ribbon */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FolderTree className="h-4 w-4 text-[#9B6F12] dark:text-[#FBBF24]" />
              <label htmlFor="folder-selector-select" className="text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                پوشه انتخابی در Google Drive:
              </label>
              <select
                id="folder-selector-select"
                value={selectedFolder}
                onChange={(e) => setSelectedFolder(e.target.value)}
                className="rounded-xl border border-[#D5CDBD] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
              >
                <option value="all">📁 همه پوشه‌های پروژه («{driveRootFolderName}»)</option>
                {availableFolders.map((path) => (
                  <option key={path} value={path}>
                    📂 {path.replace(driveRootFolderName, 'دیتابیس مرجع')}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
              نمایش آمار بلادرنگ <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">{activeMetrics.itemCount}</span> قلم فایل در این پوشه
            </div>
          </div>

          {/* 4 Real-Time KPI Stat Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {/* KPI 1: Instant Total Estimated Pages */}
            <div className="rounded-xl border border-[#D5CDBD] dark:border-[#334155] bg-white dark:bg-[#161D27] p-3 shadow-xs">
              <div className="flex items-center justify-between text-[#9B6F12] dark:text-[#FBBF24]">
                <span className="text-[11px] font-bold">مجموع صفحات تخمینی</span>
                <Calculator className="h-4 w-4" />
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="font-mono text-xl font-black text-[#1E3A5F] dark:text-[#7EB3F5]">
                  {activeMetrics.totalPages.toLocaleString()}
                </span>
                <span className="text-xs font-bold text-[#4A453F] dark:text-[#B8C4D6]">صفحه</span>
              </div>
              <div className="mt-1 text-[10px] text-[#059669] dark:text-[#34D399]">
                الگوریتم ۲۵۰ کلمه / ۱٬۵۰۰ کاراکتر
              </div>
            </div>

            {/* KPI 2: Instant Total File Size */}
            <div className="rounded-xl border border-[#D5CDBD] dark:border-[#334155] bg-white dark:bg-[#161D27] p-3 shadow-xs">
              <div className="flex items-center justify-between text-[#1E3A5F] dark:text-[#7EB3F5]">
                <span className="text-[11px] font-bold">مجموع حجم فایل‌ها</span>
                <HardDrive className="h-4 w-4" />
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="font-mono text-xl font-black text-[#1A1816] dark:text-[#E8ECF2]">
                  {formatBytes(activeMetrics.totalBytes)}
                </span>
              </div>
              <div className="mt-1 text-[10px] text-[#6B645B] dark:text-[#8E9BB0]">
                حجم دیتای دیجیتال پوشه
              </div>
            </div>

            {/* KPI 3: Instant Total Words & Characters */}
            <div className="rounded-xl border border-[#D5CDBD] dark:border-[#334155] bg-white dark:bg-[#161D27] p-3 shadow-xs">
              <div className="flex items-center justify-between text-[#059669] dark:text-[#34D399]">
                <span className="text-[11px] font-bold">کلمات و کاراکترها</span>
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="font-mono text-base font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                  {activeMetrics.totalWords.toLocaleString()}
                </span>
                <span className="text-[10px] text-[#6B645B] dark:text-[#8E9BB0]">کلمه</span>
              </div>
              <div className="mt-1 text-[10px] text-[#7A7267] dark:text-[#8E9BB0] truncate">
                ~{(activeMetrics.totalCharacters / 1000).toFixed(0)}k کاراکتر متنی
              </div>
            </div>

            {/* KPI 4: Identified Files Count */}
            <div className="rounded-xl border border-[#D5CDBD] dark:border-[#334155] bg-white dark:bg-[#161D27] p-3 shadow-xs">
              <div className="flex items-center justify-between text-[#4A453F] dark:text-[#B8C4D6]">
                <span className="text-[11px] font-bold">تعداد فایل‌های شناسایی‌شده</span>
                <Layers className="h-4 w-4" />
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="font-mono text-xl font-black text-[#1A1816] dark:text-[#E8ECF2]">
                  {activeMetrics.itemCount.toLocaleString()}
                </span>
                <span className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">فایل</span>
              </div>
              <div className="mt-1 text-[10px] text-[#6B645B] dark:text-[#8E9BB0]">
                {selectedFolder === 'all' ? 'کل دیتابیس مرجع' : 'محدود به این پوشه'}
              </div>
            </div>
          </div>
        </div>

        {/* Content Table */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {filteredRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-xs text-[#6B645B] dark:text-[#8E9BB0]">
              <Folder className="h-8 w-8 text-[#A8A29E] dark:text-[#6B788E]" />
              <p>فایلی با فیلتر یا در پوشه انتخابی یافت نشد.</p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSelectedFolder('all');
                }}
                className="mt-2 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline"
              >
                نمایش همه محتواهای پروژه
              </button>
            </div>
          ) : (
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-[#EAE4D9] dark:border-[#263142] text-[#7A7267] dark:text-[#8E9BB0]">
                  <th className="pb-2.5 font-semibold">ردیف</th>
                  <th className="pb-2.5 font-semibold">نام فایل / عنوان سند پروژه</th>
                  <th className="pb-2.5 font-semibold">مسیر پوشه در Drive</th>
                  <th className="pb-2.5 font-semibold">دسته‌بندی و فرمت</th>
                  <th className="pb-2.5 font-semibold text-center">حجم / کلمات</th>
                  <th className="pb-2.5 font-semibold text-left">تعداد صفحات تخمینی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE1]">
                {filteredRows.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] transition-colors">
                    <td className="py-3 font-mono text-[#8C8375] dark:text-[#7D8A9E]">{idx + 1}</td>
                    <td className="py-3 pr-2">
                      <div className="flex items-center gap-2">
                        {row.sourceType === 'volume' ? (
                          <BookOpen className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        ) : row.sourceType === 'manuscript' ? (
                          <Sparkles className="h-4 w-4 shrink-0 text-[#9B6F12] dark:text-[#FBBF24]" />
                        ) : row.formatTag === 'OLS' || row.formatTag === 'KP' ? (
                          <FileCode2 className="h-4 w-4 shrink-0 text-[#059669] dark:text-[#34D399]" />
                        ) : row.formatTag === 'XLSX' || row.formatTag === 'SHEET' ? (
                          <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#059669] dark:text-[#34D399]" />
                        ) : (
                          <FileText className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#1A1816] dark:text-[#E8ECF2] truncate">{row.name}</span>
                            {row.linkUrl && (
                              <a
                                href={row.linkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline"
                                aria-label={`مشاهده ${row.name}`}
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          <p className="text-[11px] text-[#7A7267] dark:text-[#8E9BB0] truncate">{row.descriptionFa}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3">
                      <span className="inline-block max-w-[140px] truncate font-mono text-[10px] text-[#6B645B] dark:text-[#8E9BB0]" dir="ltr">
                        {row.folderPath.replace(driveRootFolderName, '📁 ریشه')}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[#3A3530] font-medium">{row.categoryFa}</span>
                        <span className="inline-block w-fit rounded bg-[#EFEAE0] dark:bg-[#1F2937] px-1.5 py-0.5 text-[10px] font-mono text-[#4A453F] dark:text-[#B8C4D6]">
                          {row.formatTag}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 text-center font-mono text-[#4A453F] dark:text-[#B8C4D6]">
                      {row.wordCount ? (
                        <div>
                          <span>{row.wordCount.toLocaleString()}</span>
                          <span className="mr-1 text-[10px] text-[#8C8375] dark:text-[#7D8A9E]">کلمه</span>
                        </div>
                      ) : row.sizeBytes ? (
                        <div>
                          <span>{(row.sizeBytes / 1024).toFixed(0)}</span>
                          <span className="mr-1 text-[10px] text-[#8C8375] dark:text-[#7D8A9E]">KB</span>
                        </div>
                      ) : (
                        <span className="text-[#A8A29E] dark:text-[#6B788E]">—</span>
                      )}
                    </td>
                    <td className="py-3 text-left">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#1E3A5F]/10 dark:bg-[#7EB3F5]/15 px-2.5 py-1 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                        <Layers className="h-3 w-3" />
                        <span>{row.estimatedPages.toLocaleString()}</span>
                        <span className="font-normal text-[10px]">صفحه</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Grand Total Summary Footer */}
        <div className="border-t border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D5CDBD] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#161D27] p-4 shadow-sm">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#059669] dark:text-[#34D399]" />
                <h4 className="text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                  مجموع صفحات کل پروژه دایره‌المعارف خودرو
                </h4>
              </div>
              <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                شامل {summaryRows.length} محتوای مهندسی، {projectGrandTotals.totalWords.toLocaleString()} کلمه متن علمی، جداول کالیبراسیون و فایل‌های منبع
              </p>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-left">
                <div className="text-[11px] font-medium text-[#7A7267] dark:text-[#8E9BB0]">تعداد کل کلمات</div>
                <div className="font-mono text-base font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                  {projectGrandTotals.totalWords.toLocaleString()}
                </div>
              </div>

              <div className="border-r border-[#EAE4D9] dark:border-[#263142] pr-6 text-left">
                <div className="text-[11px] font-bold text-[#9B6F12] dark:text-[#FBBF24]">مجموع صفحات کل پروژه</div>
                <div className="flex items-baseline gap-1 text-2xl font-black text-[#1E3A5F] dark:text-[#7EB3F5]">
                  <span>{projectGrandTotals.totalPages.toLocaleString()}</span>
                  <span className="text-xs font-bold text-[#4A453F] dark:text-[#B8C4D6]">صفحه استاندارد</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-[11px] text-[#7A7267] dark:text-[#8E9BB0]">
            <span>
              محاسبه استاندارد چاپ قطع کتابی بر مبنای ۲۵۰ کلمه یا ۱٬۵۰۰ کاراکتر در هر صفحه همراه با پکیج‌های کالیبراسیون و اطلس ۵ تایی تصاویر TNM
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] transition-colors"
            >
              بستن پنجره
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
