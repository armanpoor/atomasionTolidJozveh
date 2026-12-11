import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Loader2,
  Presentation,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Table2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  DEFAULT_DRIVE_AUTO_SYNC_SETTINGS,
  type AuditReportDto,
  type ConflictDto,
  type DocxExportConfig,
  type DriveAutoSyncSettings,
  type DriveSyncedFileRecord,
  type ParsedBook,
  type WorkflowMode,
} from '../lib/bookTypes';
import type { WinolsExtractionReport } from '../lib/winolsMapGuide';
import type { QueuedUploadFile } from './FileDropzone';
import {
  buildBookSpreadsheetReportPayload,
  createBookGoogleDoc,
  createBookPresentation,
  createBookSpreadsheet,
  DedicatedDriveWorkspaceStructure,
  downloadDriveFileForImport,
  DriveFileItem,
  GOOGLE_DOC_MIME,
  GOOGLE_SHEET_MIME,
  GOOGLE_SLIDES_MIME,
  listDriveFiles,
  listSpreadsheetTabs,
  moveDriveFileToFolder,
  normalizeDriveAutoSyncSettings,
  setupDedicatedDriveWorkspace,
  SpreadsheetMetadata,
  updateExistingSpreadsheetTab,
  uploadFinalDocumentToDrive,
} from '../lib/googleWorkspace';
import { generateDocxBlob } from '../lib/docxGenerator';
import { exportBookToMarkdown, toPersianDigits } from '../lib/formatParsers';
import { formatRevisionTimestampFa } from '../lib/changeLogUtils';

interface GoogleWorkspaceModalProps {
  open: boolean;
  initialTab?: 'import' | 'export' | 'settings';
  workspaceAccessToken: string | null;
  workspaceError?: string | null;
  connectingWorkspace: boolean;
  workflowMode: WorkflowMode;
  book: ParsedBook | null;
  auditReport: AuditReportDto | null;
  conflicts: ConflictDto[];
  winolsReport: WinolsExtractionReport | null;
  config: DocxExportConfig;
  driveAutoSyncSettings?: DriveAutoSyncSettings;
  lastSyncedAt?: string | null;
  onConnectWorkspace: () => Promise<string | null>;
  onImportFiles: (files: QueuedUploadFile[]) => void;
  onSaveDriveAutoSyncSettings?: (settings: DriveAutoSyncSettings) => Promise<void> | void;
  onDriveFileSaved?: (record: DriveSyncedFileRecord) => void;
  onClose: () => void;
}

type PendingMutationConfirmation =
  | {
      kind: 'drive_upload';
      fileName: string;
      format: 'docx' | 'md';
      overwriteFileId: string | null;
      overwriteFileName: string | null;
    }
  | {
      kind: 'sheet_create';
      spreadsheetTitle: string;
      tabNames: string[];
    }
  | {
      kind: 'sheet_update';
      spreadsheetId: string;
      spreadsheetTitle: string;
      sheetTitle: string;
      sourceTabKey: 'summary' | 'chapters' | 'winols';
    }
  | {
      kind: 'doc_create';
      docTitle: string;
    }
  | {
      kind: 'slides_create';
      presentationTitle: string;
    };

export const GoogleWorkspaceModal: React.FC<GoogleWorkspaceModalProps> = ({
  open,
  initialTab = 'import',
  workspaceAccessToken,
  workspaceError = null,
  connectingWorkspace,
  workflowMode,
  book,
  auditReport,
  conflicts,
  winolsReport,
  config,
  driveAutoSyncSettings,
  lastSyncedAt = null,
  onConnectWorkspace,
  onImportFiles,
  onSaveDriveAutoSyncSettings,
  onDriveFileSaved,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'import' | 'export' | 'settings'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlySpreadsheets, setOnlySpreadsheets] = useState(false);

  const [draftSyncSettings, setDraftSyncSettings] = useState<DriveAutoSyncSettings>(() =>
    normalizeDriveAutoSyncSettings(driveAutoSyncSettings || config.driveAutoSync)
  );
  const [savingSyncSettings, setSavingSyncSettings] = useState(false);

  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [importingFileId, setImportingFileId] = useState<string | null>(null);

  const [selectedSheetMeta, setSelectedSheetMeta] =
    useState<SpreadsheetMetadata | null>(null);
  const [loadingSheetTabs, setLoadingSheetTabs] = useState(false);
  const [selectedImportTabs, setSelectedImportTabs] = useState<string[]>([]);

  // Export state
  const [driveExportFormat, setDriveExportFormat] = useState<'docx' | 'md'>('docx');
  const [driveExportFileName, setDriveExportFileName] = useState('');
  const [overwriteDriveFileId, setOverwriteDriveFileId] = useState<string>('');

  const [sheetExportMode, setSheetExportMode] = useState<'new' | 'update'>('new');
  const [newSheetTitle, setNewSheetTitle] = useState('');
  const [targetUpdateSheetId, setTargetUpdateSheetId] = useState('');
  const [targetUpdateSheetMeta, setTargetUpdateSheetMeta] =
    useState<SpreadsheetMetadata | null>(null);
  const [targetUpdateTabTitle, setTargetUpdateTabTitle] = useState('');
  const [targetUpdatePayloadKey, setTargetUpdatePayloadKey] = useState<
    'summary' | 'chapters' | 'winols'
  >('winols');
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newSlidesTitle, setNewSlidesTitle] = useState('');

  const [dedicatedWorkspace, setDedicatedWorkspace] =
    useState<DedicatedDriveWorkspaceStructure | null>(null);
  const [settingUpWorkspace, setSettingUpWorkspace] = useState(false);

  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingMutationConfirmation | null>(null);
  const [executingMutation, setExecutingMutation] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    message: string;
    url?: string;
    linkLabel?: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setErrorMsg(null);
      setSuccessInfo(null);
      setPendingConfirmation(null);
      setDraftSyncSettings(
        normalizeDriveAutoSyncSettings(driveAutoSyncSettings || config.driveAutoSync)
      );
      if (book) {
        const cleanTitle = book.title.replace(/[^\u0600-\u06FFa-zA-Z0-9\s_-]/g, '').trim() || 'کتاب_فنی';
        setDriveExportFileName(
          `${cleanTitle}_VazirMedium.${driveExportFormat === 'docx' ? 'docx' : 'md'}`
        );
        setNewSheetTitle(`گزارش و نقشه‌های WinOLS — ${book.title}`);
        setNewDocTitle(`${book.title} (نسخه Google Docs)`);
        setNewSlidesTitle(`اسلایدهای ارائه — ${book.title}`);
      }
    }
  }, [open, initialTab, book, driveExportFormat, driveAutoSyncSettings, config.driveAutoSync]);

  const fetchDriveFilesList = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride || workspaceAccessToken;
      if (!token) return;
      setLoadingFiles(true);
      setErrorMsg(null);
      try {
        const list = await listDriveFiles({
          accessToken: token,
          searchQuery,
          onlySpreadsheets,
          pageSize: 30,
        });
        setDriveFiles(list);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'خطا در دریافت فایل‌های گوگل درایو.'
        );
      } finally {
        setLoadingFiles(false);
      }
    },
    [workspaceAccessToken, searchQuery, onlySpreadsheets]
  );

  useEffect(() => {
    if (open && workspaceAccessToken) {
      void fetchDriveFilesList();
    }
  }, [open, workspaceAccessToken, onlySpreadsheets, fetchDriveFilesList]);

  useEffect(() => {
    if (!workspaceAccessToken || !targetUpdateSheetId) {
      setTargetUpdateSheetMeta(null);
      setTargetUpdateTabTitle('');
      return;
    }
    let cancelled = false;
    setLoadingSheetTabs(true);
    void listSpreadsheetTabs({
      accessToken: workspaceAccessToken,
      spreadsheetId: targetUpdateSheetId,
    })
      .then((meta) => {
        if (cancelled) return;
        setTargetUpdateSheetMeta(meta);
        setTargetUpdateTabTitle(meta.tabs[0]?.title || '');
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(err instanceof Error ? err.message : 'خطا در خواندن تب‌های Google Sheet.');
      })
      .finally(() => {
        if (!cancelled) setLoadingSheetTabs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceAccessToken, targetUpdateSheetId]);

  if (!open) return null;

  const handleConnectClick = async () => {
    setErrorMsg(null);
    const token = await onConnectWorkspace();
    if (token) {
      await fetchDriveFilesList(token);
    }
  };

  const handleInspectSheetForImport = async (file: DriveFileItem) => {
    if (!workspaceAccessToken) return;
    setLoadingSheetTabs(true);
    setErrorMsg(null);
    setSelectedSheetMeta(null);
    try {
      const meta = await listSpreadsheetTabs({
        accessToken: workspaceAccessToken,
        spreadsheetId: file.id,
      });
      setSelectedSheetMeta(meta);
      setSelectedImportTabs(meta.tabs.map((t) => t.title));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'خطا در خواندن تب‌های فایل Google Sheets.'
      );
    } finally {
      setLoadingSheetTabs(false);
    }
  };

  const handleImportDriveItem = async (
    file: DriveFileItem,
    sheetTabsOverride?: string[]
  ) => {
    if (!workspaceAccessToken) return;
    setImportingFileId(file.id);
    setErrorMsg(null);
    setSuccessInfo(null);
    try {
      const imported = await downloadDriveFileForImport({
        accessToken: workspaceAccessToken,
        file,
        selectedSheetTabs: sheetTabsOverride,
      });
      const queued: QueuedUploadFile = {
        id: `gdrive_${file.id}_${Date.now()}`,
        name: imported.name,
        format: imported.format,
        sizeBytes: imported.sizeBytes,
        role: workflowMode === 'master_update' ? 'supplement' : 'standard',
        file: imported.file,
        presetText: imported.presetText,
      };
      onImportFiles([queued]);
      setSelectedSheetMeta(null);
      setSuccessInfo({
        message: `فایل «${imported.name}» با موفقیت به صف مرحله ۱ اضافه شد.`,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'خطا در وارد کردن فایل از Google Drive.'
      );
    } finally {
      setImportingFileId(null);
    }
  };

  const ensureWorkspaceFolders = useCallback(async (): Promise<DedicatedDriveWorkspaceStructure | null> => {
    if (!workspaceAccessToken) return null;
    if (dedicatedWorkspace) return dedicatedWorkspace;
    try {
      setSettingUpWorkspace(true);
      const ws = await setupDedicatedDriveWorkspace({
        accessToken: workspaceAccessToken,
      });
      setDedicatedWorkspace(ws);
      return ws;
    } catch (err) {
      console.warn('Failed to setup dedicated drive workspace:', err);
      return null;
    } finally {
      setSettingUpWorkspace(false);
    }
  }, [workspaceAccessToken, dedicatedWorkspace]);

  const handleConfirmMutation = async () => {
    if (!pendingConfirmation || !workspaceAccessToken || !book) return;
    setExecutingMutation(true);
    setErrorMsg(null);
    setSuccessInfo(null);
    try {
      const ws = await ensureWorkspaceFolders();

      if (pendingConfirmation.kind === 'drive_upload') {
        const data: Blob | string =
          pendingConfirmation.format === 'docx'
            ? await generateDocxBlob(book, config)
            : exportBookToMarkdown(book);

        const targetFolderId = ws?.subFolders.documents.id || ws?.rootFolder.id;
        const uploaded = await uploadFinalDocumentToDrive({
          accessToken: workspaceAccessToken,
          fileName: pendingConfirmation.fileName,
          format: pendingConfirmation.format,
          data,
          existingFileId: pendingConfirmation.overwriteFileId,
          folderId: targetFolderId,
          description: `خروجی نهایی کتاب: ${book.title}`,
        });
        const uploadedLink =
          uploaded.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(uploaded.id)}/view`;
        onDriveFileSaved?.({
          fileId: uploaded.id,
          fileName: uploaded.name,
          format: pendingConfirmation.format,
          mimeType: uploaded.mimeType,
          webViewLink: uploadedLink,
          folderPath: ws
            ? `${ws.rootFolder.name}/${ws.subFolders.documents.name}`
            : undefined,
          sizeBytes: uploaded.sizeBytes,
          updated: uploaded.updated,
          trigger: 'ذخیره دستی در Google Drive',
          syncedAt: new Date().toISOString(),
        });
        setSuccessInfo({
          message: uploaded.updated
            ? `فایل «${uploaded.name}» در Google Drive به‌روزرسانی شد.`
            : `فایل «${uploaded.name}» با موفقیت در پوشه اختصاصی «${ws?.rootFolder.name || 'Google Drive'}» ذخیره شد.`,
          url: uploadedLink,
          linkLabel: 'مشاهده در Google Drive',
        });
        void fetchDriveFilesList();
      } else if (pendingConfirmation.kind === 'sheet_create') {
        const created = await createBookSpreadsheet({
          accessToken: workspaceAccessToken,
          title: pendingConfirmation.spreadsheetTitle,
          book,
          auditReport,
          conflicts,
          winolsReport,
        });
        if (ws?.subFolders.calibration.id) {
          await moveDriveFileToFolder({
            accessToken: workspaceAccessToken,
            fileId: created.spreadsheetId,
            folderId: ws.subFolders.calibration.id,
          });
        }
        onDriveFileSaved?.({
          fileId: created.spreadsheetId,
          fileName: created.title,
          format: 'gsheet',
          mimeType: GOOGLE_SHEET_MIME,
          webViewLink: created.spreadsheetUrl,
          folderPath: ws
            ? `${ws.rootFolder.name}/${ws.subFolders.calibration.name}`
            : undefined,
          updated: false,
          trigger: 'ایجاد گزارش Google Sheets',
          syncedAt: new Date().toISOString(),
        });
        setSuccessInfo({
          message: `فایل Google Sheets «${created.title}» با ${toPersianDigits(
            pendingConfirmation.tabNames.length
          )} تب در پوشه «۰۲_جداول_کالیبراسیون_و_WinOLS_2.24» قرار گرفت.`,
          url: created.spreadsheetUrl,
          linkLabel: 'باز کردن در Google Sheets',
        });
        void fetchDriveFilesList();
      } else if (pendingConfirmation.kind === 'sheet_update') {
        const payloadTabs = buildBookSpreadsheetReportPayload({
          book,
          auditReport,
          conflicts,
          winolsReport,
        });
        const chosenTab =
          pendingConfirmation.sourceTabKey === 'summary'
            ? payloadTabs[0]
            : pendingConfirmation.sourceTabKey === 'chapters'
              ? payloadTabs[1]
              : payloadTabs[2];
        const res = await updateExistingSpreadsheetTab({
          accessToken: workspaceAccessToken,
          spreadsheetId: pendingConfirmation.spreadsheetId,
          sheetTitle: pendingConfirmation.sheetTitle,
          rows: chosenTab.rows,
        });
        const sheetUrl = `https://docs.google.com/spreadsheets/d/${pendingConfirmation.spreadsheetId}/edit`;
        onDriveFileSaved?.({
          fileId: pendingConfirmation.spreadsheetId,
          fileName: pendingConfirmation.spreadsheetTitle,
          format: 'gsheet',
          mimeType: GOOGLE_SHEET_MIME,
          webViewLink: sheetUrl,
          updated: true,
          trigger: `به‌روزرسانی تب «${pendingConfirmation.sheetTitle}» در Google Sheets`,
          syncedAt: new Date().toISOString(),
        });
        setSuccessInfo({
          message: `تب «${pendingConfirmation.sheetTitle}» در فایل «${pendingConfirmation.spreadsheetTitle}» (${toPersianDigits(
            res.updatedRows
          )} ردیف) به‌روزرسانی شد.`,
          url: sheetUrl,
          linkLabel: 'باز کردن در Google Sheets',
        });
      } else if (pendingConfirmation.kind === 'doc_create') {
        const created = await createBookGoogleDoc({
          accessToken: workspaceAccessToken,
          title: pendingConfirmation.docTitle,
          book,
        });
        if (ws?.subFolders.documents.id) {
          await moveDriveFileToFolder({
            accessToken: workspaceAccessToken,
            fileId: created.documentId,
            folderId: ws.subFolders.documents.id,
          });
        }
        onDriveFileSaved?.({
          fileId: created.documentId,
          fileName: created.title,
          format: 'gdoc',
          mimeType: GOOGLE_DOC_MIME,
          webViewLink: created.documentUrl,
          folderPath: ws
            ? `${ws.rootFolder.name}/${ws.subFolders.documents.name}`
            : undefined,
          updated: false,
          trigger: 'ایجاد سند بومی Google Docs',
          syncedAt: new Date().toISOString(),
        });
        setSuccessInfo({
          message: `سند بومی Google Docs «${created.title}» در پوشه «۰۱_فصول_و_مستندات_Word_و_Markdown» ایجاد شد.`,
          url: created.documentUrl,
          linkLabel: 'باز کردن در Google Docs',
        });
        void fetchDriveFilesList();
      } else if (pendingConfirmation.kind === 'slides_create') {
        const created = await createBookPresentation({
          accessToken: workspaceAccessToken,
          title: pendingConfirmation.presentationTitle,
          book,
          winolsReport,
        });
        if (ws?.subFolders.dyno.id) {
          await moveDriveFileToFolder({
            accessToken: workspaceAccessToken,
            fileId: created.presentationId,
            folderId: ws.subFolders.dyno.id,
          });
        }
        onDriveFileSaved?.({
          fileId: created.presentationId,
          fileName: created.title,
          format: 'gslides',
          mimeType: GOOGLE_SLIDES_MIME,
          webViewLink: created.presentationUrl,
          folderPath: ws ? `${ws.rootFolder.name}/${ws.subFolders.dyno.name}` : undefined,
          updated: false,
          trigger: 'ایجاد ارائه Google Slides',
          syncedAt: new Date().toISOString(),
        });
        setSuccessInfo({
          message: `ارائه Google Slides «${created.title}» با ${toPersianDigits(
            created.slideCount
          )} اسلاید در پوشه «۰۳_گراف‌ها_و_آنالیزهای_داینو» ذخیره شد.`,
          url: created.presentationUrl,
          linkLabel: 'باز کردن در Google Slides',
        });
        void fetchDriveFilesList();
      }
      setPendingConfirmation(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'خطا در انجام عملیات Google Workspace.'
      );
      setPendingConfirmation(null);
    } finally {
      setExecutingMutation(false);
    }
  };

  const handleSaveAutoSyncSettings = async () => {
    if (!onSaveDriveAutoSyncSettings) return;
    setSavingSyncSettings(true);
    setErrorMsg(null);
    setSuccessInfo(null);
    try {
      const normalized = normalizeDriveAutoSyncSettings(draftSyncSettings);
      await onSaveDriveAutoSyncSettings(normalized);
      setDraftSyncSettings(normalized);
      setSuccessInfo({
        message: 'تنظیمات زمان‌بندی و رویدادهای آپلود خودکار به Google Drive با موفقیت ذخیره شد.',
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات همگام‌سازی Google Drive.'
      );
    } finally {
      setSavingSyncSettings(false);
    }
  };

  const spreadsheetDriveFiles = driveFiles.filter(
    (f) => f.mimeType === GOOGLE_SHEET_MIME
  );

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="اتصال به Google Drive و Google Sheets"
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] shadow-xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white">
              <FolderOpen className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                اتصال مستقیم به Google Drive، Docs، Sheets و Slides
              </h2>
              <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                وارد کردن مستقیم جزوه‌ها از Drive/Docs/Sheets/Slides و خروجی گزارش، سند و اسلاید ارائه
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره Google Drive و Sheets"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#57534E] dark:text-[#A8B3C5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#EFECE4] dark:border-[#222D3D] bg-white dark:bg-[#161D27] px-5 py-2.5">
          <button
            type="button"
            data-testid="workspace-tab-import"
            onClick={() => {
              setActiveTab('import');
              setPendingConfirmation(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'import'
                ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                : 'bg-[#F5F3EE] dark:bg-[#1C2532] text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>دریافت فایل از Drive / Sheets</span>
          </button>

          <button
            type="button"
            data-testid="workspace-tab-export"
            onClick={() => {
              setActiveTab('export');
              setPendingConfirmation(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'export'
                ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                : 'bg-[#F5F3EE] dark:bg-[#1C2532] text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
            }`}
          >
            <UploadCloud className="h-3.5 w-3.5" />
            <span>ذخیره خروجی در Drive / Sheets</span>
          </button>

          <button
            type="button"
            data-testid="workspace-tab-settings"
            onClick={() => {
              setActiveTab('settings');
              setPendingConfirmation(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                : 'bg-[#F5F3EE] dark:bg-[#1C2532] text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>تنظیمات همگام‌سازی خودکار</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {(errorMsg || workspaceError) && (
            <div className="flex items-start gap-2 rounded-xl border border-[#F2B8B5] dark:border-[#5C2626] bg-[#FEF3F2] dark:bg-[#2D1616] px-3.5 py-2.5 text-xs text-[#9A2E1A] dark:text-[#FCA5A5]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span className="leading-6">{errorMsg || workspaceError}</span>
            </div>
          )}

          {successInfo && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C7DDD0] dark:border-[#1E4D36] bg-[#EEF6F0] dark:bg-[#112A1E] px-3.5 py-2.5 text-xs text-[#14532D] dark:text-[#6EE7B7]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successInfo.message}</span>
              </div>
              {successInfo.url && (
                <a
                  href={successInfo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-[#1E3A5F] dark:text-[#7EB3F5] underline"
                >
                  <span>{successInfo.linkLabel || 'باز کردن'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}

          {activeTab === 'settings' ? (
            <div data-testid="workspace-settings-panel" className="space-y-4">
              {!workspaceAccessToken && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D8E2EE] dark:border-[#2A3F5C] bg-[#F5F8FC] dark:bg-[#152030] p-3.5 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      حساب Google Drive هنوز در این نشست متصل نشده است
                    </div>
                    <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                      می‌توانید تنظیمات زمان‌بندی و رویدادها را ذخیره کنید؛ برای اجرای آپلود خودکار باید به گوگل متصل شوید.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleConnectClick()}
                    disabled={connectingWorkspace}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F] dark:border-[#4F8FEA] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#1F314A] disabled:opacity-50 cursor-pointer"
                  >
                    {connectingWorkspace && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>اتصال به Google Drive</span>
                  </button>
                </div>
              )}

              {/* Master Toggle */}
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-4 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs sm:text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                    آپلود و همگام‌سازی خودکار فایل‌های نهایی در Google Drive
                  </div>
                  <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5] leading-5">
                    در صورت فعال بودن، خروجی‌های نهایی کتاب در رویدادها یا بازه‌های زمانی انتخاب‌شده به‌صورت خودکار در پوشه پروژه ذخیره و به‌روزرسانی می‌شوند.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 shrink-0 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="drive-autosync-master-toggle"
                    checked={draftSyncSettings.enabled}
                    onChange={(e) =>
                      setDraftSyncSettings((prev) => ({
                        ...prev,
                        enabled: e.target.checked,
                      }))
                    }
                    className="h-4.5 w-4.5 accent-[#1E3A5F] cursor-pointer"
                  />
                  <span className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    {draftSyncSettings.enabled ? 'فعال' : 'غیرفعال'}
                  </span>
                </label>
              </div>

              {/* Event Triggers */}
              <div
                className={`rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 space-y-3 transition-opacity ${
                  draftSyncSettings.enabled ? '' : 'opacity-55 pointer-events-none'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  <UploadCloud className="h-4 w-4" />
                  <span>۱. رویدادهای محرک آپلود خودکار</span>
                </div>

                <div className="space-y-2 text-xs">
                  {(
                    [
                      {
                        key: 'stage4Finalize',
                        title: 'اتمام مرحله ۴ (صفحه‌آرایی و تولید نسخه نهایی کتاب)',
                        desc: 'بلافاصله پس از تأیید ساختار فصل‌ها و ساخت سند نهایی، فایل پروژه به درایو ارسال شود.',
                        recommended: true,
                      },
                      {
                        key: 'deepAiReview',
                        title: 'پس از اتمام بازبینی عمیق هوش مصنوعی (Deep AI Review)',
                        desc: 'پس از اعمال اصلاحات و جدول‌های پیشنهادی بازبینی عمیق، نسخه به‌روز ذخیره شود.',
                      },
                      {
                        key: 'webGrounding',
                        title: 'پس از تکمیل کل سند با جستجوی گوگل (Web Grounding)',
                        desc: 'پس از افزوده شدن باکس‌های منابع وب به تمام فصل‌ها، نسخه جدید آپلود شود.',
                      },
                      {
                        key: 'aiProposal',
                        title: 'پس از اعمال پیشنهادهای ساختاریافته دستیار هوشمند',
                        desc: 'هرگاه تغییری از چت هوشمند روی فصل‌ها یا جداول اعمال شد، فایل همگام شود.',
                      },
                      {
                        key: 'manualExport',
                        title: 'هنگام دانلود دستی فایل نهایی (.docx یا .md)',
                        desc: 'همزمان با دانلود فایل روی سیستم کاربر، یک کپی نیز در Google Drive ذخیره شود.',
                      },
                    ] as const
                  ).map((item) => {
                    const checked = draftSyncSettings.triggerEvents[item.key];
                    return (
                      <label
                        key={item.key}
                        className={`flex items-start justify-between gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                          checked
                            ? 'border-[#1E3A5F]/40 dark:border-[#7EB3F5]/45 bg-[#F5F8FC] dark:bg-[#152030]'
                            : 'border-[#EAE5DA] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] hover:border-[#D6D0C4]'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                            <span>{item.title}</span>
                            {'recommended' in item && item.recommended && (
                              <span className="rounded bg-[#EEF6F0] dark:bg-[#112A1E] px-1.5 py-0.5 text-[10px] font-bold text-[#14532D] dark:text-[#6EE7B7]">
                                پیشنهادی
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5] leading-5">{item.desc}</p>
                        </div>
                        <input
                          type="checkbox"
                          data-testid={`drive-trigger-${item.key}`}
                          checked={checked}
                          onChange={(e) =>
                            setDraftSyncSettings((prev) => ({
                              ...prev,
                              triggerEvents: {
                                ...prev.triggerEvents,
                                [item.key]: e.target.checked,
                              },
                            }))
                          }
                          className="mt-1 h-4 w-4 accent-[#1E3A5F] shrink-0 cursor-pointer"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Scheduling & Formats & Folder */}
              <div
                className={`grid grid-cols-1 sm:grid-cols-2 gap-3 transition-opacity ${
                  draftSyncSettings.enabled ? '' : 'opacity-55 pointer-events-none'
                }`}
              >
                {/* Schedule Mode */}
                <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    <CalendarClock className="h-4 w-4" />
                    <span>۲. زمان‌بندی همگام‌سازی</span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="driveSyncScheduleMode"
                        checked={draftSyncSettings.scheduleMode === 'event_only'}
                        onChange={() =>
                          setDraftSyncSettings((prev) => ({
                            ...prev,
                            scheduleMode: 'event_only',
                          }))
                        }
                        className="mt-0.5 accent-[#1E3A5F]"
                      />
                      <div>
                        <div className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">فقط مبتنی بر رویدادها</div>
                        <div className="text-[10.5px] text-[#57534E] dark:text-[#A8B3C5]">
                          آپلود صرفاً هنگام وقوع رویدادهای تیک‌خورده بالا
                        </div>
                      </div>
                    </label>

                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="driveSyncScheduleMode"
                        data-testid="drive-schedule-interval-radio"
                        checked={draftSyncSettings.scheduleMode === 'interval'}
                        onChange={() =>
                          setDraftSyncSettings((prev) => ({
                            ...prev,
                            scheduleMode: 'interval',
                          }))
                        }
                        className="mt-0.5 accent-[#1E3A5F]"
                      />
                      <div>
                        <div className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">رویدادها + زمان‌بندی دوره‌ای</div>
                        <div className="text-[10.5px] text-[#57534E] dark:text-[#A8B3C5]">
                          در صورت باز بودن استودیو و وجود خروجی، هر چند دقیقه همگام‌سازی انجام شود
                        </div>
                      </div>
                    </label>
                  </div>

                  {draftSyncSettings.scheduleMode === 'interval' && (
                    <div className="space-y-1 pt-1">
                      <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                        بازه تکرار همگام‌سازی دوره‌ای
                      </label>
                      <select
                        data-testid="drive-schedule-interval-select"
                        value={draftSyncSettings.scheduleIntervalMinutes}
                        onChange={(e) =>
                          setDraftSyncSettings((prev) => ({
                            ...prev,
                            scheduleIntervalMinutes: Number(e.target.value) as 15 | 30 | 60 | 120,
                          }))
                        }
                        className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2]"
                      >
                        <option value={15}>هر ۱۵ دقیقه یک‌بار</option>
                        <option value={30}>هر ۳۰ دقیقه یک‌بار</option>
                        <option value={60}>هر ۱ ساعت یک‌بار</option>
                        <option value={120}>هر ۲ ساعت یک‌بار</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Formats & Folder Name */}
                <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#14532D] dark:text-[#6EE7B7]">
                    <FileText className="h-4 w-4" />
                    <span>۳. فرمت خروجی و پوشه مقصد</span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <label className="flex items-center justify-between gap-2 rounded-lg border border-[#EAE5DA] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] px-3 py-2 cursor-pointer">
                      <span className="font-semibold text-[#1A1816] dark:text-[#E8ECF2]">نسخه رسمی Word (.docx)</span>
                      <input
                        type="checkbox"
                        checked={draftSyncSettings.formats.docx}
                        onChange={(e) => {
                          const nextDocx = e.target.checked;
                          setDraftSyncSettings((prev) => ({
                            ...prev,
                            formats: {
                              docx: !nextDocx && !prev.formats.markdown ? true : nextDocx,
                              markdown: prev.formats.markdown,
                            },
                          }));
                        }}
                        className="h-4 w-4 accent-[#14532D]"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-2 rounded-lg border border-[#EAE5DA] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] px-3 py-2 cursor-pointer">
                      <span className="font-semibold text-[#1A1816] dark:text-[#E8ECF2]">نسخه متنی Markdown (.md)</span>
                      <input
                        type="checkbox"
                        checked={draftSyncSettings.formats.markdown}
                        onChange={(e) => {
                          const nextMd = e.target.checked;
                          setDraftSyncSettings((prev) => ({
                            ...prev,
                            formats: {
                              docx: !nextMd && !prev.formats.docx ? true : prev.formats.docx,
                              markdown: nextMd,
                            },
                          }));
                        }}
                        className="h-4 w-4 accent-[#14532D]"
                      />
                    </label>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                      نام پوشه ریشه اختصاصی در درایو (اختیاری)
                    </label>
                    <input
                      type="text"
                      value={draftSyncSettings.customRootFolderName || ''}
                      onChange={(e) =>
                        setDraftSyncSettings((prev) => ({
                          ...prev,
                          customRootFolderName: e.target.value,
                        }))
                      }
                      placeholder="پیش‌فرض: دیتابیس مرجع تخصصی خودرو"
                      className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                    />
                  </div>
                </div>
              </div>

              {/* Save Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-4 py-3">
                <div className="text-[11px] text-[#57534E] dark:text-[#A8B3C5] tabular-nums">
                  {lastSyncedAt
                    ? `آخرین همگام‌سازی موفق: ${formatRevisionTimestampFa(lastSyncedAt)}`
                    : 'تنظیمات برای پروژه فعلی ذخیره و بلافاصله اعمال می‌شوند.'}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftSyncSettings(
                        normalizeDriveAutoSyncSettings(DEFAULT_DRIVE_AUTO_SYNC_SETTINGS)
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs font-semibold text-[#57534E] dark:text-[#A8B3C5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>پیش‌فرض</span>
                  </button>

                  <button
                    type="button"
                    data-testid="drive-autosync-save-btn"
                    disabled={savingSyncSettings}
                    onClick={() => void handleSaveAutoSyncSettings()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-60 cursor-pointer"
                  >
                    {savingSyncSettings ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>ذخیره تنظیمات همگام‌سازی</span>
                  </button>
                </div>
              </div>
            </div>
          ) : !workspaceAccessToken ? (
            <div className="rounded-xl border border-[#D8E2EE] dark:border-[#2A3F5C] bg-[#F5F8FC] dark:bg-[#152030] p-6 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white dark:bg-[#161D27] border border-[#D8E2EE] dark:border-[#2A3F5C] text-[#1E3A5F] dark:text-[#7EB3F5]">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                  اتصال امن با حساب گوگل لازم است
                </h3>
                <p className="text-xs text-[#57534E] dark:text-[#A8B3C5] leading-6">
                  برای خواندن و نوشتن فایل‌ها در Google Drive و Google Sheets، با حساب گوگل خود وارد شوید. توکن دسترسی فقط در حافظه موقت همین نشست نگهداری می‌شود.
                </p>
              </div>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => void handleConnectClick()}
                  disabled={connectingWorkspace}
                  className="gsi-material-button inline-flex items-center gap-3 rounded-lg border border-[#747775] bg-white dark:bg-[#161D27] px-4 py-2.5 text-sm font-semibold text-[#1F1F1F] shadow-xs hover:bg-[#F8FAFD] dark:hover:bg-[#232E3E] disabled:opacity-60 cursor-pointer"
                >
                  {connectingWorkspace ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
                  ) : (
                    <svg className="h-5 w-5" viewBox="0 0 48 48" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                  )}
                  <span>Sign in with Google · اتصال به Drive و Sheets</span>
                </button>
              </div>
            </div>
          ) : activeTab === 'import' ? (
            <div className="space-y-4">
              {/* Search & Filter Row */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C] dark:text-[#8E9BB0]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void fetchDriveFilesList();
                    }}
                    placeholder="جستجو در نام فایل‌های Google Drive..."
                    className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] pr-9 pl-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
                  />
                </div>

                <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs font-semibold text-[#44403C] dark:text-[#B8C4D6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlySpreadsheets}
                    onChange={(e) => setOnlySpreadsheets(e.target.checked)}
                    className="accent-[#1E3A5F]"
                  />
                  <span>فقط Google Sheets</span>
                </label>

                <button
                  type="button"
                  onClick={() => void fetchDriveFilesList()}
                  disabled={loadingFiles}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#EEF3F8] dark:bg-[#172436] px-3 py-2 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#DFEAF5] dark:hover:bg-[#1F314A] disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`}
                  />
                  <span>بروزرسانی</span>
                </button>
              </div>

              {/* Dynamic Sheet Tab Selector (when user selects a Google Sheet) */}
              {selectedSheetMeta && (
                <div className="rounded-xl border border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#F5F8FC] dark:bg-[#152030] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      انتخاب تب‌های فایل Google Sheet: «{selectedSheetMeta.title}»
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSheetMeta(null)}
                      className="text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5] hover:underline cursor-pointer"
                    >
                      بستن
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {selectedSheetMeta.tabs.map((tab) => {
                      const checked = selectedImportTabs.includes(tab.title);
                      return (
                        <label
                          key={tab.sheetId}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                            checked
                              ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-white dark:bg-[#161D27] text-[#1E3A5F] dark:text-[#7EB3F5]'
                              : 'border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#57534E] dark:text-[#A8B3C5]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedImportTabs((prev) =>
                                e.target.checked
                                  ? [...prev, tab.title]
                                  : prev.filter((t) => t !== tab.title)
                              );
                            }}
                            className="accent-[#1E3A5F]"
                          />
                          <span>{tab.title}</span>
                        </label>
                      );
                    })}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={
                        selectedImportTabs.length === 0 || importingFileId !== null
                      }
                      onClick={() => {
                        const file = driveFiles.find(
                          (f) => f.id === selectedSheetMeta.spreadsheetId
                        );
                        if (file) {
                          void handleImportDriveItem(file, selectedImportTabs);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-50 cursor-pointer"
                    >
                      {importingFileId === selectedSheetMeta.spreadsheetId && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      <span>
                        افزودن {toPersianDigits(selectedImportTabs.length)} تب به صف مرحله ۱
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Drive File List */}
              {loadingFiles ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#57534E] dark:text-[#A8B3C5]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
                  <span>در حال دریافت فایل‌ها از Google Drive...</span>
                </div>
              ) : driveFiles.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-8 text-center text-xs text-[#57534E] dark:text-[#A8B3C5]">
                  فایل سازگاری در Google Drive یافت نشد. می‌توانید عبارت جستجو را تغییر دهید یا فایل‌های `.md` / `.docx` / `.pdf` / Google Docs / Sheets را در درایو قرار دهید.
                </div>
              ) : (
                <ul className="divide-y divide-[#EFECE4] dark:divide-[#263142] rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27]">
                  {driveFiles.map((file) => {
                    const isSheet = file.mimeType === GOOGLE_SHEET_MIME;
                    const isSlides = file.mimeType === GOOGLE_SLIDES_MIME;
                    const busy = importingFileId === file.id;
                    return (
                      <li
                        key={file.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[#FCFBF8] dark:hover:bg-[#232E3E]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              isSheet
                                ? 'bg-[#EEF6F0] dark:bg-[#112A1E] text-[#14532D] dark:text-[#6EE7B7]'
                                : isSlides
                                  ? 'bg-[#FEF6E7] dark:bg-[#1C2532] text-[#92400E] dark:text-[#FCD34D]'
                                  : 'bg-[#EEF3F8] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5]'
                            }`}
                          >
                            {isSheet ? (
                              <Table2 className="h-4 w-4" />
                            ) : isSlides ? (
                              <Presentation className="h-4 w-4" />
                            ) : (
                              <FileText className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]" dir="auto">
                              {file.name}
                            </div>
                            <div className="text-[11px] text-[#78716C] dark:text-[#8E9BB0]">
                              {isSheet
                                ? 'Google Sheets'
                                : isSlides
                                  ? 'Google Slides'
                                  : file.mimeType === GOOGLE_DOC_MIME
                                    ? 'Google Docs'
                                    : 'فایل درایو'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isSheet ? (
                            <button
                              type="button"
                              disabled={loadingSheetTabs || busy}
                              onClick={() => void handleInspectSheetForImport(file)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#14532D]/40 bg-[#EEF6F0] dark:bg-[#112A1E] px-3 py-1.5 text-xs font-bold text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#E1F0E5] dark:hover:bg-[#173A29] disabled:opacity-50 cursor-pointer"
                            >
                              <Table2 className="h-3.5 w-3.5" />
                              <span>انتخاب تب‌ها و ورود</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleImportDriveItem(file)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#EEF3F8] dark:bg-[#172436] px-3 py-1.5 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#DFEAF5] dark:hover:bg-[#1F314A] disabled:opacity-50 cursor-pointer"
                            >
                              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              <span>افزودن به صف مرحله ۱</span>
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : !book ? (
            <div className="rounded-xl border border-dashed border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-8 text-center text-xs text-[#57534E] dark:text-[#A8B3C5] leading-6">
              برای ارسال سند کتاب به Google Drive یا ساخت گزارش در Google Sheets، ابتدا مراحل ۱ تا ۳ را اجرا کنید تا خروجی کتاب ساخته شود.
            </div>
          ) : (
            <div className="space-y-5">
              {/* Mandatory Explicit Confirmation Dialog Before Any Drive/Sheets Mutation */}
              {pendingConfirmation && (
                <div
                  role="alertdialog"
                  aria-label="تأیید عملیات تغییر یا ایجاد در Google Workspace"
                  className="rounded-xl border-2 border-[#B45309] bg-[#FFFBEB] dark:bg-[#2A2010] p-4 space-y-3"
                >
                  <div className="text-xs sm:text-sm font-extrabold text-[#92400E] dark:text-[#FCD34D]">
                    تأیید نهایی پیش از اعمال تغییر در حساب گوگل شما
                  </div>
                  <p className="text-xs text-[#78350F] dark:text-[#FCD34D] leading-6">
                    {pendingConfirmation.kind === 'drive_upload'
                      ? pendingConfirmation.overwriteFileId
                        ? `فایل موجود «${pendingConfirmation.overwriteFileName}» در Google Drive شما با نسخه جدید («${pendingConfirmation.fileName}») بازنویسی خواهد شد. آیا مطمئن هستید؟`
                        : `یک فایل جدید با نام «${pendingConfirmation.fileName}» در Google Drive شما ساخته و ذخیره خواهد شد. آیا تأیید می‌کنید؟`
                      : pendingConfirmation.kind === 'sheet_create'
                        ? `یک Google Sheet جدید با عنوان «${pendingConfirmation.spreadsheetTitle}» شامل ${toPersianDigits(
                            pendingConfirmation.tabNames.length
                          )} تب (${pendingConfirmation.tabNames.join('، ')}) در حساب شما ایجاد خواهد شد.`
                        : pendingConfirmation.kind === 'doc_create'
                          ? `یک سند بومی Google Docs جدید با عنوان «${pendingConfirmation.docTitle}» شامل متن ساختاریافته کتاب در حساب شما ساخته خواهد شد. آیا تأیید می‌کنید؟`
                          : pendingConfirmation.kind === 'slides_create'
                            ? `یک فایل ارائه Google Slides جدید با عنوان «${pendingConfirmation.presentationTitle}» شامل خلاصه فصل‌ها و نقشه‌های WinOLS در حساب شما ساخته خواهد شد. آیا تأیید می‌کنید؟`
                            : `داده‌های تب «${pendingConfirmation.sheetTitle}» در فایل Google Sheet «${pendingConfirmation.spreadsheetTitle}» به‌روزرسانی و بازنویسی خواهد شد. آیا تأیید می‌کنید؟`}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={executingMutation}
                      onClick={() => void handleConfirmMutation()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] dark:bg-[#1D6B40] px-4 py-2 text-xs font-bold text-white hover:bg-[#0F4022] disabled:opacity-60 cursor-pointer"
                    >
                      {executingMutation && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      <span>تأیید و اجرای عملیات</span>
                    </button>
                    <button
                      type="button"
                      disabled={executingMutation}
                      onClick={() => setPendingConfirmation(null)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-4 py-2 text-xs font-bold text-[#44403C] dark:text-[#B8C4D6] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] cursor-pointer"
                    >
                      انصراف
                    </button>
                  </div>
                </div>
              )}

              {/* Dedicated Workspace Folder Banner */}
              <div className="rounded-xl border border-[#B8D5E5] bg-[#F0F7FB] dark:bg-[#161D27] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white">
                    <FolderOpen className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] truncate">
                      پوشه اختصاصی در Google Drive: «{dedicatedWorkspace?.rootFolder.name || 'کتاب مرجع و دایرةالمعارف کالیبراسیون خودرو و ریمپ — Hossein Roosta'}»
                    </div>
                    <div className="text-[11px] text-[#475569] dark:text-[#A8B3C5]">
                      تمامی خروجی‌های Word، جداول WinOLS 2.24 و اسناد تحلیلی به صورت شسته رفته در زیرپوشه‌های این شاخه تفکیک می‌شوند.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={settingUpWorkspace}
                  onClick={() => void ensureWorkspaceFolders()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F] dark:border-[#4F8FEA] bg-white dark:bg-[#161D27] px-3 py-1.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#1F314A] cursor-pointer"
                >
                  {settingUpWorkspace ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>همگام‌سازی پوشه اختصاصی</span>
                </button>
              </div>

              {/* Export Section 1: Save Book to Google Drive */}
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  <UploadCloud className="h-4 w-4" />
                  <span>۱. ذخیره فایل نهایی کتاب در Google Drive</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                      نام فایل در Google Drive
                    </label>
                    <input
                      type="text"
                      value={driveExportFileName}
                      onChange={(e) => setDriveExportFileName(e.target.value)}
                      className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                      فرمت خروجی
                    </label>
                    <select
                      value={driveExportFormat}
                      onChange={(e) =>
                        setDriveExportFormat(e.target.value as 'docx' | 'md')
                      }
                      className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2]"
                    >
                      <option value="docx">Word (.docx)</option>
                      <option value="md">Markdown (.md)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                    حالت ذخیره (فایل جدید یا جایگزینی فایل موجود)
                  </label>
                  <select
                    value={overwriteDriveFileId}
                    onChange={(e) => setOverwriteDriveFileId(e.target.value)}
                    className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                  >
                    <option value="">ایجاد فایل جدید در Google Drive</option>
                    {driveFiles
                      .filter(
                        (f) =>
                          f.mimeType !== GOOGLE_DOC_MIME &&
                          f.mimeType !== GOOGLE_SHEET_MIME &&
                          f.mimeType !== GOOGLE_SLIDES_MIME
                      )
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          به‌روزرسانی و جایگزینی: {f.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!driveExportFileName.trim() || executingMutation}
                    onClick={() => {
                      const targetFile = driveFiles.find(
                        (f) => f.id === overwriteDriveFileId
                      );
                      setPendingConfirmation({
                        kind: 'drive_upload',
                        fileName: driveExportFileName.trim(),
                        format: driveExportFormat,
                        overwriteFileId: targetFile?.id || null,
                        overwriteFileName: targetFile?.name || null,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-50 cursor-pointer"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span>ذخیره در Google Drive</span>
                  </button>
                </div>
              </div>

              {/* Export Section 2: Export Audit + Chapters + WinOLS Maps to Google Sheets */}
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#14532D] dark:text-[#6EE7B7]">
                    <Table2 className="h-4 w-4" />
                    <span>۲. خروجی گزارش ممیزی، سرفصل‌ها و نقشه‌های WinOLS در Google Sheets</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      name="sheetExportMode"
                      checked={sheetExportMode === 'new'}
                      onChange={() => setSheetExportMode('new')}
                      className="accent-[#14532D]"
                    />
                    <span>ایجاد Google Sheet جدید (۳ تب کامل)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      name="sheetExportMode"
                      checked={sheetExportMode === 'update'}
                      onChange={() => setSheetExportMode('update')}
                      className="accent-[#14532D]"
                    />
                    <span>به‌روزرسانی یک Google Sheet موجود</span>
                  </label>
                </div>

                {sheetExportMode === 'new' ? (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                      عنوان فایل Google Sheets جدید
                    </label>
                    <input
                      type="text"
                      value={newSheetTitle}
                      onChange={(e) => setNewSheetTitle(e.target.value)}
                      className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                        انتخاب Google Sheet
                      </label>
                      <select
                        value={targetUpdateSheetId}
                        onChange={(e) => setTargetUpdateSheetId(e.target.value)}
                        className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                      >
                        <option value="">انتخاب کنید...</option>
                        {spreadsheetDriveFiles.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                        تب مقصد در شیت
                      </label>
                      <select
                        value={targetUpdateTabTitle}
                        disabled={!targetUpdateSheetMeta || loadingSheetTabs}
                        onChange={(e) => setTargetUpdateTabTitle(e.target.value)}
                        className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] disabled:opacity-50"
                      >
                        {targetUpdateSheetMeta ? (
                          targetUpdateSheetMeta.tabs.map((t) => (
                            <option key={t.sheetId} value={t.title}>
                              {t.title}
                            </option>
                          ))
                        ) : (
                          <option value="">ابتدا شیت را انتخاب کنید</option>
                        )}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                        بخش داده برای نوشتن
                      </label>
                      <select
                        value={targetUpdatePayloadKey}
                        onChange={(e) =>
                          setTargetUpdatePayloadKey(
                            e.target.value as 'summary' | 'chapters' | 'winols'
                          )
                        }
                        className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                      >
                        <option value="winols">جدول نقشه‌های WinOLS</option>
                        <option value="chapters">فهرست فصل‌ها و بخش‌ها</option>
                        <option value="summary">خلاصه ممیزی و پوشش</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={
                      executingMutation ||
                      (sheetExportMode === 'new'
                        ? !newSheetTitle.trim()
                        : !targetUpdateSheetId || !targetUpdateTabTitle)
                    }
                    onClick={() => {
                      if (sheetExportMode === 'new') {
                        setPendingConfirmation({
                          kind: 'sheet_create',
                          spreadsheetTitle: newSheetTitle.trim(),
                          tabNames: [
                            'خلاصه_ممیزی',
                            'فهرست_فصل‌ها',
                            'نقشه‌های_WinOLS',
                          ],
                        });
                      } else {
                        setPendingConfirmation({
                          kind: 'sheet_update',
                          spreadsheetId: targetUpdateSheetId,
                          spreadsheetTitle:
                            targetUpdateSheetMeta?.title || 'Google Sheet',
                          sheetTitle: targetUpdateTabTitle,
                          sourceTabKey: targetUpdatePayloadKey,
                        });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] dark:bg-[#1D6B40] px-4 py-2 text-xs font-bold text-white hover:bg-[#0F4022] disabled:opacity-50 cursor-pointer"
                  >
                    <Table2 className="h-3.5 w-3.5" />
                    <span>
                      {sheetExportMode === 'new'
                        ? 'ساخت گزارش در Google Sheets'
                        : 'به‌روزرسانی تب در Google Sheets'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Export Section 3: Native Google Docs & Google Slides */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    <FileText className="h-4 w-4" />
                    <span>۳. ساخت سند بومی در Google Docs</span>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                      عنوان سند Google Docs
                    </label>
                    <input
                      type="text"
                      value={newDocTitle}
                      onChange={(e) => setNewDocTitle(e.target.value)}
                      className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={!newDocTitle.trim() || executingMutation}
                      onClick={() =>
                        setPendingConfirmation({
                          kind: 'doc_create',
                          docTitle: newDocTitle.trim(),
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-50 cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>ایجاد در Google Docs</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#92400E] dark:text-[#FCD34D]">
                    <Presentation className="h-4 w-4" />
                    <span>۴. ساخت اسلاید ارائه در Google Slides</span>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
                      عنوان ارائه Google Slides
                    </label>
                    <input
                      type="text"
                      value={newSlidesTitle}
                      onChange={(e) => setNewSlidesTitle(e.target.value)}
                      className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={!newSlidesTitle.trim() || executingMutation}
                      onClick={() =>
                        setPendingConfirmation({
                          kind: 'slides_create',
                          presentationTitle: newSlidesTitle.trim(),
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#92400E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#78350F] disabled:opacity-50 cursor-pointer"
                    >
                      <Presentation className="h-3.5 w-3.5" />
                      <span>ایجاد در Google Slides</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
