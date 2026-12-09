import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Code2,
  Eye,
  EyeOff,
  FileAudio,
  FileCode2,
  FileText,
  Heading2,
  Info,
  Lightbulb,
  Loader2,
  PenLine,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { ApiClient } from '../../lib/apiClient';
import {
  classifyContributionFileCategory,
  isWinolsPackageExtension,
  validateWinolsMetadata,
} from '../../lib/collaboration/contributionScoring';
import {
  CONTRIBUTION_SHEET_HEADERS,
  type KnowledgeWishlistItem,
  type TeamContributionRecord,
} from '../../lib/collaboration/platformTypes';
import {
  appendContributionRowsToSheet,
  autoSyncWorkspaceFileToDrive,
  DOCX_MIME_TYPE,
  ensureContributionLogSpreadsheet,
  isWorkspaceAuthExpiredError,
  uploadAutomotiveAssetToCategorizedDriveFolder,
  verifyGoogleWorkspaceConnection,
} from '../../lib/googleWorkspace';
import { exportBookToMarkdown, parseAnySourceFile } from '../../lib/formatParsers';
import type { ProjectHealthMonitorReport } from '../../lib/masterEncyclopedia/smartClusteringAndHealthMonitor';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';
import { MasterUnitRichRenderer } from './MasterUnitRichRenderer';
import { DryRunPreviewCard, type DryRunPreviewData } from './DryRunPreviewCard';
import {
  ContributionResultCard,
  type ContributionResultState,
} from './ContributionResultCard';
import {
  computeTextEditorStats,
  deriveSmartTitleSuggestion,
  formatFileSizeLabel,
  insertMarkdownSnippet,
  shouldAutoExpandMetadata,
  summarizeMetadataFields,
  type QuickMarkdownSnippetKind,
} from './contributeFormLogic';

interface Props {
  apiClient: ApiClient;
  workspaceAccessToken: string | null;
  onConnectWorkspace: () => Promise<string | null>;
  workspaceConfig: {
    driveRootFolderId: string | null;
    driveRootFolderName: string;
    sheetsSpreadsheetId: string | null;
    sheetsSpreadsheetUrl: string | null;
    sheetsTabName: string;
  };
  activeBounty: KnowledgeWishlistItem | null;
  onClearBounty: () => void;
  onContributionCompleted: () => void;
  onRequestWorkspaceConfirm: (req: WorkspaceConfirmRequest) => void;
  onOpenLibraryVolume: (volumeId: string) => void;
  isOwner: boolean;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export const ContributeUploadPanel: React.FC<Props> = ({
  apiClient,
  workspaceAccessToken,
  onConnectWorkspace,
  workspaceConfig,
  activeBounty,
  onClearBounty,
  onContributionCompleted,
  onRequestWorkspaceConfirm,
  onOpenLibraryVolume,
  isOwner,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const resultCardRef = useRef<HTMLElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [pastedTitle, setPastedTitle] = useState('');
  const [inputMode, setInputMode] = useState<'text' | 'file'>('text');
  const [isDragging, setIsDragging] = useState(false);

  // Progressive disclosure states
  const [policyExpanded, setPolicyExpanded] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [metadataExpanded, setMetadataExpanded] = useState(false);

  // WinOLS 2.24 & technical metadata fields
  const [vehicleModel, setVehicleModel] = useState(activeBounty?.vehicleModel || '');
  const [ecuModel, setEcuModel] = useState(activeBounty?.ecuModel || '');
  const [mapList, setMapList] = useState('');

  // Sync preferences
  const [syncToDriveAndSheet, setSyncToDriveAndSheet] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [submitProgressLabel, setSubmitProgressLabel] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [creatingSuggestedBountyId, setCreatingSuggestedBountyId] = useState<string | null>(null);
  const [createdSuggestedBountyIds, setCreatedSuggestedBountyIds] = useState<string[]>([]);
  const [syncingWorkspace, setSyncingWorkspace] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null);

  const [dryRunPreview, setDryRunPreview] = useState<DryRunPreviewData | null>(null);
  const [lastResult, setLastResult] = useState<ContributionResultState | null>(null);

  const editorStats = useMemo(() => computeTextEditorStats(pastedText), [pastedText]);
  const smartTitleSuggestion = useMemo(
    () => deriveSmartTitleSuggestion(pastedTitle, pastedText),
    [pastedTitle, pastedText]
  );

  const fileCategoryInfo = useMemo(() => {
    if (inputMode === 'text') {
      const effectiveTitle = smartTitleSuggestion || 'automotive-note';
      return classifyContributionFileCategory(`${effectiveTitle}.md`, 'md');
    }
    if (!selectedFile) return null;
    return classifyContributionFileCategory(selectedFile.name);
  }, [inputMode, selectedFile, smartTitleSuggestion]);

  const isWinolsSelected = Boolean(
    inputMode === 'file' &&
      fileCategoryInfo &&
      isWinolsPackageExtension(fileCategoryInfo.extension)
  );

  const filledMetadataSummary = useMemo(
    () => summarizeMetadataFields({ vehicleModel, ecuModel, mapList }),
    [vehicleModel, ecuModel, mapList]
  );

  // Sync bounty prefill and switch to file upload mode if bounty specifically wants a file format
  useEffect(() => {
    if (activeBounty) {
      if (activeBounty.vehicleModel) setVehicleModel(activeBounty.vehicleModel);
      if (activeBounty.ecuModel) setEcuModel(activeBounty.ecuModel);
      if (
        activeBounty.wantedFormat === 'ols' ||
        activeBounty.wantedFormat === 'kp' ||
        activeBounty.wantedFormat === 'pdf' ||
        activeBounty.wantedFormat === 'audio'
      ) {
        setInputMode('file');
      }
    }
  }, [activeBounty]);

  // Auto-expand Vehicle/ECU metadata whenever a WinOLS (.ols/.kp) file is selected or Bounty is active,
  // and cleanly collapse back if auto-opened by WinOLS when switching to text/non-WinOLS without filled fields
  const autoExpandedByWinolsRef = useRef(false);
  useEffect(() => {
    if (
      shouldAutoExpandMetadata({
        isWinolsSelected,
        hasActiveBounty: Boolean(activeBounty),
      })
    ) {
      if (isWinolsSelected && !activeBounty) {
        autoExpandedByWinolsRef.current = true;
      }
      setMetadataExpanded(true);
    } else if (autoExpandedByWinolsRef.current) {
      autoExpandedByWinolsRef.current = false;
      if (!vehicleModel.trim() && !ecuModel.trim() && !mapList.trim()) {
        setMetadataExpanded(false);
      }
    }
  }, [isWinolsSelected, activeBounty, vehicleModel, ecuModel, mapList]);

  // Smoothly scroll result card into view after a contribution finishes
  useEffect(() => {
    if (lastResult && resultCardRef.current) {
      resultCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [lastResult]);

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    setInputMode('file');
    setErrorMsg(null);
    setWorkspaceNotice(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFilePick(f);
  };

  const handleInsertSnippet = (kind: QuickMarkdownSnippetKind) => {
    const el = textareaRef.current;
    const selStart = el ? el.selectionStart : pastedText.length;
    const selEnd = el ? el.selectionEnd : pastedText.length;
    const { nextValue, nextSelectionStart, nextSelectionEnd } = insertMarkdownSnippet(
      pastedText,
      selStart,
      selEnd,
      kind
    );
    setPastedText(nextValue);
    setErrorMsg(null);
    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(nextSelectionStart, nextSelectionEnd);
    });
  };

  const executeDriveAndSheetSync = async (
    result: ContributionResultState,
    token: string,
    options?: {
      onStageLabel?: (labelFa: string) => void;
    }
  ): Promise<TeamContributionRecord | null> => {
    setSyncingWorkspace(true);
    setWorkspaceNotice(null);
    const reportStage = options?.onStageLabel;

    try {
      let driveFileId = result.contribution.driveFileId;
      let driveWebViewLink = result.contribution.driveWebViewLink;
      let driveFolderPath = result.contribution.driveFolderPath;

      const isAcceptedContribution =
        result.contribution.status === 'added' || result.contribution.status === 'partial_merge';

      // 1. Upload accepted / partial raw file OR synthesized Markdown note directly to scoped Google Drive
      if (isAcceptedContribution && result.recommendedDriveFolder) {
        let uploadBytes: Uint8Array | null = null;
        let uploadFileName = result.contribution.fileName;
        let uploadMimeType = 'application/octet-stream';

        if (result.rawFile) {
          const ab = await result.rawFile.arrayBuffer();
          uploadBytes = new Uint8Array(ab);
          uploadFileName = result.rawFile.name;
          uploadMimeType = result.rawFile.type || 'application/octet-stream';
        } else if (result.textNoteMarkdown && result.textNoteMarkdown.trim().length > 0) {
          uploadBytes = new TextEncoder().encode(result.textNoteMarkdown);
          uploadFileName = result.contribution.fileName.endsWith('.md')
            ? result.contribution.fileName
            : `${result.contribution.fileName}.md`;
          uploadMimeType = 'text/markdown;charset=utf-8';
        }

        if (uploadBytes) {
          reportStage?.('در حال آپلود خودکار فایل در پوشه Google Drive...');
          const uploaded = await uploadAutomotiveAssetToCategorizedDriveFolder({
            accessToken: token,
            rootFolderId: workspaceConfig.driveRootFolderId,
            rootFolderName: workspaceConfig.driveRootFolderName,
            categoryFolder: result.recommendedDriveFolder.categoryFolder,
            subFolder: result.recommendedDriveFolder.subFolder,
            fileName: uploadFileName,
            mimeType: uploadMimeType,
            contentBytes: uploadBytes,
            description: [
              result.contribution.vehicleModel ? `خودرو: ${result.contribution.vehicleModel}` : '',
              result.contribution.ecuModel ? `ECU: ${result.contribution.ecuModel}` : '',
              result.contribution.mapList ? `جداول: ${result.contribution.mapList}` : '',
            ]
              .filter(Boolean)
              .join(' | '),
          });
          driveFileId = uploaded.id;
          driveWebViewLink = uploaded.webViewLink;
          driveFolderPath = uploaded.folderPath;
        }
      }

      // 2. Immediately rebuild & overwrite the updated Reference Volume .docx inside Google Drive before completion
      let syncedVolumeDocxName: string | null = null;
      let volSyncWarning: string | null = null;
      if (isAcceptedContribution && result.contribution.detectedVolumeId) {
        try {
          reportStage?.('در حال به‌روزرسانی خودکار نسخه Word جزوه در Google Drive...');
          const { bytes, fileName } = await apiClient.downloadCollabVolumeDocx(
            result.contribution.detectedVolumeId
          );
          const volumeUpload = await autoSyncWorkspaceFileToDrive({
            accessToken: token,
            rootFolderId: workspaceConfig.driveRootFolderId,
            rootFolderName: workspaceConfig.driveRootFolderName,
            bucket: 'wordDocx',
            fileName,
            mimeType: DOCX_MIME_TYPE,
            data: bytes,
            description: `به‌روزرسانی خودکار جزوه پس از ادغام «${result.contribution.fileName}»`,
          });
          syncedVolumeDocxName = volumeUpload.name;
        } catch (volErr) {
          if (isWorkspaceAuthExpiredError(volErr)) throw volErr;
          volSyncWarning =
            volErr instanceof Error
              ? volErr.message
              : 'به‌روزرسانی خودکار فایل Word جزوه در درایو ناموفق بود';
          console.warn('[Contribute] Volume docx auto-sync warning:', volErr);
        }
      }

      // 3. Ensure Contribution Log Google Sheet exists & append the 13-column row
      reportStage?.('در حال ثبت گزارش در Google Sheets...');
      const sheetInfo = await ensureContributionLogSpreadsheet({
        accessToken: token,
        existingSpreadsheetId: workspaceConfig.sheetsSpreadsheetId,
        parentFolderId: workspaceConfig.driveRootFolderId,
        tabName: workspaceConfig.sheetsTabName,
        headers: CONTRIBUTION_SHEET_HEADERS,
      });

      const updatedSheetRow = [...result.sheetRow];
      if (driveWebViewLink) {
        updatedSheetRow[12] = driveWebViewLink;
      }

      await appendContributionRowsToSheet({
        accessToken: token,
        spreadsheetId: sheetInfo.spreadsheetId,
        tabName: sheetInfo.tabName,
        rows: [updatedSheetRow],
      });

      // Persist newly created sheet ID if Owner created it for the first time
      if (isOwner && sheetInfo.created) {
        await apiClient
          .updateCollabOwnerSettings({
            sheetsSpreadsheetId: sheetInfo.spreadsheetId,
            sheetsSpreadsheetUrl: sheetInfo.spreadsheetUrl,
            sheetsTabName: sheetInfo.tabName,
          })
          .catch(() => undefined);
      }

      const synced = await apiClient.updateCollabContributionWorkspaceSync(
        result.contribution.id,
        {
          driveFileId,
          driveWebViewLink,
          driveFolderPath,
          sheetSynced: true,
        }
      );

      setLastResult((prev) =>
        prev ? { ...prev, contribution: synced.contribution } : prev
      );
      setWorkspaceNotice(
        syncedVolumeDocxName
          ? `فایل به‌صورت خودکار در پوشه Google Drive ذخیره شد، جزوه Word («${syncedVolumeDocxName}») به‌روزرسانی گردید و گزارش در Google Sheets ثبت شد.`
          : volSyncWarning
            ? `فایل در پوشه Google Drive ذخیره و در Sheets ثبت شد؛ اما هنگام به‌روزرسانی خودکار فایل Word جزوه خطا رخ داد (${volSyncWarning}).`
            : isAcceptedContribution
              ? 'فایل به‌صورت خودکار در پوشه دسته‌بندی‌شده Google Drive ذخیره شد و ردیف گزارش مشارکت در Google Sheets ثبت گردید.'
              : 'گزارش بررسی در Google Sheets ثبت شد (فایل تکراری یا ردشده مجدداً در Google Drive آپلود نشد).'
      );
      onContributionCompleted();
      return synced.contribution;
    } catch (err) {
      setWorkspaceNotice(
        err instanceof Error
          ? err.message
          : 'خطا در همگام‌سازی خودکار با Google Drive / Sheets. از دکمه همگام‌سازی استفاده کنید.'
      );
      return null;
    } finally {
      setSyncingWorkspace(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setWorkspaceNotice(null);

    if (inputMode === 'file' && !selectedFile) {
      setErrorMsg('لطفاً ابتدا یک فایل تخصصی خودرو انتخاب کنید.');
      return;
    }
    if (inputMode === 'text' && !editorStats.isSubmitReady) {
      setErrorMsg('لطفاً حداقل ۲۵ کاراکتر متن فنی خودرو وارد کنید.');
      return;
    }

    const effectiveTitle = smartTitleSuggestion || 'یادداشت فنی خودرو';
    const fileName =
      inputMode === 'file'
        ? selectedFile!.name
        : `${(pastedTitle.trim() || effectiveTitle || 'note-automotive').replace(/\.md$/i, '')}.md`;
    const meta = classifyContributionFileCategory(fileName);

    // Client-side immediate validation for WinOLS 2.24 (.ols / .kp)
    const winolsCheck = validateWinolsMetadata({
      extension: meta.extension,
      vehicleModel,
      ecuModel,
      mapList,
    });
    if (!winolsCheck.valid) {
      setMetadataExpanded(true);
      setErrorMsg(winolsCheck.errorFa || 'تکمیل مدل خودرو یا ECU برای فایل WinOLS الزامی است.');
      return;
    }

    setSubmitting(true);
    setSubmitProgressLabel('در حال آماده‌سازی فایل و بررسی اتصال Google Drive...');

    try {
      // Ensure valid Workspace token at the very start (keeps mobile browser user-gesture alive for OAuth popup if needed)
      let activeToken = workspaceAccessToken;
      if (syncToDriveAndSheet) {
        if (activeToken) {
          try {
            await verifyGoogleWorkspaceConnection({ accessToken: activeToken });
          } catch (tokenErr) {
            if (isWorkspaceAuthExpiredError(tokenErr)) {
              activeToken = await onConnectWorkspace();
            }
          }
        } else {
          activeToken = await onConnectWorkspace();
        }
      }

      setSubmitProgressLabel('در حال بررسی و ادغام مرجع در پایگاه دانش...');

      let extractedText = '';
      let base64Data: string | undefined;
      let mimeType = 'text/plain';

      if (inputMode === 'text') {
        extractedText = pastedText.trim();
        mimeType = 'text/markdown';
      } else if (selectedFile) {
        mimeType = selectedFile.type || 'application/octet-stream';
        const isBinaryOrMedia =
          meta.category === 'ols' ||
          meta.category === 'kp' ||
          meta.category === 'pdf' ||
          meta.category === 'audio' ||
          meta.category === 'ecu_binary';
        const needsTextParse =
          meta.category === 'text' ||
          meta.category === 'word' ||
          meta.category === 'pdf' ||
          meta.category === 'ecu_definition';

        const sharedBuffer =
          isBinaryOrMedia || needsTextParse ? await selectedFile.arrayBuffer() : null;

        if (isBinaryOrMedia && sharedBuffer) {
          base64Data = arrayBufferToBase64(sharedBuffer);
        }

        if (needsTextParse && sharedBuffer) {
          try {
            const parsedBook = await parseAnySourceFile({
              name: selectedFile.name,
              buffer: sharedBuffer,
            });
            const md = exportBookToMarkdown(parsedBook).trim();
            if (md.length > 0) {
              extractedText = md;
            }
          } catch {
            if (meta.category === 'text' || meta.category === 'ecu_definition') {
              extractedText = await selectedFile.text();
            } else if (meta.category === 'word') {
              base64Data = arrayBufferToBase64(sharedBuffer);
            }
          }
        }
      }

      const response = await apiClient.submitCollabContribution({
        fileName,
        mimeType,
        extractedText: extractedText || undefined,
        base64Data,
        vehicleModel: vehicleModel.trim() || undefined,
        ecuModel: ecuModel.trim() || undefined,
        mapList: mapList.trim() || undefined,
        bountyId: activeBounty?.id || undefined,
      });

      const nextResult: ContributionResultState = {
        contribution: response.contribution,
        sheetRow: response.sheetRow,
        recommendedDriveFolder: response.recommendedDriveFolder,
        bountyFulfilled: response.bountyFulfilled,
        transcriptPreview: response.transcriptPreview,
        crossReferenceRoutedCount: response.crossReferenceRoutedCount,
        projectHealthReport: response.projectHealthReport,
        rawFile: inputMode === 'file' ? selectedFile : null,
        textNoteMarkdown:
          inputMode === 'text'
            ? `# ${effectiveTitle}\n\n${pastedText.trim()}`
            : null,
      };
      setLastResult(nextResult);
      setDryRunPreview(null);

      // Automatically sync to Google Drive + Sheets BEFORE reporting final completion
      if (syncToDriveAndSheet && activeToken) {
        const syncedContribution = await executeDriveAndSheetSync(nextResult, activeToken, {
          onStageLabel: (labelFa) => setSubmitProgressLabel(labelFa),
        });
        if (syncedContribution) {
          setLastResult((prev) =>
            prev ? { ...prev, contribution: syncedContribution } : prev
          );
        }
      } else if (syncToDriveAndSheet && !activeToken) {
        setWorkspaceNotice(
          'محتوا در دیتابیس مرجع ثبت شد؛ اما اتصال Google Workspace برقرار نشد. می‌توانید از کارت نتیجه، همگام‌سازی دستی را انجام دهید.'
        );
      }

      onContributionCompleted();

      if (
        response.contribution.status === 'added' ||
        response.contribution.status === 'partial_merge'
      ) {
        setSelectedFile(null);
        setPastedText('');
        setPastedTitle('');
        setMapList('');
        setShowLivePreview(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }

      if (response.bountyFulfilled) {
        onClearBounty();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارسال فایل.');
    } finally {
      setSubmitProgressLabel(null);
      setSubmitting(false);
    }
  };

  const handleManualWorkspaceSyncClick = async () => {
    if (!lastResult) return;
    let token = workspaceAccessToken;
    if (token) {
      try {
        await verifyGoogleWorkspaceConnection({ accessToken: token });
      } catch (err) {
        if (isWorkspaceAuthExpiredError(err)) {
          token = await onConnectWorkspace();
        }
      }
    } else {
      token = await onConnectWorkspace();
    }
    if (!token) return;
    const resolvedToken = token;
    onRequestWorkspaceConfirm({
      title: 'همگام‌سازی این مشارکت با Google Drive و Google Sheets',
      description:
        'فایل در پوشه تخصصی Google Drive آرشیو می‌شود، نسخه Word جزوه مربوطه به‌روزرسانی شده و ردیف ۱۳ ستونی در Google Sheets ثبت خواهد شد.',
      actionLabel: 'اجرای همگام‌سازی',
      details: [
        `فایل: ${lastResult.contribution.fileName}`,
        `وضعیت: ${lastResult.contribution.statusLabelFa}`,
      ],
      onConfirm: async () => {
        await executeDriveAndSheetSync(lastResult, resolvedToken);
      },
    });
  };

  const handleDryRunPreviewClick = async () => {
    setErrorMsg(null);
    let textToPreview = '';
    let previewFileName = 'note-automotive.md';

    if (inputMode === 'text') {
      if (!editorStats.isDryRunReady) {
        setErrorMsg('برای پیش‌نمایش خوشه‌بندی، حداقل ۲۰ کاراکتر متن فنی خودرو وارد کنید.');
        return;
      }
      textToPreview = pastedText.trim();
      const titleForFile = smartTitleSuggestion || 'note-automotive';
      previewFileName = `${titleForFile.replace(/\.md$/i, '')}.md`;
    } else {
      if (!selectedFile) {
        setErrorMsg('ابتدا یک فایل را برای پیش‌نمایش انتخاب کنید.');
        return;
      }
      previewFileName = selectedFile.name;
      try {
        const buf = await selectedFile.arrayBuffer();
        const parsed = await parseAnySourceFile({ name: selectedFile.name, buffer: buf });
        textToPreview = exportBookToMarkdown(parsed).trim();
      } catch {
        try {
          textToPreview = (await selectedFile.text()).trim();
        } catch {
          textToPreview = '';
        }
      }
      if (!textToPreview) {
        textToPreview = `فایل تخصصی ${selectedFile.name} (${vehicleModel || 'خودرو'} ${ecuModel || 'ECU'} ${mapList || ''})`;
      }
    }

    setPreviewing(true);
    try {
      const res = await apiClient.previewCollabIngest({
        fileName: previewFileName,
        extractedText: textToPreview,
        vehicleModel: vehicleModel.trim() || undefined,
        ecuModel: ecuModel.trim() || undefined,
        mapList: mapList.trim() || undefined,
      });
      setDryRunPreview(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در اجرای پیش‌نمایش خوشه‌بندی.');
    } finally {
      setPreviewing(false);
    }
  };

  const handleCreateSuggestedBounty = async (
    recId: string,
    bounty: NonNullable<ProjectHealthMonitorReport['recommendations'][number]['suggestedBounty']>
  ) => {
    setCreatingSuggestedBountyId(recId);
    try {
      await apiClient.createCollabWishlistItem({
        title: bounty.title,
        description: bounty.description,
        domainId: bounty.domainId,
        ecuModel: bounty.ecuModel || undefined,
        bonusScore: bounty.bonusScore,
      });
      setCreatedSuggestedBountyIds((prev) => [...prev, recId]);
      onContributionCompleted();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ثبت پیشنهاد در لیست نیازها.');
    } finally {
      setCreatingSuggestedBountyId(null);
    }
  };

  const livePreviewMarkdown = useMemo(() => {
    const body = pastedText.trim();
    const heading = pastedTitle.trim() ? `# ${pastedTitle.trim()}\n\n` : '';
    return `${heading}${body}`;
  }, [pastedTitle, pastedText]);

  return (
    <div className="mx-auto max-w-[1040px] space-y-4" dir="rtl">
      {/* 1. Compact Single-Line Notice Strip with Expandable Details */}
      <section
        aria-label="قوانین و فرمت‌های مجاز آپلود"
        className="rounded-xl border border-[#DFD7C8] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2 text-xs text-[#3E3934] dark:text-[#CBD5E1]">
            <Info className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <p className="truncate font-medium">
              صرفاً محتوای تخصصی خودرو پذیرفته می‌شود{' '}
              <span className="hidden sm:inline text-[#6B645B] dark:text-[#8E9BB0]">
                · فیلتر موارد تکراری و غیرمرتبط با صفر توکن
              </span>
            </p>
          </div>

          <button
            type="button"
            data-testid="toggle-upload-policy-btn"
            aria-expanded={policyExpanded}
            onClick={() => setPolicyExpanded((prev) => !prev)}
            className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFEAE0] dark:hover:bg-[#1E293B] cursor-pointer"
          >
            <span>{policyExpanded ? 'بستن قوانین' : 'مشاهده قوانین و فرمت‌های مجاز'}</span>
            {policyExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {policyExpanded && (
          <div
            data-testid="upload-policy-details"
            className="border-t border-[#EAE4D9] dark:border-[#222D3D] px-4 py-3 text-xs leading-6 text-[#4A453F] dark:text-[#B8C4D6] space-y-1.5"
          >
            <p>
              حوزه‌های مجاز: <strong className="text-[#1A1816] dark:text-[#E8ECF2]">مکانیک و تنظیم موتور، برق و الکترونیک، شبکه‌های مالتی‌پلکس، دیاگ و عیب‌یابی (DTC)، گیربکس، هیبرید/برقی، ریمپ، تیونینگ و فایل‌های WinOLS 2.24 (.ols و .kp)</strong>.
            </p>
            <p>
              فرمت‌های پشتیبانی‌شده: متن مستقیم / Markdown، PDF، Word (.docx)، فایل صوتی (MP3، WAV، M4A، OGG — تبدیل به متن فنی)، DAMOS/A2L/XDF/CSV و فایل‌های باینری ECU.
            </p>
            <p className="text-[#6B645B] dark:text-[#8E9BB0]">
              محتوای جدید با مقایسه هوشمند (Delta-Merge) به ۱۰ جلد کتاب مرجع افزوده می‌شود و فایل‌های تکراری پیش از مصرف توکن شناسایی می‌گردند.
            </p>
          </div>
        )}
      </section>

      {/* Active Wishlist Bounty Notice */}
      {activeBounty && (
        <div
          data-testid="active-bounty-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C9B37E] dark:border-[#8C6D2E] bg-[#FDF8EC] dark:bg-[#1F1C14] px-4 py-2.5"
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm text-[#5C4412] dark:text-[#FDE68A]">
            <Award className="h-4 w-4 shrink-0 text-[#9B6F12] dark:text-[#FBBF24]" />
            <span>
              متصل به نیاز دیتابیس: <strong className="font-bold">{activeBounty.title}</strong> ·
              پاداش ویژه:{' '}
              <span className="font-bold tabular-nums" dir="ltr">
                +{activeBounty.bonusScore}
              </span>{' '}
              امتیاز
            </span>
          </div>
          <button
            type="button"
            onClick={onClearBounty}
            className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium text-[#5C4412] dark:text-[#FDE68A] hover:bg-[#F4E7C8] dark:hover:bg-[#3A2C14] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>لغو اتصال</span>
          </button>
        </div>
      )}

      {/* 2. Main Focused Upload / Write Workspace Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 sm:p-6 shadow-[0_1px_2px_rgba(26,24,22,0.04)] space-y-5"
      >
        {/* Two Clear, Touch-Friendly Input Mode Cards */}
        <div
          role="tablist"
          aria-label="انتخاب روش افزودن دانش"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        >
          <button
            type="button"
            role="tab"
            data-testid="mode-tab-text"
            aria-selected={inputMode === 'text'}
            onClick={() => {
              setInputMode('text');
              setErrorMsg(null);
            }}
            className={`flex min-h-[56px] items-center gap-3 rounded-xl border p-3.5 text-right transition cursor-pointer ${
              inputMode === 'text'
                ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#F3F7FC] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5]'
                : 'border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#C5BEB0] dark:hover:border-[#3A4A63]'
            }`}
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                inputMode === 'text'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                  : 'bg-[#ECE7DD] dark:bg-[#1E293B] text-[#4A453F] dark:text-[#94A3B8]'
              }`}
            >
              <PenLine className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                درج متن یا یادداشت فنی جدید
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                یادداشت کارگاهی، کد خطا یا فرمول با پیش‌نمایش زنده
              </span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="mode-tab-file"
            aria-selected={inputMode === 'file'}
            onClick={() => {
              setInputMode('file');
              setErrorMsg(null);
            }}
            className={`flex min-h-[56px] items-center gap-3 rounded-xl border p-3.5 text-right transition cursor-pointer ${
              inputMode === 'file'
                ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#F3F7FC] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5]'
                : 'border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#C5BEB0] dark:hover:border-[#3A4A63]'
            }`}
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                inputMode === 'file'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                  : 'bg-[#ECE7DD] dark:bg-[#1E293B] text-[#4A453F] dark:text-[#94A3B8]'
              }`}
            >
              <Upload className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                آپلود فایل تخصصی
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                PDF · Word · صوتی · <span className="bidi-isolate-ltr">WinOLS (.ols / .kp)</span>
              </span>
            </span>
          </button>
        </div>

        {/* Active Input Surface */}
        {inputMode === 'text' ? (
          <div className="space-y-3.5" data-testid="text-contribution-editor">
            {/* Optional / Smart Title Input */}
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="collab-paste-title"
                  className="text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1]"
                >
                  عنوان یادداشت یا مبحث فنی (اختیاری)
                </label>
                {!pastedTitle.trim() && smartTitleSuggestion && (
                  <button
                    type="button"
                    data-testid="apply-smart-title-btn"
                    onClick={() => setPastedTitle(smartTitleSuggestion)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>اعمال عنوان پیشنهادی: «{smartTitleSuggestion}»</span>
                  </button>
                )}
              </div>
              <input
                id="collab-paste-title"
                type="text"
                value={pastedTitle}
                onChange={(e) => setPastedTitle(e.target.value)}
                placeholder="مثلاً: عیب‌یابی شبکه CAN و سنسور مپ پژو ۲۰۶ TU5 (در صورت خالی بودن از متن استخراج می‌شود)"
                className="w-full min-h-[42px] rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2 text-sm text-[#1A1816] dark:text-[#E8ECF2] placeholder:text-[#8A8277] dark:placeholder:text-[#64748B] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
              />
            </div>

            {/* Clean Editor + Quick Format Helpers + Optional Live Preview */}
            <div className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] overflow-hidden focus-within:border-[#1E3A5F] dark:focus-within:border-[#4F8FEA]">
              {/* Compact Editor Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D5] dark:border-[#263142] bg-[#F5F2EB] dark:bg-[#131922] px-3 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="snippet-heading-btn"
                    onClick={() => handleInsertSnippet('heading')}
                    className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCD6CA] dark:border-[#2C3A4E] bg-white dark:bg-[#1A2332] px-2.5 py-1 text-xs font-medium text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F]/40 dark:hover:border-[#4F8FEA]/50 cursor-pointer"
                  >
                    <Heading2 className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                    <span>تیتر</span>
                  </button>

                  <button
                    type="button"
                    data-testid="snippet-note-btn"
                    onClick={() => handleInsertSnippet('note')}
                    className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCD6CA] dark:border-[#2C3A4E] bg-white dark:bg-[#1A2332] px-2.5 py-1 text-xs font-medium text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F]/40 dark:hover:border-[#4F8FEA]/50 cursor-pointer"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-[#9B6F12] dark:text-[#FBBF24]" />
                    <span>نکته فنی</span>
                  </button>

                  <button
                    type="button"
                    data-testid="snippet-code-btn"
                    onClick={() => handleInsertSnippet('code')}
                    className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCD6CA] dark:border-[#2C3A4E] bg-white dark:bg-[#1A2332] px-2.5 py-1 text-xs font-medium text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F]/40 dark:hover:border-[#4F8FEA]/50 cursor-pointer"
                  >
                    <Code2 className="h-3.5 w-3.5 text-[#1F6B43] dark:text-[#6EE7B7]" />
                    <span>کد / هگز</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="toggle-live-preview-btn"
                  aria-pressed={showLivePreview}
                  onClick={() => setShowLivePreview((prev) => !prev)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    showLivePreview
                      ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                      : 'border-[#DCD6CA] dark:border-[#2C3A4E] bg-white dark:bg-[#1A2332] text-[#4A453F] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#232F42]'
                  }`}
                >
                  {showLivePreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>پیش‌نمایش زنده</span>
                </button>
              </div>

              {/* Writing & Optional Split Preview Area */}
              <div className={showLivePreview ? 'grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-[#E6E0D5] dark:divide-[#263142]' : ''}>
                <div>
                  <label htmlFor="collab-paste-body" className="sr-only">
                    متن تخصصی خودرو (مکانیک، برق، مالتی‌پلکس، دیاگ یا ریمپ)
                  </label>
                  <textarea
                    ref={textareaRef}
                    id="collab-paste-body"
                    rows={7}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="متن تخصصی خود را اینجا بنویسید یا جای‌گذاری کنید تا با ۱۰ جلد مرجع مقایسه و بخش‌های جدید اضافه شوند..."
                    className="w-full resize-y bg-transparent p-4 text-sm leading-8 text-[#1A1816] dark:text-[#E8ECF2] placeholder:text-[#8A8277] dark:placeholder:text-[#64748B] focus:outline-none"
                  />
                </div>

                {showLivePreview && (
                  <div
                    data-testid="text-live-preview-pane"
                    className="max-h-[340px] overflow-y-auto bg-[#FCFBF8] dark:bg-[#131922] p-4"
                  >
                    <p className="mb-2 text-[11px] font-semibold text-[#6B645B] dark:text-[#8E9BB0]">
                      پیش‌نمایش قالب کتابخانه مرجع
                    </p>
                    {livePreviewMarkdown.trim() ? (
                      <MasterUnitRichRenderer content={livePreviewMarkdown} />
                    ) : (
                      <p className="py-8 text-center text-xs text-[#8A8277] dark:text-[#64748B]">
                        با نوشتن متن در ویرایشگر، نتیجه قالب‌بندی بلافاصله اینجا نمایش داده می‌شود.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Clean Word & Readiness Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D5] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#11161E] px-3.5 py-2 text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                <span
                  className={
                    editorStats.isSubmitReady
                      ? 'font-semibold text-[#1F6B43] dark:text-[#6EE7B7]'
                      : ''
                  }
                >
                  {editorStats.isSubmitReady
                    ? 'آماده بررسی و درج در پایگاه دانش'
                    : `حداقل ${editorStats.remainingCharsForSubmit} کاراکتر دیگر برای ثبت وارد کنید`}
                </span>
                <span>
                  {editorStats.wordCount} کلمه · {editorStats.trimmedLength} کاراکتر
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Clean Drag & Drop File Workspace */
          <div
            data-testid="file-dropzone-area"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition ${
              isDragging
                ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#1E3A5F]/5 dark:bg-[#7EB3F5]/10'
                : selectedFile
                  ? 'border-[#2E6B4E]/60 dark:border-[#34D399]/50 bg-[#F4FAF6] dark:bg-[#10241A]'
                  : 'border-[#D5CEC2] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] hover:border-[#1E3A5F]/60 dark:hover:border-[#4F8FEA]/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.pdf,.docx,.mp3,.wav,.m4a,.ogg,.webm,.aac,.flac,.ols,.kp,.damos,.a2l,.xdf,.csv,.bin,.ori,.mod,.hex,.mpc,.fls,.epr"
              onChange={(e) => {
                handleFilePick(e.target.files?.[0] || null);
                e.currentTarget.value = '';
              }}
              className="hidden"
              id="collab-file-upload"
            />

            {selectedFile ? (
              <div className="flex flex-col items-center gap-2.5" data-testid="selected-file-summary">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1E3A5F]/10 dark:bg-[#7EB3F5]/15 text-[#1E3A5F] dark:text-[#7EB3F5]">
                  {isWinolsSelected ? (
                    <FileCode2 className="h-6 w-6" />
                  ) : fileCategoryInfo?.category === 'audio' ? (
                    <FileAudio className="h-6 w-6" />
                  ) : (
                    <FileText className="h-6 w-6" />
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]" dir="ltr">
                    {selectedFile.name}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#5A544C] dark:text-[#A8B3C5] tabular-nums">
                    <span className="font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      {fileCategoryInfo?.labelFa}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatFileSizeLabel(selectedFile.size)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-medium text-[#1F6B43] dark:text-[#6EE7B7]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      آماده پردازش
                    </span>
                  </div>
                </div>

                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[38px] rounded-lg border border-[#D5CEC2] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3.5 py-1.5 text-xs font-medium text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#F5F2EB] dark:hover:bg-[#232E3E] cursor-pointer"
                  >
                    تغییر فایل
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedFile(null)}
                    className="min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium text-[#8C2D2D] dark:text-[#FCA5A5] hover:bg-[#FCECEC] dark:hover:bg-[#3A1C1C] cursor-pointer"
                  >
                    حذف
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1E3A5F]/10 dark:bg-[#7EB3F5]/15 text-[#1E3A5F] dark:text-[#7EB3F5]">
                  <Upload className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#1A1816] dark:text-[#E8ECF2]">
                    فایل تخصصی خودرو را اینجا رها کنید یا انتخاب نمایید
                  </p>
                  <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                    PDF · Word (.docx) · متن و Markdown · صوتی (MP3, WAV, M4A) · <span className="bidi-isolate-ltr">WinOLS (.ols, .kp)</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[42px] rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] cursor-pointer"
                >
                  انتخاب فایل از دستگاه
                </button>
              </div>
            )}
          </div>
        )}

        {/* Progressive Disclosure: Vehicle & ECU Metadata Accordion (auto-opens on WinOLS or Active Bounty) */}
        <section
          aria-label="مشخصات تکمیلی خودرو و ECU"
          className={`rounded-xl border transition-colors ${
            isWinolsSelected
              ? 'border-[#1E3A5F]/45 dark:border-[#4F8FEA]/55 bg-[#F3F6FA] dark:bg-[#131F2E]'
              : 'border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117]'
          }`}
        >
          <button
            type="button"
            data-testid="metadata-accordion-toggle"
            aria-expanded={metadataExpanded}
            onClick={() => setMetadataExpanded((prev) => !prev)}
            className="flex w-full min-h-[46px] items-center justify-between gap-3 px-4 py-3 text-right cursor-pointer"
          >
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                {isWinolsSelected ? (
                  <>
                    مشخصات فایل WinOLS 2.24{' '}
                    <span className="bidi-isolate-ltr">(.ols / .kp)</span> — تکمیل مدل خودرو یا ECU الزامی است
                  </>
                ) : activeBounty ? (
                  'مشخصات تکمیلی خودرو و ECU (پیش‌پرکرده از نیاز دیتابیس)'
                ) : (
                  'افزودن مشخصات خودرو و ECU (اختیاری — برای دسته‌بندی دقیق‌تر)'
                )}
              </span>
              {!metadataExpanded && filledMetadataSummary && (
                <span className="mt-0.5 block truncate text-[11px] font-medium text-[#1E3A5F] dark:text-[#7EB3F5]">
                  {filledMetadataSummary}
                </span>
              )}
            </div>

            <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
              <span>{metadataExpanded ? 'بستن' : 'تکمیل مشخصات'}</span>
              {metadataExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </span>
          </button>

          {metadataExpanded && (
            <div
              data-testid="metadata-accordion-body"
              className="border-t border-[#E6E0D5] dark:border-[#263142] px-4 pb-4 pt-3.5 space-y-3"
            >
              {isWinolsSelected && (
                <p
                  data-testid="winols-requirement-note"
                  className="text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]"
                >
                  الزام WinOLS: برای فایل‌های باینری .ols یا مپ‌پک .kp تکمیل حداقل یکی از دو فیلد «مدل خودرو» یا «مدل ECU» الزامی است و امتیاز ویژه WinOLS لحاظ می‌شود.
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="collab-vehicle-model"
                    className="mb-1 block text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1]"
                  >
                    مدل خودرو {isWinolsSelected ? '(الزامی در صورت خالی بودن ECU)' : '(اختیاری)'}
                  </label>
                  <input
                    id="collab-vehicle-model"
                    type="text"
                    value={vehicleModel}
                    onChange={(e) => setVehicleModel(e.target.value)}
                    placeholder="مثلاً: Peugeot 206 TU5 / دنا پلاس توربو"
                    className="w-full min-h-[40px] rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-sm text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="collab-ecu-model"
                    className="mb-1 block text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1]"
                  >
                    مدل ECU {isWinolsSelected ? '(الزامی در صورت خالی بودن خودرو)' : '(اختیاری)'}
                  </label>
                  <input
                    id="collab-ecu-model"
                    type="text"
                    value={ecuModel}
                    onChange={(e) => setEcuModel(e.target.value)}
                    placeholder="مثلاً: Bosch ME7.4.4 / MED17.4.4 / Siemens SIM2K"
                    className="w-full min-h-[40px] rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-sm text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="collab-map-list"
                    className="mb-1 block text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1]"
                  >
                    لیست نقشه‌ها / جداول (Map List — اختیاری)
                  </label>
                  <input
                    id="collab-map-list"
                    type="text"
                    value={mapList}
                    onChange={(e) => setMapList(e.target.value)}
                    placeholder="مثلاً: KFZW, KFZW2, LAMFA, KFMIRL, LDRXN, کاتاف، دمای فن"
                    className="w-full min-h-[40px] rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-sm text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Clean Single Action Row: Workspace Sync Toggle + Dry-Run + Submit */}
        <div className="flex flex-col gap-3 border-t border-[#EFEAE0] dark:border-[#222D3D] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <label
            title="در صورت فعال بودن، فایل در پوشه دسته‌بندی‌شده Google Drive آپلود، نسخه Word جزوه به‌روزرسانی و گزارش در Google Sheets ثبت می‌شود."
            className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#3E3934] dark:text-[#CBD5E1]"
          >
            <input
              type="checkbox"
              checked={syncToDriveAndSheet}
              onChange={(e) => setSyncToDriveAndSheet(e.target.checked)}
              className="h-4 w-4 rounded border-[#C8C0B2] text-[#1E3A5F] dark:text-[#7EB3F5] focus:ring-[#1E3A5F]"
            />
            <span>همگام‌سازی خودکار با Drive و Google Sheets</span>
          </label>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="button"
              data-testid="dry-run-preview-btn"
              disabled={previewing || submitting}
              onClick={handleDryRunPreviewClick}
              className="inline-flex w-full sm:w-auto min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#1E3A5F]/30 dark:border-[#7EB3F5]/35 bg-[#F4F7FB] dark:bg-[#152030] px-4 py-2 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] transition hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] disabled:opacity-60 cursor-pointer"
            >
              {previewing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>در حال پیش‌تحلیل...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>پیش‌نمایش خوشه‌بندی و سلامت (Dry-Run)</span>
                </>
              )}
            </button>

            <button
              type="submit"
              data-testid="submit-contribution-btn"
              disabled={submitting}
              className="inline-flex w-full sm:w-auto min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{submitProgressLabel || 'در حال بررسی و ثبت...'}</span>
                </>
              ) : (
                <>
                  <CloudUpload className="h-4 w-4" />
                  <span>بررسی و ارسال به دیتابیس مرجع</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Dry-Run Preview & Health Card */}
        {dryRunPreview && (
          <DryRunPreviewCard preview={dryRunPreview} onClose={() => setDryRunPreview(null)} />
        )}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] p-3.5 text-sm text-[#8C2D2D] dark:text-[#FCA5A5]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </form>

      {/* 3. Clean Result Summary Card & Primary Bridge to Reference Library */}
      {lastResult && (
        <ContributionResultCard
          ref={resultCardRef}
          result={lastResult}
          workspaceNotice={workspaceNotice}
          syncingWorkspace={syncingWorkspace}
          creatingSuggestedBountyId={creatingSuggestedBountyId}
          createdSuggestedBountyIds={createdSuggestedBountyIds}
          onOpenLibraryVolume={onOpenLibraryVolume}
          onManualWorkspaceSyncClick={handleManualWorkspaceSyncClick}
          onCreateSuggestedBounty={handleCreateSuggestedBounty}
          onResetForNew={() => {
            setLastResult(null);
            setWorkspaceNotice(null);
            setErrorMsg(null);
          }}
        />
      )}
    </div>
  );
};
