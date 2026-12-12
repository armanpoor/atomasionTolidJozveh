import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronDown,
  Download,
  FolderOpen,
  Globe,
  Grid2x2,
  History,
  Image as ImageIcon,
  LineChart,
  ListTree,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Printer,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import { AuthGate } from './components/AuthGate';
import { WorkspaceSidebar } from './components/WorkspaceSidebar';
import { PipelineStepper } from './components/PipelineStepper';
import { OutlineEditorView } from './components/OutlineEditorView';
import type { QuickDraftStrategy } from './lib/quickDraftBuilder';
import { AuditConflictsView } from './components/AuditConflictsView';
import { StageExportView, StageIngestView } from './components/WorkflowStageViews';
import { ProjectsDashboardWidget } from './components/ProjectsDashboardWidget';
import { AssistantDrawer } from './components/AssistantDrawer';
import { BookPreview } from './components/BookPreview';
import {
  DeepReviewPanel,
  DeepReviewProgressState,
} from './components/DeepReviewPanel';
import { AdaptiveProjectProfileBanner } from './components/AdaptiveProjectProfileBanner';
import { CollaborativeHubShell } from './components/collaborative/CollaborativeHubShell';

const WinolsMapWorkbench = lazy(() =>
  import('./components/WinolsMapWorkbench').then((m) => ({ default: m.WinolsMapWorkbench }))
);
const AiProviderModal = lazy(() =>
  import('./components/AiProviderModal').then((m) => ({ default: m.AiProviderModal }))
);
const ProjectChangeLogModal = lazy(() =>
  import('./components/ProjectChangeLogModal').then((m) => ({ default: m.ProjectChangeLogModal }))
);
const GoogleWorkspaceModal = lazy(() =>
  import('./components/GoogleWorkspaceModal').then((m) => ({ default: m.GoogleWorkspaceModal }))
);
const PrintPreviewModal = lazy(() =>
  import('./components/PrintPreviewModal').then((m) => ({ default: m.PrintPreviewModal }))
);
const MasterEncyclopediaAdminModal = lazy(() =>
  import('./components/MasterEncyclopediaAdminModal').then((m) => ({
    default: m.MasterEncyclopediaAdminModal,
  }))
);
const SkillStudioModal = lazy(() =>
  import('./components/admin/SkillStudioModal').then((m) => ({ default: m.SkillStudioModal }))
);
import {
  buildStudioToolMenuItems,
  type StudioToolMenuActionId,
} from './components/collaborative/secondaryPanelsLogic';
import { ThemeToggleButton } from './components/ThemeToggleButton';
import { ChapterSidebar, SelectedChapterKey } from './components/ChapterSidebar';
import { QueuedUploadFile } from './components/FileDropzone';
import { useHarnessRunner } from './hooks/useHarnessRunner';
import { ApiClient } from './lib/apiClient';
import {
  extractWinolsMapGuides,
  WinolsExtractionReport,
} from './lib/winolsMapGuide';
import type { ProjectRevisionDto } from './lib/changeLogUtils';
import {
  AdaptiveProjectProfile,
  AiModelId,
  ChatProposal,
  DEFAULT_DOCX_CONFIG,
  DEFAULT_DRIVE_AUTO_SYNC_SETTINGS,
  DeepReviewReportDto,
  DocxExportConfig,
  DriveAutoSyncSettings,
  DriveAutoSyncTriggerEvent,
  DriveSyncedFileRecord,
  DriveSyncStatusSnapshot,
  FileRole,
  OutlineNodeDto,
  ParsedBook,
  ProjectBundleDto,
  ProjectSummaryDto,
  ValidationDomain,
  WorkflowMode,
} from './lib/bookTypes';
import {
  AiProviderConfig,
  AiQuotaProbeResponse,
  DEFAULT_AI_PROVIDER_CONFIG,
  getProviderDisplaySummary,
  resolveCapabilityRoutingPlan,
} from './lib/aiProviderConfig';
import {
  BOOK_WORKFLOW_STAGES,
  BookWorkflowStageId,
  computeWorkflowProgress,
} from './lib/bookWorkflow';
import { generateDocxBlob } from './lib/docxGenerator';
import { extractAiUsageFromCheckpoint } from './lib/aiUsageMetrics';
import { normalizeDeepReviewReport } from './lib/deepReviewStream';
import {
  detectFileFormat,
  exportBookToMarkdown,
  toPersianDigits,
} from './lib/formatParsers';
import {
  appendPersistentUploadHistoryEntries,
  loadPersistentUploadHistory,
  PersistentUploadHistoryEntry,
  preprocessIncomingSourceFile,
  savePersistentUploadHistory,
} from './lib/filePreprocessEngine';
import {
  FirestoreProjectLiveState,
  subscribeProjectLiveState,
  upsertProjectLiveState,
} from './lib/firebase';
import {
  autoSyncWorkspaceFileToDrive,
  DOCX_MIME_TYPE,
  fetchProjectDriveSyncSummary,
  isWorkspaceAuthExpiredError,
  MARKDOWN_MIME_TYPE,
  mergeDriveSyncedFileRecords,
  normalizeDriveAutoSyncSettings,
  shouldAutoSyncOnEvent,
} from './lib/googleWorkspace';

function makeSafeFileName(title: string, ext: 'docx' | 'md'): string {
  const safeBase = title
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s_-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 64);
  return `${safeBase || 'Persian_Unified_Document'}_VazirMedium_RTL.${ext}`;
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export default function App() {
  const {
    user,
    isGuest,
    loading: authLoading,
    signingIn,
    workspaceAccessToken,
    workspaceAccountEmail,
    workspaceError,
    hasWorkspaceAccess,
    signInWithGoogle,
    connectGoogleWorkspace,
    signOut,
    getIdToken,
  } = useAuth();

  // Keep user's optional personal / custom API keys strictly in session memory (never persisted)
  const [providerConfig, setProviderConfig] = useState<AiProviderConfig>(
    DEFAULT_AI_PROVIDER_CONFIG
  );
  const providerConfigRef = useRef<AiProviderConfig>(providerConfig);
  providerConfigRef.current = providerConfig;

  const api = useMemo(
    () => new ApiClient(getIdToken, () => providerConfigRef.current),
    [getIdToken]
  );

  const [projects, setProjects] = useState<ProjectSummaryDto[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [bundle, setBundle] = useState<ProjectBundleDto | null>(null);
  const [liveState, setLiveState] = useState<FirestoreProjectLiveState | null>(null);

  const [activeStage, setActiveStage] = useState<BookWorkflowStageId>(1);
  const [selectedView, setSelectedView] = useState<SelectedChapterKey>({ kind: 'cover' });
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [winolsWorkbenchOpen, setWinolsWorkbenchOpen] = useState(false);
  const [providerModalOpen, setProviderModalOpen] = useState(false);
  const [changeLogOpen, setChangeLogOpen] = useState(false);
  const [revisions, setRevisions] = useState<ProjectRevisionDto[]>([]);
  const [loadingRevisions, setLoadingRevisions] = useState(false);
  const [revisionsError, setRevisionsError] = useState<string | null>(null);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);
  const [savingCheckpoint, setSavingCheckpoint] = useState(false);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [skillStudioOpen, setSkillStudioOpen] = useState(false);
  const [googleWorkspaceModalOpen, setGoogleWorkspaceModalOpen] = useState(false);
  const [googleWorkspaceInitialTab, setGoogleWorkspaceInitialTab] = useState<'import' | 'export' | 'settings'>('import');
  const [driveSyncStatus, setDriveSyncStatus] = useState<DriveSyncStatusSnapshot>({
    state: 'disconnected',
    lastSyncedAt: null,
    lastCheckedAt: null,
  });
  const [driveSyncedFiles, setDriveSyncedFiles] = useState<DriveSyncedFileRecord[]>([]);
  const [checkingDriveStatus, setCheckingDriveStatus] = useState(false);
  const [syncingNowToDrive, setSyncingNowToDrive] = useState(false);
  const [showDashboardOverview, setShowDashboardOverview] = useState(false);
  const [highlightedOutlineNodeId, setHighlightedOutlineNodeId] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileChaptersOpen, setMobileChaptersOpen] = useState(false);
  const [studioToolsMenuOpen, setStudioToolsMenuOpen] = useState(false);
  const studioToolsMenuRef = useRef<HTMLDivElement | null>(null);
  const [stage4ToolsMenuOpen, setStage4ToolsMenuOpen] = useState(false);
  const stage4ToolsMenuRef = useRef<HTMLDivElement | null>(null);
  const [canManageEncyclopedia, setCanManageEncyclopedia] = useState(false);
  const [encyclopediaAdminOpen, setEncyclopediaAdminOpen] = useState(false);
  const [serverPersonalOutputAllowed, setServerPersonalOutputAllowed] = useState(false);
  const [enableUserPersonalOutput, setEnableUserPersonalOutput] = useState<boolean>(() => {
    try {
      return (
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('view') === 'studio'
      );
    } catch {
      return false;
    }
  });
  const [workspaceView, setWorkspaceView] = useState<'collaborative_hub' | 'personal_studio'>(
    () => {
      try {
        return typeof window !== 'undefined' &&
          new URLSearchParams(window.location.search).get('view') === 'studio'
          ? 'personal_studio'
          : 'collaborative_hub';
      } catch {
        return 'collaborative_hub';
      }
    }
  );

  useEffect(() => {
    if (!studioToolsMenuOpen && !stage4ToolsMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        studioToolsMenuOpen &&
        studioToolsMenuRef.current &&
        target &&
        !studioToolsMenuRef.current.contains(target)
      ) {
        setStudioToolsMenuOpen(false);
      }
      if (
        stage4ToolsMenuOpen &&
        stage4ToolsMenuRef.current &&
        target &&
        !stage4ToolsMenuRef.current.contains(target)
      ) {
        setStage4ToolsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStudioToolsMenuOpen(false);
        setStage4ToolsMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [studioToolsMenuOpen, stage4ToolsMenuOpen]);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    document.body.classList.add('modal-open');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileSidebarOpen]);

  useEffect(() => {
    let cancelled = false;
    const isDirectStudioUrl =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('view') === 'studio';

    if (!user) {
      setCanManageEncyclopedia(false);
      setEncyclopediaAdminOpen(false);
      setServerPersonalOutputAllowed(false);
      if (!isDirectStudioUrl) {
        setEnableUserPersonalOutput(false);
        setWorkspaceView('collaborative_hub');
      }
      return;
    }
    api
      .getAuthCapabilities()
      .then((cap) => {
        if (!cancelled) {
          setCanManageEncyclopedia(Boolean(cap.canManageEncyclopedia));
          const serverAllowed = Boolean(
            (cap as { enableUserPersonalOutput?: boolean }).enableUserPersonalOutput
          );
          setServerPersonalOutputAllowed(serverAllowed);
          const personalEnabled = isDirectStudioUrl || serverAllowed;
          setEnableUserPersonalOutput(personalEnabled);
          if (isDirectStudioUrl) {
            setWorkspaceView('personal_studio');
          } else if (!personalEnabled) {
            setWorkspaceView('collaborative_hub');
          }
        }
      })
      .catch(() => {
        if (!cancelled && !isDirectStudioUrl) {
          setCanManageEncyclopedia(false);
          setServerPersonalOutputAllowed(false);
          setEnableUserPersonalOutput(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [api, user, isGuest]);

  const [queuedFiles, setQueuedFiles] = useState<QueuedUploadFile[]>([]);
  const [workflowMode, setWorkflowMode] = useState<WorkflowMode>('multi_merge');
  const [config, setConfig] = useState<DocxExportConfig>(DEFAULT_DOCX_CONFIG);

  const [autoSaveState, setAutoSaveState] = useState<{
    status: 'idle' | 'saving' | 'saved' | 'error';
    lastSavedAt: string | null;
    lastSyncTarget: 'settings' | 'units' | 'project' | null;
  }>({
    status: 'idle',
    lastSavedAt: null,
    lastSyncTarget: null,
  });

  const markAutoSaving = useCallback(() => {
    setAutoSaveState((prev) => ({ ...prev, status: 'saving' }));
  }, []);

  const markAutoSaved = useCallback(
    (target: 'settings' | 'units' | 'project' = 'project', timestamp?: string | null) => {
      setAutoSaveState({
        status: 'saved',
        lastSavedAt: timestamp || new Date().toISOString(),
        lastSyncTarget: target,
      });
    },
    []
  );

  const markAutoSaveError = useCallback(() => {
    setAutoSaveState((prev) => ({ ...prev, status: 'error' }));
  }, []);

  const handleHarnessBundleUpdated = useCallback(
    (nextBundle: ProjectBundleDto, nextRevisions?: ProjectRevisionDto[]) => {
      setBundle(nextBundle);
      markAutoSaved('units', nextBundle.project.updatedAt);
      if (Array.isArray(nextRevisions)) {
        setRevisions(nextRevisions);
      }
    },
    [markAutoSaved]
  );

  const harnessRunner = useHarnessRunner({
    api,
    bundle,
    ownerUid: user?.uid || null,
    onBundleUpdated: handleHarnessBundleUpdated,
    onSyncCompleteNavigateStage4: () => setActiveStage(4),
  });

  const [quotaProbe, setQuotaProbe] = useState<AiQuotaProbeResponse | null>(null);
  const [probingQuota, setProbingQuota] = useState(false);
  const lastAutoProbedProjectRef = useRef<string | null>(null);

  const [loadingProjects, setLoadingProjects] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [transcribingAudio, setTranscribingAudio] = useState(false);
  const [savingOutline, setSavingOutline] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [applyingQuickDraft, setApplyingQuickDraft] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [groundingNodeId, setGroundingNodeId] = useState<string | null>(null);
  const [enrichingFullGoogle, setEnrichingFullGoogle] = useState(false);
  const [resolvingImagesParallel, setResolvingImagesParallel] = useState(false);
  const [generatingAdaptiveVisuals, setGeneratingAdaptiveVisuals] = useState(false);
  const [runningDeepReview, setRunningDeepReview] = useState(false);
  const [deepReviewProgress, setDeepReviewProgress] = useState<DeepReviewProgressState | null>(null);
  const [deepReviewReport, setDeepReviewReport] = useState<DeepReviewReportDto | null>(null);
  const [groundingConflictId, setGroundingConflictId] = useState<string | null>(null);
  const [resolvingConflictId, setResolvingConflictId] = useState<string | null>(null);
  const [rescanningConflicts, setRescanningConflicts] = useState(false);

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerToast, setBannerToast] = useState<string | null>(null);
  const [ingestingWorkspaceQueue, setIngestingWorkspaceQueue] = useState(false);
  const pauseRequestedRef = useRef(false);

  // Sync Firestore real-time state for active project (skipped in Guest Mode — no Firebase Auth session)
  useEffect(() => {
    if (!user?.uid || !activeProjectId || isGuest) {
      setLiveState(null);
      return;
    }
    const unsub = subscribeProjectLiveState(user.uid, activeProjectId, (st) => {
      setLiveState(st);
    });
    return () => unsub();
  }, [user?.uid, activeProjectId, isGuest]);

  const syncFirestoreJobState = useCallback(
    async (
      projectId: string,
      patch: {
        stage: number;
        status: 'draft' | 'ingesting' | 'deduping' | 'awaiting_outline' | 'structuring' | 'completed' | 'paused' | 'error';
        progressPercent: number;
        message: string;
        workflowMode: WorkflowMode;
      }
    ) => {
      if (!user?.uid || isGuest) return;
      const mappedStatus: FirestoreProjectLiveState['status'] =
        patch.status === 'ingesting' || patch.status === 'deduping' || patch.status === 'structuring'
          ? 'running'
          : patch.status === 'error'
            ? 'failed'
            : patch.status;
      try {
        await upsertProjectLiveState(user.uid, projectId, {
          title: bundle?.project.title || 'پروژه تدوین',
          workflowMode: patch.workflowMode,
          stage: patch.stage,
          percent: patch.progressPercent,
          status: mappedStatus,
          stageMessage: patch.message,
          activeFileName: '',
          processedCount: 0,
          totalCount: queuedFiles.length || bundle?.sourceFiles.length || 0,
          paused: patch.status === 'paused',
        });
      } catch (err) {
        console.error('Firestore live state sync warning:', err);
      }
    },
    [user?.uid, isGuest, bundle?.project.title, bundle?.sourceFiles.length, queuedFiles.length]
  );

  const loadProjectBundle = useCallback(
    async (projectId: string) => {
      try {
        const b = await api.getProject(projectId);
        setBundle(b);
        setActiveProjectId(b.project.id);
        setWorkflowMode(b.project.workflowMode);
        const savedSettings = (b.project.settingsJson || {}) as Partial<DocxExportConfig>;
        setConfig({
          ...DEFAULT_DOCX_CONFIG,
          ...savedSettings,
          aiModel:
            typeof savedSettings.aiModel === 'string' && savedSettings.aiModel.trim()
              ? savedSettings.aiModel.trim()
              : DEFAULT_DOCX_CONFIG.aiModel,
          driveAutoSync: normalizeDriveAutoSyncSettings(
            savedSettings.driveAutoSync || DEFAULT_DRIVE_AUTO_SYNC_SETTINGS
          ),
          optimization: {
            ...DEFAULT_DOCX_CONFIG.optimization,
            ...(savedSettings.optimization || {}),
          },
        });
        const checkpoint = (b.project.checkpointJson || {}) as {
          lastDeepReview?: unknown;
          driveSyncStatus?: Partial<DriveSyncStatusSnapshot>;
          driveSyncedFiles?: DriveSyncedFileRecord[];
        };
        const savedReview = normalizeDeepReviewReport(checkpoint.lastDeepReview);
        setDeepReviewReport(savedReview);
        const persistedFiles = Array.isArray(checkpoint.driveSyncedFiles)
          ? checkpoint.driveSyncedFiles
          : [];
        setDriveSyncedFiles(persistedFiles);
        const persistedStatus = checkpoint.driveSyncStatus;
        setDriveSyncStatus((prev) => ({
          state: workspaceAccessToken
            ? persistedStatus?.lastSyncedAt
              ? 'synced'
              : 'idle'
            : 'disconnected',
          lastSyncedAt: persistedStatus?.lastSyncedAt ?? null,
          lastCheckedAt: prev.lastCheckedAt ?? persistedStatus?.lastCheckedAt ?? null,
          lastSyncedFileName: persistedStatus?.lastSyncedFileName ?? persistedFiles[0]?.fileName ?? null,
          lastSyncedFileUrl: persistedStatus?.lastSyncedFileUrl ?? persistedFiles[0]?.webViewLink ?? null,
          lastFolderPath: persistedStatus?.lastFolderPath ?? persistedFiles[0]?.folderPath ?? null,
          lastMessageFa: persistedStatus?.lastMessageFa ?? null,
          lastError: null,
          accountEmail: prev.accountEmail ?? persistedStatus?.accountEmail ?? null,
          accountName: prev.accountName ?? persistedStatus?.accountName ?? null,
          remoteFilesCount: prev.remoteFilesCount ?? persistedStatus?.remoteFilesCount ?? null,
        }));
        const progress = computeWorkflowProgress({ bundle: b, queuedFilesCount: 0 });
        setActiveStage(progress.recommendedStage);
        markAutoSaved('project', b.project.updatedAt);
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : 'خطا در بارگذاری پروژه.');
      }
    },
    [api, markAutoSaved]
  );

  const handleRunLiveProbe = useCallback(
    async (overrideConfig?: AiProviderConfig, overrideModel?: AiModelId) => {
      if (!user) return;
      setProbingQuota(true);
      try {
        const targetModel = overrideModel || config.aiModel;
        const result = await api.probeAiQuota(
          {
            projectId: activeProjectId || undefined,
            model: targetModel,
          },
          overrideConfig
        );
        setQuotaProbe(result);
      } catch (err) {
        setBannerError(
          err instanceof Error ? err.message : 'خطا در استعلام زنده سهمیه هوش مصنوعی.'
        );
      } finally {
        setProbingQuota(false);
      }
    },
    [user, api, activeProjectId, config.aiModel]
  );

  const handleLogProjectActivity = useCallback(
    (payload: {
      actionType: ProjectRevisionDto['actionType'];
      title: string;
      summary: string;
      captureSnapshot?: boolean;
      extraDetails?: Record<string, unknown>;
    }) => {
      if (!activeProjectId) return;
      void api
        .logProjectActivity(activeProjectId, payload)
        .then((res) => {
          if (res.revisions) {
            setRevisions(res.revisions);
          }
        })
        .catch(() => {
          // Non-blocking audit trail write
        });
    },
    [activeProjectId, api]
  );

  const handleCreateManualCheckpoint = useCallback(
    async (note: string) => {
      if (!activeProjectId) return;
      const trimmed = note.trim();
      setSavingCheckpoint(true);
      setRevisionsError(null);
      try {
        const res = await api.logProjectActivity(activeProjectId, {
          actionType: 'manual_checkpoint',
          title: trimmed
            ? `نقطه بازیابی دستی: ${trimmed}`
            : 'نقطه بازیابی دستی کاربر',
          summary:
            trimmed ||
            'ذخیره دستی اسنپ‌شات کامل سرفصل‌ها، واحدهای محتوا و خروجی سند برای بازگشت سریع در آینده.',
          captureSnapshot: true,
          extraDetails: {
            note: trimmed || null,
          },
        });
        if (res.revisions) {
          setRevisions(res.revisions);
        }
        setBannerToast('نقطه بازیابی دستی (اسنپ‌شات کامل پروژه) در تاریخچه ثبت شد.');
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'خطا در ثبت نقطه بازیابی دستی.';
        setRevisionsError(msg);
      } finally {
        setSavingCheckpoint(false);
      }
    },
    [activeProjectId, api]
  );

  const handleSaveProviderConfig = useCallback(
    (nextConfig: AiProviderConfig, nextGoogleModel?: AiModelId) => {
      providerConfigRef.current = nextConfig;
      setProviderConfig(nextConfig);
      if (nextGoogleModel) {
        const normalized = nextGoogleModel.trim() || DEFAULT_DOCX_CONFIG.aiModel;
        setConfig((prev) => {
          const updated = { ...prev, aiModel: normalized };
          if (activeProjectId) {
            void api
              .updateProject(activeProjectId, {
                settingsJson: updated as unknown as Record<string, unknown>,
              })
              .catch(() => {
                // ignore transient save warning
              });
          }
          return updated;
        });
      }
      const providerSummary = getProviderDisplaySummary(
        nextConfig,
        nextGoogleModel || config.aiModel
      );
      setBannerToast(
        `${providerSummary.providerLabel} (${providerSummary.modelLabel} · ${providerSummary.keySourceLabel}) برای این نشست فعال شد.`
      );
      handleLogProjectActivity({
        actionType: 'ai_provider_changed',
        title: `تغییر ارائه‌دهنده هوش مصنوعی به ${providerSummary.providerLabel}`,
        summary: `مدل فعال: ${providerSummary.modelLabel} · منبع کلید: ${providerSummary.keySourceLabel}`,
        extraDetails: {
          provider: nextConfig.provider,
          model: providerSummary.modelLabel,
          keySource: providerSummary.keySourceLabel,
        },
      });
      void handleRunLiveProbe(nextConfig, nextGoogleModel);
    },
    [activeProjectId, api, config.aiModel, handleLogProjectActivity, handleRunLiveProbe]
  );

  // Automatic live quota probe once per active project (ONLY when Personal Studio is active & server personal AI is enabled)
  useEffect(() => {
    if (
      !user ||
      !activeProjectId ||
      workspaceView !== 'personal_studio' ||
      !serverPersonalOutputAllowed
    ) {
      return;
    }
    if (lastAutoProbedProjectRef.current === activeProjectId) return;
    lastAutoProbedProjectRef.current = activeProjectId;
    void handleRunLiveProbe();
  }, [user, activeProjectId, workspaceView, serverPersonalOutputAllowed, handleRunLiveProbe]);

  // Initial Cloud SQL projects load on sign-in or Guest entry (ONLY when Personal Studio is active & enabled)
  useEffect(() => {
    if (!user) {
      setProjects([]);
      setActiveProjectId(null);
      setBundle(null);
      setRevisions([]);
      setChangeLogOpen(false);
      setPrintPreviewOpen(false);
      return;
    }
    if (workspaceView !== 'personal_studio' || !enableUserPersonalOutput) {
      setLoadingProjects(false);
      return;
    }
    let cancelled = false;
    setLoadingProjects(true);
    setBannerError(null);

    api
      .listProjects()
      .then(async ({ projects: list }) => {
        if (cancelled) return;
        if (list.length === 0) {
          if (isGuest) {
            const seeded = await api.seedGuestDemoProject();
            if (cancelled) return;
            setProjects([seeded.project]);
            setBundle(seeded);
            setActiveProjectId(seeded.project.id);
            setWorkflowMode(seeded.project.workflowMode);
            setSelectedView({ kind: 'cover' });
            const progress = computeWorkflowProgress({ bundle: seeded, queuedFilesCount: 0 });
            setActiveStage(progress.recommendedStage);
            markAutoSaved('project', seeded.project.updatedAt);
            setBannerToast(
              'حالت مهمان فعال شد — یک پروژه نمونه آماده با تاریخچه تغییرات و پیش‌نمایش چاپ A4 برای بررسی شما ایجاد شد.'
            );
          } else {
            const created = await api.createProject({
              title: 'پروژه تدوین و یکپارچه‌سازی جدید',
              workflowMode: 'multi_merge',
              settingsJson: DEFAULT_DOCX_CONFIG as unknown as Record<string, unknown>,
            });
            if (cancelled) return;
            setProjects([created.project]);
            setBundle(created);
            setActiveProjectId(created.project.id);
            markAutoSaved('project', created.project.updatedAt);
          }
        } else {
          setProjects(list);
          await loadProjectBundle(list[0].id);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setBannerError(err instanceof Error ? err.message : 'خطا در دریافت پروژه‌ها.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProjects(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, isGuest, workspaceView, enableUserPersonalOutput, api, loadProjectBundle]);

  const refreshProjectsList = useCallback(async () => {
    try {
      const { projects: list } = await api.listProjects();
      setProjects(list);
    } catch {
      // ignore transient list refresh error
    }
  }, [api]);

  const refreshProjectRevisions = useCallback(
    async (projectId?: string | null) => {
      const pid = projectId ?? activeProjectId;
      if (!pid) {
        setRevisions([]);
        return;
      }
      setLoadingRevisions(true);
      setRevisionsError(null);
      try {
        const res = await api.listProjectRevisions(pid);
        setRevisions(res.revisions || []);
      } catch (err) {
        setRevisionsError(
          err instanceof Error ? err.message : 'خطا در دریافت تاریخچه تغییرات پروژه.'
        );
      } finally {
        setLoadingRevisions(false);
      }
    },
    [activeProjectId, api]
  );

  const handleOpenChangeLog = useCallback(() => {
    setChangeLogOpen(true);
    void refreshProjectRevisions(activeProjectId);
  }, [activeProjectId, refreshProjectRevisions]);

  const handleRollbackRevision = useCallback(
    async (revision: ProjectRevisionDto) => {
      if (!activeProjectId) return;
      setRollingBackId(revision.id);
      setRevisionsError(null);
      setBannerError(null);
      try {
        const res = await api.rollbackProjectRevision(activeProjectId, revision.id);
        setBundle(res.bundle);
        setRevisions(res.revisions || []);
        setWorkflowMode(res.bundle.project.workflowMode);
        const savedSettings = (res.bundle.project.settingsJson || {}) as Partial<DocxExportConfig>;
        setConfig({
          ...DEFAULT_DOCX_CONFIG,
          ...savedSettings,
          aiModel:
            typeof savedSettings.aiModel === 'string' && savedSettings.aiModel.trim()
              ? savedSettings.aiModel.trim()
              : DEFAULT_DOCX_CONFIG.aiModel,
          driveAutoSync: normalizeDriveAutoSyncSettings(
            savedSettings.driveAutoSync || DEFAULT_DRIVE_AUTO_SYNC_SETTINGS
          ),
          optimization: {
            ...DEFAULT_DOCX_CONFIG.optimization,
            ...(savedSettings.optimization || {}),
          },
        });
        const restoredCheckpoint = (res.bundle.project.checkpointJson || {}) as {
          driveSyncStatus?: Partial<DriveSyncStatusSnapshot>;
          driveSyncedFiles?: DriveSyncedFileRecord[];
        };
        if (Array.isArray(restoredCheckpoint.driveSyncedFiles)) {
          setDriveSyncedFiles(restoredCheckpoint.driveSyncedFiles);
        }
        setSelectedView({ kind: 'cover' });
        const progress = computeWorkflowProgress({
          bundle: res.bundle,
          queuedFilesCount: 0,
        });
        setActiveStage(progress.recommendedStage);
        await refreshProjectsList();
        setBannerToast(
          `پروژه با موفقیت به نسخه «${revision.title}» بازگردانده شد و این بازگشت در تاریخچه ثبت گردید.`
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'بازگشت به نسخه قبلی با خطا مواجه شد.';
        setRevisionsError(msg);
        setBannerError(msg);
      } finally {
        setRollingBackId(null);
      }
    },
    [activeProjectId, api, refreshProjectsList]
  );

  const handleCreateProject = useCallback(
    async (mode: WorkflowMode) => {
      setBannerError(null);
      try {
        const created = await api.createProject({
          title: 'پروژه تدوین و یکپارچه‌سازی جدید',
          workflowMode: mode,
          settingsJson: config as unknown as Record<string, unknown>,
        });
        setQueuedFiles([]);
        setBundle(created);
        setActiveProjectId(created.project.id);
        setWorkflowMode(mode);
        setActiveStage(1);
        await refreshProjectsList();
        setBannerToast('پروژه جدید ایجاد شد. فایل‌های خود را برای شروع بارگذاری کنید.');
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : 'ایجاد پروژه جدید با خطا مواجه شد.');
      }
    },
    [api, config, refreshProjectsList]
  );

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      try {
        await api.deleteProject(projectId);
        const { projects: list } = await api.listProjects();
        setProjects(list);
        if (activeProjectId === projectId) {
          if (list.length > 0) {
            await loadProjectBundle(list[0].id);
          } else {
            await handleCreateProject('multi_merge');
          }
        }
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : 'خطا در حذف پروژه.');
      }
    },
    [api, activeProjectId, loadProjectBundle, handleCreateProject]
  );

  const handleChangeWorkflowMode = useCallback(
    (mode: WorkflowMode) => {
      setWorkflowMode(mode);
      if (mode === 'master_update') {
        setQueuedFiles((prev) =>
          prev.map((f, idx) => ({
            ...f,
            role: f.role || (idx === 0 ? 'master' : 'supplement'),
          }))
        );
      }
      if (activeProjectId) {
        markAutoSaving();
        void api
          .updateProject(activeProjectId, { workflowMode: mode })
          .then((b) => {
            setBundle(b);
            markAutoSaved('settings', b.project.updatedAt);
            void refreshProjectsList();
          })
          .catch(() => {
            markAutoSaveError();
          });
      }
    },
    [activeProjectId, api, refreshProjectsList, markAutoSaving, markAutoSaved, markAutoSaveError]
  );

  const [uploadHistory, setUploadHistory] = useState<PersistentUploadHistoryEntry[]>(() =>
    loadPersistentUploadHistory()
  );

  const handleClearUploadHistory = useCallback(() => {
    savePersistentUploadHistory([]);
    setUploadHistory([]);
  }, []);

  const handleAddFiles = useCallback(
    (files: File[]) => {
      const additions: QueuedUploadFile[] = files.map((f, idx) => ({
        id: `qf_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        name: f.name,
        format: detectFileFormat(f.name),
        sizeBytes: f.size,
        role:
          workflowMode === 'master_update'
            ? idx === 0
              ? 'master'
              : 'supplement'
            : 'standard',
        file: f,
        uploadStatus: 'pending',
        uploadProgress: 0,
      }));

      setQueuedFiles((prev) => {
        const hasMaster = prev.some((p) => p.role === 'master');
        const normalizedAdditions = additions.map((item, idx) => ({
          ...item,
          role:
            workflowMode === 'master_update'
              ? !hasMaster && idx === 0
                ? ('master' as FileRole)
                : ('supplement' as FileRole)
              : ('standard' as FileRole),
        }));
        return [...prev, ...normalizedAdditions];
      });
      setBannerError(null);

      // Run zero-token client-side format-specific preprocessing on text/md/csv/json/html files
      void Promise.all(
        additions.map(async (item) => {
          if (!item.file || item.format === 'docx' || item.format === 'pdf') {
            return null;
          }
          try {
            const rawText = await item.file.text();
            const report = preprocessIncomingSourceFile({
              fileName: item.name,
              format: item.format,
              rawText,
            });
            return { id: item.id, report };
          } catch {
            return null;
          }
        })
      ).then((results) => {
        const valid = results.filter(
          (r): r is { id: string; report: ReturnType<typeof preprocessIncomingSourceFile> } =>
            r !== null
        );
        if (valid.length === 0) return;
        const mapById = new Map(valid.map((v) => [v.id, v.report]));
        setQueuedFiles((prev) =>
          prev.map((qf) => {
            const rep = mapById.get(qf.id);
            return rep ? { ...qf, preprocessReport: rep } : qf;
          })
        );
      });
    },
    [workflowMode]
  );

  const handleImportWorkspaceFiles = useCallback(
    (items: QueuedUploadFile[]) => {
      if (items.length === 0) return;
      setQueuedFiles((prev) => {
        const hasMaster = prev.some((p) => p.role === 'master');
        const normalized: QueuedUploadFile[] = items.map((item, idx) => ({
          ...item,
          role:
            workflowMode === 'master_update'
              ? !hasMaster && idx === 0
                ? ('master' as FileRole)
                : ('supplement' as FileRole)
              : ('standard' as FileRole),
          uploadStatus: 'pending',
          uploadProgress: 0,
        }));
        return [...prev, ...normalized];
      });
      setActiveStage(1);
      setBannerError(null);
      setBannerToast(
        `${toPersianDigits(items.length)} فایل از Google Drive / Sheets به صف مرحله ۱ اضافه شد. برای استخراج دکمه «اجرای مرحله ۱» را بزنید.`
      );
    },
    [workflowMode]
  );

  const handleSetFileRole = useCallback((id: string, role: FileRole) => {
    setQueuedFiles((prev) =>
      prev.map((f) => {
        if (f.id === id) return { ...f, role };
        if (role === 'master' && f.role === 'master') return { ...f, role: 'supplement' };
        return f;
      })
    );
  }, []);

  const handleBulkSetFileRole = useCallback((ids: string[], role: FileRole) => {
    const idSet = new Set(ids);
    if (idSet.size === 0) return;
    setQueuedFiles((prev) =>
      prev.map((f) => {
        if (idSet.has(f.id)) {
          return { ...f, role };
        }
        return f;
      })
    );
  }, []);

  const handleBulkRemoveFiles = useCallback((ids: string[]) => {
    const idSet = new Set(ids);
    if (idSet.size === 0) return;
    setQueuedFiles((prev) => prev.filter((f) => !idSet.has(f.id)));
    setBannerToast(`${toPersianDigits(idSet.size)} فایل انتخاب‌شده از صف پروژه حذف شد.`);
  }, []);

  const handleLoadQuickDemoFiles = useCallback(() => {
    const file1Text = [
      '# فصل ۱: استانداردهای نگهداری سیستم سوخت',
      '## ۱-۱. فشار ریل و فیلتر',
      'نسبت هوا به سوخت استوکیومتری در موتورهای بنزینی برابر ۱۴.۷ به ۱ است.',
      'حداکثر فشار ایمن ریل سوخت در حالت بار کامل برابر ۴ بار اندازه‌گیری شده است.',
      'فیلتر بنزین باید هر ۲۰۰۰۰ کیلومتر تعویض شود تا انژکتورها آسیب نبینند.',
      '# فصل ۲: عیب‌یابی سنسور اکسیژن',
      'سنسور اکسیژن بالادست وظیفه تنظیم حلقه بسته پاشش سوخت را بر عهده دارد.',
    ].join('\n\n');

    const file2Text = [
      '# فصل ۱: استانداردهای نگهداری سیستم سوخت',
      '## ۱-۱. فشار ریل و فیلتر',
      'نسبت هوا به سوخت استوکیومتری در موتورهای بنزینی برابر ۱۴.۷ به ۱ است.',
      'حداکثر فشار ایمن ریل سوخت در حالت بار کامل برابر ۶ بار توصیه شده است.',
      'فیلتر بنزین باید هر ۲۰۰۰۰ کیلومتر تعویض شود. استفاده از سوخت با اکتان استاندارد عمر پمپ را دو برابر می‌کند.',
      '# فصل ۲: عیب‌یابی سنسور اکسیژن',
      'در صورت خرابی هیتر سنسور اکسیژن، خطای P0135 در حافظه ECU ثبت می‌شود و مصرف سوخت بالا می‌رود.',
    ].join('\n\n');

    setQueuedFiles([
      {
        id: `demo_1_${Date.now()}`,
        name: 'راهنمای_فنی_نسخه_۱.md',
        format: 'md',
        sizeBytes: new Blob([file1Text]).size,
        role: workflowMode === 'master_update' ? 'master' : 'standard',
        presetText: file1Text,
        uploadStatus: 'pending',
        uploadProgress: 0,
        preprocessReport: preprocessIncomingSourceFile({
          fileName: 'راهنمای_فنی_نسخه_۱.md',
          format: 'md',
          rawText: file1Text,
        }),
      },
      {
        id: `demo_2_${Date.now()}`,
        name: 'جزوه_تکمیلی_کارگاه_۲.md',
        format: 'md',
        sizeBytes: new Blob([file2Text]).size,
        role: workflowMode === 'master_update' ? 'supplement' : 'standard',
        presetText: file2Text,
        uploadStatus: 'pending',
        uploadProgress: 0,
        preprocessReport: preprocessIncomingSourceFile({
          fileName: 'جزوه_تکمیلی_کارگاه_۲.md',
          format: 'md',
          rawText: file2Text,
        }),
      },
    ]);
    setBannerToast('۲ فایل نمونه (دارای هم‌پوشانی و یک تناقض عددی ۴ بار در برابر ۶ بار) آماده پردازش شد.');
  }, [workflowMode]);

  // Stage 1 ONLY: Chunked Batch File Ingestion & Atomic Extraction (no dedup/formatting yet)
  const handleRunStage1Ingest = useCallback(async () => {
    if (!activeProjectId) return;

    if (queuedFiles.length === 0) {
      if (bundle && bundle.sourceFiles.length > 0) {
        const progress = computeWorkflowProgress({ bundle, queuedFilesCount: 0 });
        setActiveStage(progress.recommendedStage);
        setBannerToast('فایل‌های این پروژه قبلاً استخراج شده‌اند. می‌توانید مرحله بعدی را اجرا کنید.');
      } else {
        setBannerError('لطفاً ابتدا حداقل یک فایل را به صف بارگذاری اضافه کنید.');
      }
      return;
    }

    setProcessing(true);
    pauseRequestedRef.current = false;
    setBannerError(null);
    setBannerToast(null);
    setMobileSidebarOpen(false);

    // Initialize all queued files to 'pending' before starting batches
    setQueuedFiles((prev) =>
      prev.map((qf) => ({
        ...qf,
        uploadStatus: 'pending',
        uploadProgress: 5,
      }))
    );

    try {
      await api.updateProject(activeProjectId, {
        workflowMode,
        settingsJson: config as unknown as Record<string, unknown>,
      });

      const batchSize = 5;
      let processedCount = 0;
      let latestBundle: ProjectBundleDto | null = null;

      for (let i = 0; i < queuedFiles.length; i += batchSize) {
        if (pauseRequestedRef.current) {
          await api.updateProject(activeProjectId, { status: 'paused', pipelineStage: 1 });
          await syncFirestoreJobState(activeProjectId, {
            stage: 1,
            status: 'paused',
            progressPercent: Math.round((processedCount / queuedFiles.length) * 100),
            message: `توقف موقت پس از استخراج ${toPersianDigits(processedCount)} از ${toPersianDigits(queuedFiles.length)} فایل`,
            workflowMode,
          });
          setBannerToast('استخراج فایل‌ها به‌صورت موقت متوقف شد. هر زمان خواستید ادامه دهید.');
          setProcessing(false);
          return;
        }

        const slice = queuedFiles.slice(i, i + batchSize);
        const sliceIds = new Set(slice.map((s) => s.id));

        // Transition current batch slice to 'uploading'
        setQueuedFiles((prev) =>
          prev.map((qf) =>
            sliceIds.has(qf.id)
              ? { ...qf, uploadStatus: 'uploading', uploadProgress: 55 }
              : qf
          )
        );

        await syncFirestoreJobState(activeProjectId, {
          stage: 1,
          status: 'ingesting',
          progressPercent: Math.round((processedCount / queuedFiles.length) * 90) + 5,
          message: `مرحله ۱: استخراج اتمی فایل‌های ${toPersianDigits(i + 1)} تا ${toPersianDigits(Math.min(queuedFiles.length, i + batchSize))}...`,
          workflowMode,
        });

        const prepared = await Promise.all(
          slice.map(async (item) => {
            if (item.presetText !== undefined) {
              return {
                name: item.name,
                format: item.format,
                role: item.role || 'standard',
                sizeBytes: item.sizeBytes,
                text: item.presetText,
              };
            }
            if (item.file) {
              if (item.format === 'docx' || item.format === 'pdf') {
                return {
                  name: item.name,
                  format: item.format,
                  role: item.role || 'standard',
                  sizeBytes: item.sizeBytes,
                  base64: await fileToBase64(item.file),
                };
              }
              return {
                name: item.name,
                format: item.format,
                role: item.role || 'standard',
                sizeBytes: item.sizeBytes,
                text: await item.file.text(),
              };
            }
            return {
              name: item.name,
              format: item.format,
              role: item.role || 'standard',
              sizeBytes: item.sizeBytes,
              text: '',
            };
          })
        );

        const shouldReplaceFirstBatch = !(bundle && bundle.sourceFiles.length > 0);
        const res = await api.ingestFilesBatch(activeProjectId, {
          replaceExisting: i === 0 && shouldReplaceFirstBatch,
          files: prepared,
        });
        latestBundle = res.bundle;
        setBundle(res.bundle);
        if (res.bundle?.project?.settingsJson) {
          const syncedSettings = res.bundle.project.settingsJson as Partial<DocxExportConfig>;
          setConfig((prev) => ({
            ...prev,
            ...syncedSettings,
            optimization: {
              ...prev.optimization,
              ...(syncedSettings.optimization || {}),
            },
          }));
        }
        processedCount += slice.length;

        // Record each ingested file in persistent cross-session Upload History
        const projectTitleForHistory =
          res.bundle?.project.title ||
          projects.find((p) => p.id === activeProjectId)?.title ||
          'پروژه فعال';
        const historyEntries: PersistentUploadHistoryEntry[] = (res.ingested || []).map(
          (ing, idx) => {
            const matchedSlice =
              slice.find((s) => s.name === ing.fileName) || slice[idx];
            return {
              id: `hist_${activeProjectId}_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
              fileName: ing.fileName,
              format: matchedSlice?.format || detectFileFormat(ing.fileName),
              fileRole: matchedSlice?.role || 'standard',
              sizeBytes: matchedSlice?.sizeBytes || 0,
              wordCount: ing.wordCount || 0,
              unitCount: ing.unitCount || 0,
              projectId: activeProjectId,
              projectTitle: projectTitleForHistory,
              ingestedAt: new Date().toISOString(),
              classification:
                ing.classification ||
                matchedSlice?.preprocessReport?.classification ||
                'pure_automotive',
              prunedOffTopicSegmentsCount:
                ing.prunedOffTopicSegmentsCount ??
                matchedSlice?.preprocessReport?.prunedOffTopicSegmentsCount ??
                0,
              keptAutomotiveSegmentsCount:
                ing.keptAutomotiveSegmentsCount ??
                matchedSlice?.preprocessReport?.keptAutomotiveSegmentsCount ??
                ing.unitCount ??
                1,
              estimatedTokensSaved:
                ing.estimatedTokensSaved ??
                matchedSlice?.preprocessReport?.estimatedTokensSaved ??
                0,
              tokenSavingsPercent:
                ing.tokenSavingsPercent ??
                matchedSlice?.preprocessReport?.tokenSavingsPercent ??
                0,
              summaryFa:
                ing.preprocessSummaryFa ||
                matchedSlice?.preprocessReport?.summaryFa ||
                `استخراج موفق ${toPersianDigits(ing.unitCount)} واحد متنی (${toPersianDigits(ing.wordCount)} کلمه)`,
            };
          }
        );
        if (historyEntries.length > 0) {
          const updatedHistory = appendPersistentUploadHistoryEntries(historyEntries);
          setUploadHistory(updatedHistory);
        }

        // Mark current batch slice as 'complete' (100%)
        setQueuedFiles((prev) =>
          prev.map((qf) =>
            sliceIds.has(qf.id)
              ? { ...qf, uploadStatus: 'complete', uploadProgress: 100 }
              : qf
          )
        );
      }

      // Keep completed items visible with 'complete' (100%) status bar in the queue
      markAutoSaved('units', latestBundle?.project.updatedAt);
      await refreshProjectsList();
      await syncFirestoreJobState(activeProjectId, {
        stage: 1,
        status: 'draft',
        progressPercent: 100,
        message: 'مرحله ۱ (استخراج فایل‌ها) تکمیل شد. آماده اجرای مرحله ۲.',
        workflowMode,
      });

      const hybridPrunedTotal = queuedFiles.reduce(
        (sum, qf) => sum + (qf.preprocessReport?.prunedOffTopicSegmentsCount || 0),
        0
      );
      const savedTokensTotal = queuedFiles.reduce(
        (sum, qf) => sum + (qf.preprocessReport?.estimatedTokensSaved || 0),
        0
      );

      const detectedProfile = (latestBundle?.project?.settingsJson as Partial<DocxExportConfig> | undefined)
        ?.adaptiveVisualProfile;
      const adaptSuffix = detectedProfile
        ? ` · پروژه به‌طور خودکار با ماهیت «${detectedProfile.dominantLabelFa}» تطبیق داده شد.`
        : '';

      setActiveStage(1);
      setBannerToast(
        hybridPrunedTotal > 0
          ? `مرحله ۱ تکمیل شد: ${toPersianDigits(latestBundle?.sourceFiles.length ?? processedCount)} فایل و ${toPersianDigits(latestBundle?.contentUnits.length ?? 0)} واحد متنی استخراج شد (${toPersianDigits(hybridPrunedTotal)} بخش غیرخودرویی هرس شد · صرفه‌جویی ${toPersianDigits(savedTokensTotal)} توکن)${adaptSuffix}`
          : `مرحله ۱ تکمیل شد: ${toPersianDigits(latestBundle?.sourceFiles.length ?? processedCount)} فایل و ${toPersianDigits(latestBundle?.contentUnits.length ?? 0)} واحد متنی استخراج شد${adaptSuffix}`
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'خطا هنگام اجرای مرحله ۱ (استخراج فایل‌ها).');
      if (activeProjectId) {
        await syncFirestoreJobState(activeProjectId, {
          stage: 1,
          status: 'error',
          progressPercent: 0,
          message: 'خطا در مرحله ۱ (استخراج فایل‌ها)',
          workflowMode,
        });
      }
    } finally {
      setProcessing(false);
    }
  }, [
    activeProjectId,
    api,
    bundle,
    workflowMode,
    config,
    queuedFiles,
    projects,
    syncFirestoreJobState,
    refreshProjectsList,
  ]);

  const handleTranscribeAudioToSourceFile = useCallback(
    async (file: File) => {
      if (file.size > 20 * 1024 * 1024) {
        setBannerError('حجم فایل صوتی باید حداکثر ۲۰ مگابایت باشد.');
        return;
      }
      setTranscribingAudio(true);
      setBannerError(null);
      setBannerToast(null);
      try {
        let targetProjectId = activeProjectId;
        if (!targetProjectId) {
          const created = await api.createProject({
            title: 'پروژه تدوین از فایل صوتی',
            workflowMode,
            settingsJson: config as unknown as Record<string, unknown>,
          });
          targetProjectId = created.project.id;
          setBundle(created);
          setActiveProjectId(created.project.id);
        }

        const audioBase64 = await fileToBase64(file);
        const res = await api.transcribeAudio(targetProjectId, {
          audioBase64,
          mimeType: file.type || 'audio/mpeg',
          fileName: file.name,
          addAsSourceFile: true,
          role: workflowMode === 'master_update' ? 'supplement' : 'standard',
        });

        if (res.bundle) {
          setBundle(res.bundle);
        }
        await refreshProjectsList();
        const words = res.sourceFileAdded?.wordCount ?? 0;
        const units = res.sourceFileAdded?.unitCount ?? 0;
        setBannerToast(
          `فایل صوتی «${file.name}» با موتور ${res.providerLabelFa} به متن تبدیل شد (${toPersianDigits(words)} کلمه · ${toPersianDigits(units)} واحد متنی) و مستقیماً به منابع پروژه اضافه گردید.`
        );
      } catch (err) {
        setBannerError(
          err instanceof Error
            ? err.message
            : 'خطا در تبدیل فایل صوتی به متن. لطفاً تنظیمات اسلات صوتی را بررسی کنید.'
        );
      } finally {
        setTranscribingAudio(false);
      }
    },
    [activeProjectId, api, config, refreshProjectsList, workflowMode]
  );

  const handleTranscribeAudioToText = useCallback(
    async (file: File): Promise<{ transcript: string; providerLabelFa: string }> => {
      if (!activeProjectId) {
        throw new Error('ابتدا یک پروژه فعال انتخاب کنید.');
      }
      if (file.size > 20 * 1024 * 1024) {
        throw new Error('حجم فایل صوتی باید حداکثر ۲۰ مگابایت باشد.');
      }
      const audioBase64 = await fileToBase64(file);
      const res = await api.transcribeAudio(activeProjectId, {
        audioBase64,
        mimeType: file.type || 'audio/mpeg',
        fileName: file.name,
        addAsSourceFile: false,
      });
      return {
        transcript: res.transcript,
        providerLabelFa: res.providerLabelFa,
      };
    },
    [activeProjectId, api]
  );

  // Stage 2 ONLY: Two-Pass Lossless Dedup & Real Conflict Detection -> lands on Stage 2 Audit
  const handleRunStage2Dedup = useCallback(async () => {
    if (!activeProjectId) return;
    setProcessing(true);
    setBannerError(null);
    setBannerToast(null);
    setMobileSidebarOpen(false);

    try {
      await api.updateProject(activeProjectId, {
        workflowMode,
        settingsJson: config as unknown as Record<string, unknown>,
      });

      await syncFirestoreJobState(activeProjectId, {
        stage: 2,
        status: 'deduping',
        progressPercent: 45,
        message: 'مرحله ۲: در حال حذف تکراری‌های بدون افت و کشف تناقض‌های واقعی...',
        workflowMode,
      });

      const afterDedup = await api.runDedupStage(activeProjectId);
      setBundle(afterDedup);
      markAutoSaved('units', afterDedup.project.updatedAt);
      await refreshProjectsList();

      await syncFirestoreJobState(activeProjectId, {
        stage: 2,
        status: 'awaiting_outline',
        progressPercent: 100,
        message: 'مرحله ۲ (ممیزی و ادغام) تکمیل شد. تناقض‌ها را بررسی و سپس به مرحله ۳ بروید.',
        workflowMode,
      });

      setActiveStage(2);
      setBannerToast(
        `مرحله ۲ تکمیل شد: ${toPersianDigits(afterDedup.dedupClusters.length)} خوشه ادغام و ${toPersianDigits(afterDedup.conflicts.length)} تناقض واقعی شناسایی شد. پس از بررسی به مرحله ۳ (فصل‌بندی) بروید.`
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'خطا هنگام اجرای مرحله ۲ (ادغام و ممیزی).');
      if (activeProjectId) {
        await syncFirestoreJobState(activeProjectId, {
          stage: 2,
          status: 'error',
          progressPercent: 0,
          message: 'خطا در مرحله ۲ (ادغام و کشف تناقض)',
          workflowMode,
        });
      }
    } finally {
      setProcessing(false);
    }
  }, [
    activeProjectId,
    api,
    workflowMode,
    config,
    syncFirestoreJobState,
    refreshProjectsList,
  ]);

  const handleIngestWorkspaceQueue = useCallback(async () => {
    setIngestingWorkspaceQueue(true);
    setBannerError(null);
    setBannerToast(null);
    setMobileSidebarOpen(false);

    try {
      let targetProjectId = activeProjectId;
      if (!targetProjectId) {
        const created = await api.createProject({
          title: 'دایرةالمعارف جامع ایسیوها، ریمپ، داینو و تیونینگ خودرو',
          workflowMode: 'master_update',
          settingsJson: config as unknown as Record<string, unknown>,
        });
        targetProjectId = created.project.id;
        setBundle(created);
        setActiveProjectId(created.project.id);
      }

      await syncFirestoreJobState(targetProjectId, {
        stage: 2,
        status: 'deduping',
        progressPercent: 50,
        message: 'در حال استخراج ۷ فایل آپلودشده + ۱۰ تصویر J34، ترمیم جداول و خوشه‌بندی تک‌خطی ایسیوها...',
        workflowMode: 'master_update',
      });

      const res = await api.ingestWorkspaceQueue(targetProjectId);
      setBundle(res.bundle);
      setQueuedFiles([]);
      await refreshProjectsList();

      await syncFirestoreJobState(targetProjectId, {
        stage: 2,
        status: 'awaiting_outline',
        progressPercent: 100,
        message: 'مرحله ۲ (ممیزی و خوشه‌بندی موجودیت‌محور تمامی ایسیوها) تکمیل شد.',
        workflowMode: 'master_update',
      });

      const microReport = (res.bundle.auditReport?.detailsJson as Record<string, unknown> | undefined)
        ?.entityMicroRoutingReport as { inlineSentencesRoutedCount?: number; fullUnitsRelocatedCount?: number } | undefined;
      const inlineCount = microReport?.inlineSentencesRoutedCount ?? 0;
      const unitCount = microReport?.fullUnitsRelocatedCount ?? 0;

      setActiveStage(2);
      setBannerToast(
        `۷ فایل آپلودشده + ۱۰ تصویر Valeo J34 با ۰٪ مصرف سهمیه شخصی واکشی و خوشه‌بندی شدند (${toPersianDigits(res.bundle.contentUnits.length)} واحد متنی · ${toPersianDigits(inlineCount)} گزاره تک‌خطی و ${toPersianDigits(unitCount)} واحد کامل به خوشه‌های مرجع ایسیو منتقل شدند).`
      );
    } catch (err) {
      setBannerError(
        err instanceof Error
          ? err.message
          : 'خطا هنگام واکشی و خوشه‌بندی فایل‌های آپلودشده در فضای کاری.'
      );
    } finally {
      setIngestingWorkspaceQueue(false);
    }
  }, [activeProjectId, api, config, refreshProjectsList, syncFirestoreJobState]);

  const handleSaveOutline = useCallback(
    async (
      nextNodes: OutlineNodeDto[],
      reassignments?: Array<{ fromNodeId: string; toNodeId: string }>,
      options?: { silent?: boolean }
    ): Promise<boolean> => {
      if (!activeProjectId) return false;
      const silent = Boolean(options?.silent);
      if (!silent) {
        setSavingOutline(true);
        setBannerError(null);
      }
      try {
        const updated = await api.saveOutline(activeProjectId, {
          nodes: nextNodes,
          reassignments,
          validationDomain: config.validationDomain || 'ecu_winols',
        });
        setBundle(updated);
        markAutoSaved('units', updated.project.updatedAt);
        if (!silent) {
          setBannerToast('چیدمان جدید فصل‌ها ذخیره شد.');
        }
        return true;
      } catch (err) {
        if (!silent) {
          setBannerError(err instanceof Error ? err.message : 'ذخیره فصل‌بندی ناموفق بود.');
        }
        return false;
      } finally {
        if (!silent) {
          setSavingOutline(false);
        }
      }
    },
    [activeProjectId, api, config.validationDomain, markAutoSaved]
  );

  const handleChangeValidationDomain = useCallback(
    (nextDomain: ValidationDomain) => {
      setConfig((prev) => {
        const updated = { ...prev, validationDomain: nextDomain };
        if (activeProjectId) {
          markAutoSaving();
          void api
            .updateProject(activeProjectId, {
              settingsJson: updated as unknown as Record<string, unknown>,
            })
            .then((b) => {
              markAutoSaved('settings', b?.project?.updatedAt);
            })
            .catch(() => {
              markAutoSaveError();
            });
        }
        return updated;
      });
    },
    [activeProjectId, api, markAutoSaving, markAutoSaved, markAutoSaveError]
  );

  const handleChangeConfig = useCallback(
    (patch: Partial<DocxExportConfig>) => {
      setConfig((prev) => {
        const updated = { ...prev, ...patch };
        if (activeProjectId) {
          markAutoSaving();
          void api
            .updateProject(activeProjectId, {
              settingsJson: updated as unknown as Record<string, unknown>,
            })
            .then((b) => {
              markAutoSaved('settings', b?.project?.updatedAt);
            })
            .catch(() => {
              markAutoSaveError();
            });
        }
        return updated;
      });
    },
    [activeProjectId, api, markAutoSaving, markAutoSaved, markAutoSaveError]
  );

  const handleChangeOptimization = useCallback(
    (patch: Partial<DocxExportConfig['optimization']>) => {
      setConfig((prev) => {
        const updated: DocxExportConfig = {
          ...prev,
          optimization: { ...prev.optimization, ...patch },
        };
        if (activeProjectId) {
          markAutoSaving();
          void api
            .updateProject(activeProjectId, {
              settingsJson: updated as unknown as Record<string, unknown>,
            })
            .then((b) => {
              markAutoSaved('settings', b?.project?.updatedAt);
            })
            .catch(() => {
              markAutoSaveError();
            });
        }
        return updated;
      });
    },
    [activeProjectId, api, markAutoSaving, markAutoSaved, markAutoSaveError]
  );

  const refreshDriveSyncStatus = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride || workspaceAccessToken;
      if (!token) {
        setDriveSyncStatus((prev) => ({
          ...prev,
          state: 'disconnected',
          lastError: null,
        }));
        return;
      }
      setCheckingDriveStatus(true);
      try {
        const summary = await fetchProjectDriveSyncSummary({ accessToken: token });
        setDriveSyncStatus((prev) => {
          const hasExistingFile = Boolean(prev.lastSyncedFileName && prev.lastSyncedAt);
          return {
            ...prev,
            state: hasExistingFile || summary.latestRemoteFile ? 'synced' : 'idle',
            lastCheckedAt: summary.checkedAt,
            accountEmail: summary.email || prev.accountEmail || null,
            accountName: summary.displayName || prev.accountName || null,
            remoteFilesCount: summary.remoteFilesCount,
            lastSyncedAt: prev.lastSyncedAt || summary.latestRemoteFile?.modifiedTime || null,
            lastSyncedFileName:
              prev.lastSyncedFileName || summary.latestRemoteFile?.name || null,
            lastSyncedFileUrl:
              prev.lastSyncedFileUrl || summary.latestRemoteFile?.webViewLink || null,
            lastMessageFa:
              summary.remoteFilesCount > 0
                ? `${toPersianDigits(summary.remoteFilesCount)} فایل خروجی در Google Drive شناسایی شد.`
                : prev.lastMessageFa || 'اتصال برقرار است؛ فایلی هنوز در درایو ثبت نشده است.',
            lastError: null,
          };
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'خطا در بررسی وضعیت همگام‌سازی Google Drive.';
        setDriveSyncStatus((prev) => ({
          ...prev,
          state: isWorkspaceAuthExpiredError(err) ? 'disconnected' : 'error',
          lastCheckedAt: new Date().toISOString(),
          lastError: message,
        }));
      } finally {
        setCheckingDriveStatus(false);
      }
    },
    [workspaceAccessToken]
  );

  useEffect(() => {
    if (!workspaceAccessToken) {
      setDriveSyncStatus((prev) => ({
        ...prev,
        state: 'disconnected',
      }));
      return;
    }
    if (workspaceView === 'personal_studio' && activeProjectId) {
      void refreshDriveSyncStatus(workspaceAccessToken);
    }
  }, [workspaceAccessToken, workspaceView, activeProjectId, refreshDriveSyncStatus]);

  const recordDriveSyncSuccess = useCallback(
    (record: DriveSyncedFileRecord, messageFa?: string) => {
      let nextFilesSnapshot: DriveSyncedFileRecord[] = [];
      setDriveSyncedFiles((prev) => {
        nextFilesSnapshot = mergeDriveSyncedFileRecords(prev, record);
        return nextFilesSnapshot;
      });

      const nextStatus: DriveSyncStatusSnapshot = {
        ...driveSyncStatus,
        state: 'synced',
        lastSyncedAt: record.syncedAt,
        lastCheckedAt: record.syncedAt,
        lastSyncedFileName: record.fileName,
        lastSyncedFileUrl: record.webViewLink,
        lastFolderPath: record.folderPath || driveSyncStatus.lastFolderPath || null,
        lastMessageFa:
          messageFa ||
          (record.updated
            ? `فایل «${record.fileName}» در درایو به‌روزرسانی شد.`
            : `فایل «${record.fileName}» در درایو ذخیره شد.`),
        lastError: null,
      };
      setDriveSyncStatus(nextStatus);

      if (activeProjectId) {
        const mergedCheckpoint = {
          ...(bundle?.project.checkpointJson || {}),
          driveSyncStatus: nextStatus,
          driveSyncedFiles: nextFilesSnapshot,
        };
        setBundle((prev) =>
          prev
            ? {
                ...prev,
                project: {
                  ...prev.project,
                  checkpointJson: mergedCheckpoint,
                },
              }
            : prev
        );
        void api
          .updateProject(activeProjectId, {
            checkpointJson: mergedCheckpoint,
          })
          .catch(() => {
            // Non-blocking persistence of sync history
          });
      }

      handleLogProjectActivity({
        actionType: 'drive_synced',
        title: `ذخیره در Google Drive — ${record.fileName}`,
        summary:
          messageFa ||
          `فایل «${record.fileName}»${record.folderPath ? ` در مسیر «${record.folderPath}»` : ''} ذخیره و لینک دسترسی آن ثبت شد.`,
        extraDetails: {
          fileName: record.fileName,
          exportFormat: record.format,
          driveFileId: record.fileId,
          driveWebViewLink: record.webViewLink,
          driveFolderPath: record.folderPath,
          driveUpdated: record.updated,
          driveSyncTrigger: record.trigger,
          sizeBytes: record.sizeBytes,
        },
      });
    },
    [activeProjectId, api, bundle?.project.checkpointJson, driveSyncStatus, handleLogProjectActivity]
  );

  const syncExportBlobToDriveIfConnected = useCallback(
    async (params: {
      bucket: 'wordDocx' | 'pdfs';
      fileName: string;
      mimeType: string;
      data: Blob | string;
      description: string;
      triggerEvent?: DriveAutoSyncTriggerEvent;
      triggerLabelFa?: string;
      tokenOverride?: string | null;
    }): Promise<string | null> => {
      const token = params.tokenOverride || workspaceAccessToken;
      if (!token) return null;
      if (
        params.triggerEvent &&
        !shouldAutoSyncOnEvent(config.driveAutoSync, params.triggerEvent)
      ) {
        return null;
      }

      const normalizedSettings = normalizeDriveAutoSyncSettings(config.driveAutoSync);
      setDriveSyncStatus((prev) => ({
        ...prev,
        state: 'syncing',
        lastError: null,
      }));

      const performUpload = async (token: string) =>
        autoSyncWorkspaceFileToDrive({
          accessToken: token,
          rootFolderName: normalizedSettings.customRootFolderName || undefined,
          bucket: params.bucket,
          fileName: params.fileName,
          mimeType: params.mimeType,
          data: params.data,
          description: params.description,
        });

      const handleUploadSuccess = (res: Awaited<ReturnType<typeof autoSyncWorkspaceFileToDrive>>) => {
        const inferredFormat: DriveSyncedFileRecord['format'] = params.fileName
          .toLowerCase()
          .endsWith('.md')
          ? 'md'
          : 'docx';
        recordDriveSyncSuccess(
          {
            fileId: res.id,
            fileName: res.name,
            format: inferredFormat,
            mimeType: res.mimeType,
            webViewLink: res.webViewLink,
            folderPath: res.folderPath,
            sizeBytes: res.sizeBytes,
            updated: res.updated,
            trigger: params.triggerLabelFa || params.description,
            syncedAt: new Date().toISOString(),
          },
          `همگام‌سازی موفق در «${res.folderPath}»`
        );
        return res.folderPath;
      };

      try {
        const res = await performUpload(token);
        return handleUploadSuccess(res);
      } catch (err) {
        if (isWorkspaceAuthExpiredError(err)) {
          const refreshed = await connectGoogleWorkspace();
          if (refreshed) {
            try {
              const res = await performUpload(refreshed);
              return handleUploadSuccess(res);
            } catch (retryErr) {
              const msg =
                retryErr instanceof Error
                  ? retryErr.message
                  : 'خطا در همگام‌سازی فایل با Google Drive.';
              setDriveSyncStatus((prev) => ({
                ...prev,
                state: 'error',
                lastError: msg,
              }));
              return null;
            }
          }
        }
        const msg =
          err instanceof Error ? err.message : 'خطا در همگام‌سازی فایل با Google Drive.';
        setDriveSyncStatus((prev) => ({
          ...prev,
          state: 'error',
          lastError: msg,
        }));
        console.warn('[PersonalStudio] Auto-sync export to Drive warning:', err);
        return null;
      }
    },
    [workspaceAccessToken, config.driveAutoSync, connectGoogleWorkspace, recordDriveSyncSuccess]
  );

  const syncUpdatedBookDocxIfConnected = useCallback(
    async (
      book: ParsedBook | null | undefined,
      descriptionPrefix: string,
      triggerEvent?: DriveAutoSyncTriggerEvent,
      triggerLabelFa?: string,
      tokenOverride?: string | null
    ): Promise<string | null> => {
      const token = tokenOverride || workspaceAccessToken;
      if (!token || !book) return null;
      if (triggerEvent && !shouldAutoSyncOnEvent(config.driveAutoSync, triggerEvent)) {
        return null;
      }
      const normalizedSettings = normalizeDriveAutoSyncSettings(config.driveAutoSync);
      let lastPath: string | null = null;
      try {
        if (normalizedSettings.formats.docx) {
          const blob = await generateDocxBlob(book, config);
          const fileName = makeSafeFileName(book.title, 'docx');
          lastPath = await syncExportBlobToDriveIfConnected({
            bucket: 'wordDocx',
            fileName,
            mimeType: DOCX_MIME_TYPE,
            data: blob,
            description: `${descriptionPrefix} — ${book.title}`,
            triggerEvent,
            triggerLabelFa: triggerLabelFa || descriptionPrefix,
            tokenOverride: token,
          });
        }
        if (normalizedSettings.formats.markdown) {
          const md = exportBookToMarkdown(book);
          const mdFileName = makeSafeFileName(book.title, 'md');
          const mdPath = await syncExportBlobToDriveIfConnected({
            bucket: 'pdfs',
            fileName: mdFileName,
            mimeType: MARKDOWN_MIME_TYPE,
            data: md,
            description: `${descriptionPrefix} (Markdown) — ${book.title}`,
            triggerEvent,
            triggerLabelFa: triggerLabelFa || descriptionPrefix,
            tokenOverride: token,
          });
          if (mdPath) lastPath = mdPath;
        }
        return lastPath;
      } catch (err) {
        console.warn('[PersonalStudio] Auto-sync book docx warning:', err);
        return lastPath;
      }
    },
    [workspaceAccessToken, config, syncExportBlobToDriveIfConnected]
  );

  const handleSyncNowToDrive = useCallback(async () => {
    const targetBook = bundle?.project.bookSnapshotJson ?? null;
    if (!targetBook) {
      setBannerError('برای همگام‌سازی با Google Drive ابتدا باید سند نهایی در مرحله ۴ ساخته شود.');
      return;
    }
    let token = workspaceAccessToken;
    if (!token) {
      token = await connectGoogleWorkspace();
    }
    if (!token) return;
    setSyncingNowToDrive(true);
    try {
      const path = await syncUpdatedBookDocxIfConnected(
        targetBook,
        'همگام‌سازی فوری از پنل پروژه',
        undefined,
        'همگام‌سازی دستی فوری از پنل پروژه',
        token
      );
      if (path) {
        setBannerToast(`فایل نهایی پروژه با موفقیت در Google Drive (${path}) همگام‌سازی شد.`);
      }
    } finally {
      setSyncingNowToDrive(false);
    }
  }, [bundle?.project.bookSnapshotJson, workspaceAccessToken, connectGoogleWorkspace, syncUpdatedBookDocxIfConnected]);

  const handleSaveDriveAutoSyncSettings = useCallback(
    async (nextSettings: DriveAutoSyncSettings) => {
      const normalized = normalizeDriveAutoSyncSettings(nextSettings);
      handleChangeConfig({ driveAutoSync: normalized });
      handleLogProjectActivity({
        actionType: 'settings_updated',
        title: 'به‌روزرسانی تنظیمات همگام‌سازی Google Drive',
        summary: normalized.enabled
          ? `آپلود خودکار فعال (${normalized.scheduleMode === 'interval' ? `زمان‌بندی هر ${normalized.scheduleIntervalMinutes} دقیقه` : 'مبتنی بر رویداد'})`
          : 'آپلود خودکار در Google Drive غیرفعال شد.',
        extraDetails: {
          note: `Drive auto-sync: ${normalized.enabled ? 'enabled' : 'disabled'}, mode=${normalized.scheduleMode}`,
        },
      });
    },
    [handleChangeConfig, handleLogProjectActivity]
  );

  // Periodic scheduled auto-sync when user configured interval mode
  useEffect(() => {
    const syncSettings = normalizeDriveAutoSyncSettings(config.driveAutoSync);
    const currentBook = bundle?.project.bookSnapshotJson ?? null;
    if (
      !workspaceAccessToken ||
      !currentBook ||
      !syncSettings.enabled ||
      syncSettings.scheduleMode !== 'interval'
    ) {
      return;
    }
    const intervalMs = syncSettings.scheduleIntervalMinutes * 60 * 1000;
    const timer = window.setInterval(() => {
      void syncUpdatedBookDocxIfConnected(
        currentBook,
        `همگام‌سازی زمان‌بندی‌شده (هر ${syncSettings.scheduleIntervalMinutes} دقیقه)`,
        undefined,
        `زمان‌بندی خودکار هر ${toPersianDigits(syncSettings.scheduleIntervalMinutes)} دقیقه`
      );
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    workspaceAccessToken,
    bundle?.project.bookSnapshotJson,
    config.driveAutoSync,
    syncUpdatedBookDocxIfConnected,
  ]);

  const handleApproveAndFinalize = useCallback(
    async (
      approvedNodes: OutlineNodeDto[],
      reassignments?: Array<{ fromNodeId: string; toNodeId: string }>
    ) => {
      if (!activeProjectId) return;
      setFinalizing(true);
      setBannerError(null);
      markAutoSaving();
      try {
        await syncFirestoreJobState(activeProjectId, {
          stage: 4,
          status: 'structuring',
          progressPercent: 85,
          message: 'در حال صفحه‌آرایی، تولید نمودارها و ممیزی ۱۰۰٪ پوشش...',
          workflowMode,
        });
        await api.saveOutline(activeProjectId, {
          nodes: approvedNodes,
          reassignments,
          validationDomain: config.validationDomain || 'ecu_winols',
        });
        const finished = await api.finalizeProject(activeProjectId);
        setBundle(finished);
        markAutoSaved('units', finished.project.updatedAt);
        setSelectedView({ kind: 'cover' });
        setActiveStage(4);
        await refreshProjectsList();
        await syncFirestoreJobState(activeProjectId, {
          stage: 4,
          status: 'completed',
          progressPercent: 100,
          message: 'مرحله ۴ (صفحه‌آرایی و کادربندی) آماده بازبینی و غنی‌سازی اختیاری است.',
          workflowMode,
        });

        const drivePath = await syncUpdatedBookDocxIfConnected(
          finished.project.bookSnapshotJson,
          'خروجی نهایی خودکار استودیو',
          'stage4_finalize',
          'اتمام مرحله ۴ (نسخه نهایی)'
        );
        const driveSyncNotice = drivePath
          ? ` و نسخه نهایی در Google Drive (${drivePath}) ذخیره شد`
          : '';

        setBannerToast(
          `مرحله ۴ انجام شد: پیش‌نمایش کادربندی‌شده آماده بازبینی، غنی‌سازی اختیاری و انتقال به مرحله ۵ (خروجی) است${driveSyncNotice}.`
        );
      } catch (err) {
        markAutoSaveError();
        setBannerError(err instanceof Error ? err.message : 'خطا در تدوین نهایی سند.');
      } finally {
        setFinalizing(false);
      }
    },
    [
      activeProjectId,
      api,
      workflowMode,
      config.validationDomain,
      syncUpdatedBookDocxIfConnected,
      refreshProjectsList,
      syncFirestoreJobState,
      markAutoSaving,
      markAutoSaved,
      markAutoSaveError,
    ]
  );

  const handleGenerateQuickDraft = useCallback(
    async (options: { strategy: QuickDraftStrategy; openStage4Preview: boolean }) => {
      if (!activeProjectId) return;
      setApplyingQuickDraft(true);
      setBannerError(null);
      markAutoSaving();
      try {
        const updated = await api.generateQuickDraft(activeProjectId, options);
        setBundle(updated);
        markAutoSaved('units', updated.project.updatedAt);
        if (options.openStage4Preview) {
          setSelectedView({ kind: 'cover' });
          setActiveStage(4);
          await refreshProjectsList();
          setBannerToast(
            'پیش‌نویس سریع بدون غنی‌سازی ساخته شد و در مرحله ۴ آماده بررسی ساختار است. هر زمان خواستید می‌توانید غنی‌سازی یا بازبینی کامل را اجرا کنید.'
          );
        } else {
          setBannerToast(
            `ساختار اولیه با ${toPersianDigits(updated.outlineNodes.length)} فصل از روی فایل‌های استخراج‌شده و عناوین درختی در مرحله ۳ اعمال شد.`
          );
        }
      } catch (err) {
        markAutoSaveError();
        setBannerError(
          err instanceof Error ? err.message : 'خطا در ایجاد پیش‌نویس سریع ساختار فصل‌ها.'
        );
      } finally {
        setApplyingQuickDraft(false);
      }
    },
    [activeProjectId, api, refreshProjectsList, markAutoSaving, markAutoSaved, markAutoSaveError]
  );

  const handleEnrichNodeWithGoogle = useCallback(
    async (nodeId: string) => {
      if (!activeProjectId) return;
      setGroundingNodeId(nodeId);
      setBannerError(null);
      markAutoSaving();
      try {
        const res = await api.runGrounding(activeProjectId, {
          targetType: 'outline_node',
          targetId: nodeId,
        });
        if (res.bundle) {
          setBundle(res.bundle);
          markAutoSaved('units', res.bundle.project.updatedAt);
        }
        setBannerToast('باکس اطلاعات تکمیلی از جستجوی گوگل (همراه با لینک منابع) به فصل اضافه شد.');
      } catch (err) {
        markAutoSaveError();
        setBannerError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات از جستجوی گوگل.');
      } finally {
        setGroundingNodeId(null);
      }
    },
    [activeProjectId, api, markAutoSaving, markAutoSaved, markAutoSaveError]
  );

  const handleEnrichFullDocumentWithGoogle = useCallback(async () => {
    if (!activeProjectId) return;
    setEnrichingFullGoogle(true);
    setBannerError(null);
    setBannerToast(null);
    markAutoSaving();
    try {
      const res = await api.runGrounding(activeProjectId, {
        targetType: 'full_document',
      });
      if (res.bundle) {
        setBundle(res.bundle);
        markAutoSaved('units', res.bundle.project.updatedAt);
      }
      const drivePath = await syncUpdatedBookDocxIfConnected(
        res.bundle?.project.bookSnapshotJson,
        'به‌روزرسانی خودکار پس از تکمیل با جستجوی گوگل',
        'web_grounding',
        'تکمیل کل سند با جستجوی گوگل'
      );
      const driveNotice = drivePath ? ` + ذخیره در Google Drive (${drivePath})` : '';
      const done = res.enrichedChaptersCount ?? 0;
      const total = res.totalChapters ?? done;
      if (res.failedChaptersCount && res.failedChaptersCount > 0) {
        setBannerToast(
          `تکمیل با جستجوی گوگل برای ${toPersianDigits(done)} از ${toPersianDigits(total)} فصل انجام شد (بخشی از فصل‌ها به دلیل محدودیت سهمیه متوقف شد)${driveNotice}.`
        );
      } else {
        setBannerToast(
          `کل متن خروجی (${toPersianDigits(done)} فصل) با جستجوی گوگل و لینک منابع معتبر در باکس‌های مجزا تکمیل شد${driveNotice}.`
        );
      }
    } catch (err) {
      markAutoSaveError();
      setBannerError(
        err instanceof Error ? err.message : 'خطا در تکمیل کل متن خروجی با جستجوی گوگل.'
      );
    } finally {
      setEnrichingFullGoogle(false);
    }
  }, [activeProjectId, api, syncUpdatedBookDocxIfConnected, markAutoSaving, markAutoSaved, markAutoSaveError]);

  const handleResolveBookImagesParallel = useCallback(async () => {
    if (!activeProjectId) return;
    setResolvingImagesParallel(true);
    setBannerError(null);
    setBannerToast(null);
    markAutoSaving();
    try {
      const res = await api.resolveProjectImagesParallel(activeProjectId, {
        forceRequery: true,
      });
      if (res.bundle) {
        setBundle(res.bundle);
        markAutoSaved('units', res.bundle.project.updatedAt);
      }
      const r = res.resolution;
      setBannerToast(
        `جستجو و درج موازی تصاویر وب تکمیل شد — ${toPersianDigits(r.resolvedFromWebCount)} تصویر معتبر وب، ${toPersianDigits(r.fallbackToAiPlaceholderCount)} تبدیل خودکار به قالب ۳خطی AI و ${toPersianDigits(r.cacheHitsCount)} پاسخ از کش (در ${toPersianDigits(r.durationMs)} میلی‌ثانیه).`
      );
    } catch (err) {
      markAutoSaveError();
      setBannerError(
        err instanceof Error ? err.message : 'خطا در جستجو و درج موازی تصاویر وب.'
      );
    } finally {
      setResolvingImagesParallel(false);
    }
  }, [activeProjectId, api, markAutoSaving, markAutoSaved, markAutoSaveError]);

  const handleGenerateAdaptiveVisuals = useCallback(async () => {
    if (!activeProjectId) return;
    setGeneratingAdaptiveVisuals(true);
    setBannerError(null);
    setBannerToast(null);
    markAutoSaving();
    try {
      const res = await api.generateAdaptiveVisuals(activeProjectId);
      if (res.bundle) {
        setBundle(res.bundle);
        const syncedSettings = (res.bundle.project.settingsJson || {}) as Partial<DocxExportConfig>;
        setConfig((prev) => ({
          ...prev,
          ...syncedSettings,
          optimization: {
            ...prev.optimization,
            ...(syncedSettings.optimization || {}),
          },
        }));
        markAutoSaved('units', res.bundle.project.updatedAt);
      }
      setBannerToast(
        `تطبیق بصری پروژه (${res.profile.dominantLabelFa}) انجام شد — ${toPersianDigits(res.injectedCount)} نمایشگر خلاقانه (${toPersianDigits(res.pythonRenderedCount)} نمودار رسم‌شده با پایتون) ساخته و در فصل‌ها درج گردید.`
      );
    } catch (err) {
      markAutoSaveError();
      setBannerError(
        err instanceof Error
          ? err.message
          : 'خطا در تحلیل ماهیت فایل‌ها و تولید نمودارهای پایتون و خلاقیت بصری.'
      );
    } finally {
      setGeneratingAdaptiveVisuals(false);
    }
  }, [activeProjectId, api, markAutoSaving, markAutoSaved, markAutoSaveError]);

  const handleRunDeepAiReview = useCallback(async () => {
    if (!activeProjectId) return;
    const startedAt = Date.now();
    setRunningDeepReview(true);
    setDeepReviewProgress({
      percent: 4,
      stage: 'شروع بازبینی عمیق و ارسال درخواست به سرور...',
      startedAt,
    });
    setBannerError(null);
    setBannerToast(null);
    markAutoSaving();
    try {
      const res = await api.runDeepAiReview(activeProjectId, {}, (ev) => {
        setDeepReviewProgress((prev) => ({
          percent: ev.percent,
          stage: ev.stage,
          model: ev.model ?? prev?.model,
          thinkingLevel: ev.thinkingLevel ?? prev?.thinkingLevel,
          attempt: ev.attempt ?? prev?.attempt,
          totalAttempts: ev.totalAttempts ?? prev?.totalAttempts,
          startedAt: prev?.startedAt ?? startedAt,
        }));
      });

      if (res.bundle) {
        setBundle(res.bundle);
        markAutoSaved('units', res.bundle.project.updatedAt);
      }
      const normalizedReview = normalizeDeepReviewReport(res.review);
      if (!normalizedReview) {
        throw new Error('گزارش بازبینی عمیق به‌صورت کامل از سرور دریافت نشد. لطفاً مجدداً تلاش کنید.');
      }

      setDeepReviewReport(normalizedReview);
      if (res.bundle?.project.bookSnapshotJson) {
        setActiveStage(4);
      }
      const counts = normalizedReview.appliedCounts || {
        titlesRefined: 0,
        calloutsAdded: 0,
        tablesAdded: 0,
        paragraphsAdded: 0,
      };
      const totalFixes =
        (counts.titlesRefined || 0) +
        (counts.calloutsAdded || 0) +
        (counts.tablesAdded || 0) +
        (counts.paragraphsAdded || 0);
      const drivePath = await syncUpdatedBookDocxIfConnected(
        res.bundle?.project.bookSnapshotJson,
        'به‌روزرسانی خودکار پس از بازبینی عمیق هوش مصنوعی',
        'deep_ai_review',
        'بازبینی عمیق هوش مصنوعی'
      );
      const driveNotice = drivePath ? ` + ذخیره در Google Drive (${drivePath})` : '';
      setBannerToast(
        `بازبینی عمیق هوش مصنوعی (${normalizedReview.thinkingLevel}) انجام شد — امتیاز کیفیت ${toPersianDigits(normalizedReview.overallScore)} از ۱۰۰ و ${toPersianDigits(totalFixes)} بهبود بدون افت روی سند اعمال گردید${driveNotice}.`
      );
    } catch (err) {
      markAutoSaveError();
      setBannerError(
        err instanceof Error ? err.message : 'خطا در اجرای بازبینی با قدرت بیشتر هوش مصنوعی.'
      );
    } finally {
      setRunningDeepReview(false);
      setDeepReviewProgress(null);
    }
  }, [activeProjectId, api, syncUpdatedBookDocxIfConnected, markAutoSaving, markAutoSaved, markAutoSaveError]);

  const handleRescanConflicts = useCallback(async () => {
    if (!activeProjectId) return;
    setRescanningConflicts(true);
    setBannerError(null);
    setBannerToast(null);
    markAutoSaving();
    try {
      const res = await api.rescanConflicts(activeProjectId);
      if (res.bundle) {
        setBundle(res.bundle);
        markAutoSaved('units', res.bundle.project.updatedAt);
      }
      if (res.removedCount > 0) {
        setBannerToast(
          `پالایش دقیق انجام شد: ${toPersianDigits(res.removedCount)} مورد مکمل/غیرمتناقض حذف شد و ${toPersianDigits(res.currentCount)} تناقض واقعی باقی ماند (تمام متون مکمل بدون افت در سند حفظ شده‌اند).`
        );
      } else {
        setBannerToast(
          `پالایش دقیق انجام شد: ${toPersianDigits(res.currentCount)} تناقض واقعی در سند ثبت شده است.`
        );
      }
    } catch (err) {
      markAutoSaveError();
      setBannerError(err instanceof Error ? err.message : 'خطا در پالایش مجدد تناقض‌ها.');
    } finally {
      setRescanningConflicts(false);
    }
  }, [activeProjectId, api, markAutoSaving, markAutoSaved, markAutoSaveError]);

  const handleCheckConflictWithGoogle = useCallback(
    async (conflictId: string) => {
      if (!activeProjectId) return;
      setGroundingConflictId(conflictId);
      setBannerError(null);
      markAutoSaving();
      try {
        const res = await api.runGrounding(activeProjectId, {
          targetType: 'conflict',
          targetId: conflictId,
        });
        if (res.bundle) {
          setBundle(res.bundle);
          markAutoSaved('units', res.bundle.project.updatedAt);
        }
        setBannerToast('راستی‌آزمایی تناقض با جستجوی گوگل انجام و لینک منابع ثبت شد.');
      } catch (err) {
        markAutoSaveError();
        setBannerError(err instanceof Error ? err.message : 'خطا در بررسی تناقض با جستجوی گوگل.');
      } finally {
        setGroundingConflictId(null);
      }
    },
    [activeProjectId, api, markAutoSaving, markAutoSaved, markAutoSaveError]
  );

  const handleResolveConflict = useCallback(
    async (
      conflictId: string,
      status: 'keep_both' | 'choose_a' | 'choose_b' | 'resolved_web',
      resolutionNote: string
    ) => {
      if (!activeProjectId) return;
      setResolvingConflictId(conflictId);
      setBannerError(null);
      try {
        const res = await api.resolveConflict(activeProjectId, conflictId, {
          status,
          resolutionNote,
        });
        if (res.bundle) {
          setBundle(res.bundle);
          markAutoSaved('units', res.bundle.project.updatedAt);
        }
        setBannerToast('تصمیم شما درباره تناقض در پایگاه داده و سند ثبت شد.');
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : 'خطا در ثبت تصمیم تناقض.');
      } finally {
        setResolvingConflictId(null);
      }
    },
    [activeProjectId, api, markAutoSaved]
  );

  const handleApplyProposal = useCallback(
    async (proposal: ChatProposal) => {
      if (!activeProjectId) return;
      const res = await api.applyProposal(activeProjectId, proposal);
      if (res.bundle) {
        setBundle(res.bundle);
        markAutoSaved('units', res.bundle.project.updatedAt);
        const drivePath = await syncUpdatedBookDocxIfConnected(
          res.bundle.project.bookSnapshotJson,
          `به‌روزرسانی خودکار پس از اعمال پیشنهاد «${proposal.title}»`,
          'ai_proposal',
          `اعمال پیشنهاد «${proposal.title}»`
        );
        setBannerToast(
          drivePath
            ? `تغییر «${proposal.title}» روی سند اعمال و نسخه نهایی در Google Drive (${drivePath}) ذخیره شد.`
            : `تغییر «${proposal.title}» با موفقیت روی سند و پایگاه داده اعمال شد.`
        );
      }
    },
    [activeProjectId, api, syncUpdatedBookDocxIfConnected, markAutoSaved]
  );

  const handleDownloadDocx = useCallback(async () => {
    const book = bundle?.project.bookSnapshotJson;
    if (!book) return;
    setExportingDocx(true);
    setBannerError(null);
    try {
      const blob = await generateDocxBlob(book, config);
      const fileName = makeSafeFileName(book.title, 'docx');
      triggerBlobDownload(blob, fileName);

      const drivePath = await syncExportBlobToDriveIfConnected({
        bucket: 'wordDocx',
        fileName,
        mimeType: DOCX_MIME_TYPE,
        data: blob,
        description: `فایل ورد راست‌چین با فونت ${config.fontFamily} (${book.chapters.length} فصل)`,
        triggerEvent: 'manual_export',
        triggerLabelFa: 'خروجی دستی Word (.docx)',
      });

      setBannerToast(
        drivePath
          ? `فایل ورد با فونت ${config.fontFamily} دانلود و در Google Drive (${drivePath}) ذخیره شد.`
          : `فایل ورد با فونت ${config.fontFamily} و راست‌چین کامل دانلود شد.`
      );
      handleLogProjectActivity({
        actionType: 'docx_exported',
        title: `خروجی فایل ورد (.docx) — ${fileName}`,
        summary: `فایل ورد راست‌چین با فونت ${config.fontFamily} (${book.chapters.length} فصل) ساخته، دانلود${drivePath ? ' و در درایو ذخیره' : ''} شد.`,
        extraDetails: {
          format: 'docx',
          fileName,
          fontFamily: config.fontFamily,
          chaptersCount: book.chapters.length,
        },
      });
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'خطا در ساخت فایل ورد (.docx).');
    } finally {
      setExportingDocx(false);
    }
  }, [bundle?.project.bookSnapshotJson, config, handleLogProjectActivity, syncExportBlobToDriveIfConnected]);

  const handleDownloadMarkdown = useCallback(async () => {
    const book = bundle?.project.bookSnapshotJson;
    if (!book) return;
    const md = exportBookToMarkdown(book);
    const fileName = makeSafeFileName(book.title, 'md');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    triggerBlobDownload(blob, fileName);

    const drivePath = await syncExportBlobToDriveIfConnected({
      bucket: 'pdfs',
      fileName,
      mimeType: MARKDOWN_MIME_TYPE,
      data: md,
      description: `خروجی Markdown کامل (${book.chapters.length} فصل)`,
      triggerEvent: 'manual_export',
      triggerLabelFa: 'خروجی دستی Markdown (.md)',
    });

    setBannerToast(
      drivePath
        ? `نسخه Markdown تمیز سند دانلود و در Google Drive (${drivePath}) ذخیره شد.`
        : 'نسخه Markdown تمیز سند دانلود شد.'
    );
    handleLogProjectActivity({
      actionType: 'markdown_exported',
      title: `خروجی Markdown تمیز — ${fileName}`,
      summary: `نسخه Markdown کامل شامل ${book.chapters.length} فصل ذخیره شد.`,
      extraDetails: {
        format: 'markdown',
        fileName,
        chaptersCount: book.chapters.length,
      },
    });
  }, [bundle?.project.bookSnapshotJson, handleLogProjectActivity, syncExportBlobToDriveIfConnected]);

  const handleOpenPrintPreview = useCallback(() => {
    setPrintPreviewOpen(true);
    handleLogProjectActivity({
      actionType: 'print_preview_opened',
      title: 'باز کردن پیش‌نمایش چاپ A4 / خروجی PDF',
      summary: 'کاربر پیش‌نمایش صفحه‌بندی استاندارد A4 برای چاپ یا ذخیره PDF را باز کرد.',
      extraDetails: {
        format: 'pdf_print_preview',
      },
    });
  }, [handleLogProjectActivity]);

  const unitCountsByNode = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!bundle) return counts;
    for (const u of bundle.contentUnits) {
      if (u.status === 'merged' || !u.outlineNodeId) continue;
      counts[u.outlineNodeId] = (counts[u.outlineNodeId] || 0) + 1;
    }
    return counts;
  }, [bundle]);

  const winolsGuideReport: WinolsExtractionReport = useMemo(() => {
    const saved = (
      bundle?.auditReport?.detailsJson as Record<string, unknown> | undefined
    )?.winolsGuideReport as WinolsExtractionReport | undefined;
    if (saved && Array.isArray(saved.entries)) {
      return saved;
    }
    if (!bundle) {
      return {
        mapsDetected: 0,
        entries: [],
        summaryTable: null,
        generatedAt: '',
      };
    }
    return extractWinolsMapGuides({
      sourceFiles: bundle.sourceFiles,
      units: bundle.contentUnits,
    });
  }, [bundle]);

  const projectAiUsage = useMemo(
    () => extractAiUsageFromCheckpoint(bundle?.project.checkpointJson),
    [bundle?.project.checkpointJson]
  );

  const ingestedWordCount = useMemo(
    () =>
      (bundle?.sourceFiles || []).reduce((sum, f) => sum + (f.wordCount || 0), 0),
    [bundle?.sourceFiles]
  );

  const workflowProgress = useMemo(
    () =>
      computeWorkflowProgress({
        bundle,
        queuedFilesCount: queuedFiles.length,
      }),
    [bundle, queuedFiles.length]
  );

  const capabilityPlan = useMemo(
    () => resolveCapabilityRoutingPlan(providerConfig, config.aiModel),
    [providerConfig, config.aiModel]
  );

  const handleJumpToSearchResult = useCallback(
    (params: { unitId: string; outlineNodeId: string | null; sourceFileId: string }) => {
      setMobileSidebarOpen(false);
      if (params.outlineNodeId && workflowProgress.unlockedStages[3]) {
        setHighlightedOutlineNodeId(params.outlineNodeId);
        setActiveStage(3);
        setShowDashboardOverview(false);
      } else {
        setActiveStage(1);
        setShowDashboardOverview(false);
      }
    },
    [workflowProgress.unlockedStages]
  );

  if (authLoading) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#FAF9F6] dark:bg-[#0D1117] flex flex-col items-center justify-center gap-3 text-[#1E3A5F]"
      >
        <Loader2 className="h-7 w-7 animate-spin" />
        <span className="text-sm font-semibold">در حال بررسی حساب کاربری...</span>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  if (workspaceView === 'collaborative_hub' || !enableUserPersonalOutput) {
    return (
      <>
        <CollaborativeHubShell
          apiClient={api}
          userDisplayName={user.displayName || ''}
          userEmail={user.email || null}
          userPhotoUrl={user.photoURL || null}
          isGuest={isGuest}
          workspaceAccessToken={workspaceAccessToken}
          workspaceError={workspaceError}
          workspaceAccountEmail={workspaceAccountEmail}
          canManageEncyclopedia={canManageEncyclopedia}
          onConnectWorkspace={connectGoogleWorkspace}
          onSignOut={() => void signOut()}
          onSwitchToPersonalStudio={() => {
            if (enableUserPersonalOutput) {
              setWorkspaceView('personal_studio');
            }
          }}
          onOpenAdvancedAdminModal={() => setEncyclopediaAdminOpen(true)}
          onPersonalOutputFlagChange={(enabled) => {
            setEnableUserPersonalOutput(enabled);
            if (!enabled) setWorkspaceView('collaborative_hub');
          }}
          onOpenSkillStudioModal={() => setSkillStudioOpen(true)}
        />
        {canManageEncyclopedia && encyclopediaAdminOpen && (
          <Suspense fallback={null}>
            <MasterEncyclopediaAdminModal
              open={encyclopediaAdminOpen}
              onClose={() => setEncyclopediaAdminOpen(false)}
              api={api}
              workspaceAccessToken={workspaceAccessToken}
              onConnectWorkspace={connectGoogleWorkspace}
            />
          </Suspense>
        )}
        {skillStudioOpen && (
          <Suspense fallback={null}>
            <SkillStudioModal
              isOpen={skillStudioOpen}
              onClose={() => setSkillStudioOpen(false)}
            />
          </Suspense>
        )}
      </>
    );
  }

  const activeBook = bundle?.project.bookSnapshotJson ?? null;
  const smartImageCounts = (() => {
    let resolvedWeb = 0;
    let pendingWeb = 0;
    let aiPlaceholders = 0;
    if (activeBook) {
      for (const ch of activeBook.chapters) {
        for (const sec of ch.sections) {
          for (const blk of sec.blocks) {
            if (blk.type !== 'figure') continue;
            if (blk.resolutionStatus === 'resolved_web' || (blk.imageStrategy === 'WEB_SEARCH' && blk.imageUrl)) {
              resolvedWeb += 1;
            } else if (blk.resolutionStatus === 'pending') {
              pendingWeb += 1;
            } else {
              aiPlaceholders += 1;
            }
          }
        }
      }
    }
    return { resolvedWeb, pendingWeb, aiPlaceholders, total: resolvedWeb + pendingWeb + aiPlaceholders };
  })();

  const activeAdaptiveProfile: AdaptiveProjectProfile | null =
    activeBook?.adaptiveVisualProfile ??
    ((bundle?.project.settingsJson as Partial<DocxExportConfig> | undefined)
      ?.adaptiveVisualProfile ??
      ((bundle?.project.checkpointJson as Record<string, unknown> | undefined)
        ?.adaptiveVisualProfile as AdaptiveProjectProfile | undefined) ??
      null);

  const adaptiveVisualCounts = (() => {
    let total = 0;
    let pythonRendered = 0;
    if (activeBook) {
      for (const ch of activeBook.chapters) {
        for (const blk of ch.introBlocks) {
          if (blk.type === 'adaptive_visual') {
            total += 1;
            if (blk.renderedByPython) pythonRendered += 1;
          }
        }
        for (const sec of ch.sections) {
          for (const blk of sec.blocks) {
            if (blk.type === 'adaptive_visual') {
              total += 1;
              if (blk.renderedByPython) pythonRendered += 1;
            }
          }
        }
      }
    }
    return { total, pythonRendered };
  })();
  const openConflictsCount =
    bundle?.conflicts.filter((c) => c.status === 'open').length ?? 0;
  const completedStagesCount = BOOK_WORKFLOW_STAGES.filter(
    (st) => workflowProgress.completedStages[st.stage]
  ).length;
  const completedStagesPercent = Math.round(
    (completedStagesCount / BOOK_WORKFLOW_STAGES.length) * 100
  );

  const handleNavigateStage = (stage: BookWorkflowStageId) => {
    if (!workflowProgress.unlockedStages[stage]) return;
    setActiveStage(stage);
    setShowDashboardOverview(false);
  };

  const activeChapterNumber =
    selectedView.kind === 'chapter' ? selectedView.chapterNumber : null;

  return (
    <>
      <div
        dir="rtl"
        className="studio-app-shell min-h-screen bg-[#F8F6F1] dark:bg-[#0D1117] text-[#1A1816] dark:text-[#E8ECF2] flex flex-col overflow-x-hidden"
      >
        {/* Top Studio Header with Interactive Workflow Status Bar */}
        <header className="no-print sticky top-0 z-30 min-h-[58px] border-b border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-3 sm:px-5 py-1.5 flex flex-wrap items-center justify-between gap-2 relative">
        <div
          className="absolute bottom-0 right-0 h-[2px] bg-[#14532D] transition-all duration-300"
          style={{ width: `${completedStagesPercent}%` }}
          aria-hidden="true"
        />
        <div className="flex items-center gap-2.5 min-w-0 max-w-full">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="باز کردن منوی پروژه‌ها و فایل‌ها"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2DDD3] dark:border-[#334155] text-[#1E3A5F] dark:text-[#7EB3F5] lg:hidden shrink-0 cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] text-white">
            <BookOpen className="h-4 w-4" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="truncate text-xs sm:text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                {bundle?.project.title || 'استودیو صفحه‌آرایی و ادغام بدون افت'}
              </div>
              {activeProjectId && autoSaveState.status !== 'idle' && (
                <span
                  data-testid="header-autosave-indicator"
                  data-autosave-status={autoSaveState.status}
                  data-autosave-target={autoSaveState.lastSyncTarget || ''}
                  role="status"
                  aria-live="polite"
                  title={
                    autoSaveState.status === 'saving'
                      ? 'در حال همگام‌سازی تنظیمات پروژه یا واحدهای محتوا با سرور...'
                      : autoSaveState.status === 'error'
                        ? 'خطا در همگام‌سازی خودکار با سرور'
                        : `ذخیره خودکار انجام شد (${
                            autoSaveState.lastSyncTarget === 'settings'
                              ? 'تنظیمات پروژه'
                              : autoSaveState.lastSyncTarget === 'units'
                                ? 'واحدهای محتوا'
                                : 'اطلاعات پروژه'
                          })${
                            autoSaveState.lastSavedAt
                              ? ` · ${new Date(autoSaveState.lastSavedAt).toLocaleTimeString('fa-IR', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit',
                                })}`
                              : ''
                          }`
                  }
                  className={`hidden sm:inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    autoSaveState.status === 'saving'
                      ? 'border-[#C6D5E6] dark:border-[#2E486B] bg-[#EEF3F8] dark:bg-[#1C2532] text-[#1E3A5F] dark:text-[#7EB3F5]'
                      : autoSaveState.status === 'error'
                        ? 'border-[#FCD34D] dark:border-[#6B4F1A] bg-[#FFFBEB] dark:bg-[#2A2010] text-[#92400E] dark:text-[#FCD34D]'
                        : 'border-[#BBF7D0] dark:border-[#1E4D36] bg-[#F0FDF4] dark:bg-[#112A1E] text-[#15803D] dark:text-[#6EE7B7]'
                  }`}
                >
                  {autoSaveState.status === 'saving' ? (
                    <>
                      <Loader2 className="h-2.5 w-2.5 animate-spin shrink-0" />
                      <span>در حال ذخیره...</span>
                    </>
                  ) : autoSaveState.status === 'error' ? (
                    <>
                      <AlertCircle className="h-2.5 w-2.5 shrink-0" />
                      <span>خطای ذخیره</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-2.5 w-2.5 shrink-0" />
                      <span>ذخیره خودکار</span>
                      {autoSaveState.lastSavedAt && (
                        <span className="opacity-75">
                          {new Date(autoSaveState.lastSavedAt).toLocaleTimeString('fa-IR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </>
                  )}
                </span>
              )}
            </div>
            <div className="hidden sm:block text-[10.5px] text-[#78716C] dark:text-[#8E9BB0] tabular-nums">
              پیشرفت مراحل: {toPersianDigits(completedStagesCount)} از ۵ تکمیل‌شده ({toPersianDigits(completedStagesPercent)}٪)
            </div>
          </div>
        </div>

        {/* Center Interactive 5-Stage Status & Navigation Bar (2xl+ only; PipelineStepper renders below for <=xl) */}
        <nav
          className="hidden 2xl:flex items-center gap-1 rounded-lg border border-[#E6E1D6] dark:border-[#263142] bg-[#F7F5EF] dark:bg-[#161D27] p-1"
          aria-label="نوار وضعیت تعاملی مراحل"
        >
          {BOOK_WORKFLOW_STAGES.map((st) => {
            const done = workflowProgress.completedStages[st.stage];
            const unlocked = workflowProgress.unlockedStages[st.stage];
            const isActive = activeStage === st.stage;
            return (
              <button
                key={st.stage}
                type="button"
                disabled={!unlocked}
                aria-current={isActive ? 'step' : undefined}
                title={
                  unlocked
                    ? `${st.titleFa}${done ? ' (تکمیل‌شده — کلیک برای هدایت)' : ' — کلیک برای مشاهده'}`
                    : `ابتدا پیش‌نیاز مرحله قبل را تکمیل کنید`
                }
                onClick={() => handleNavigateStage(st.stage)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isActive
                    ? 'bg-[#1E3A5F] text-white shadow-xs'
                    : done
                      ? 'bg-[#EEF6F0] dark:bg-[#13291D] text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#E1F0E5] dark:hover:bg-[#173A29]'
                      : unlocked
                        ? 'text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-white dark:hover:bg-[#232E3E]'
                        : 'text-[#A8A29E] dark:text-[#64748B]'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : !unlocked ? (
                  <Lock className="h-3 w-3 shrink-0 opacity-70" />
                ) : null}
                <span>{st.shortTitleFa}</span>
                {st.stage === 2 && openConflictsCount > 0 && (
                  <span
                    className={`rounded-sm px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      isActive ? 'bg-white dark:bg-[#161D27] text-[#9A3412]' : 'bg-[#9A3412] text-white'
                    }`}
                  >
                    {toPersianDigits(openConflictsCount)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Trailing Controls: Theme Toggle + Return to Collaborative Hub + Owner Encyclopedia Panel + Drive/Sheets + Change Log + Assistant + User */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
          <ThemeToggleButton variant="compact" />
          <button
            type="button"
            onClick={() => setWorkspaceView('collaborative_hub')}
            title="بازگشت به پلتفرم مشارکتی دیتابیس و کتاب‌های مرجع خودرو"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1E3A5F]/35 dark:border-[#7EB3F5]/40 bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] transition-colors hover:bg-[#EEF3F8] dark:hover:bg-[#1F314A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden lg:inline">پلتفرم مشارکتی خودرو</span>
          </button>

          {/* Desktop Quick Studio Tools (xl+); collapsed into "ابزارهای استودیو" menu on tablet/mobile */}
          {canManageEncyclopedia && (
            <button
              type="button"
              data-testid="owner-encyclopedia-admin-button"
              onClick={() => setEncyclopediaAdminOpen(true)}
              title="مدیریت دایرةالمعارف مرجع خودرو (اختصاصی مالک پلتفرم)"
              className="hidden xl:inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1E3A5F] dark:border-[#4F8FEA]/50 bg-[#EEF3F8] dark:bg-[#1C2532] px-3 py-1.5 text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] transition-colors hover:bg-[#DFE9F4] dark:hover:bg-[#1F314A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookMarked className="h-3.5 w-3.5 shrink-0" />
              <span>دایرةالمعارف مرجع</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setGoogleWorkspaceInitialTab(activeStage === 5 && activeBook ? 'export' : 'import');
              setGoogleWorkspaceModalOpen(true);
            }}
            aria-label="اتصال به Google Drive و Google Sheets"
            title="ایمپورت از Google Drive / Sheets یا ذخیره خروجی"
            className={`hidden xl:inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hasWorkspaceAccess
                ? 'border-[#C7DDD0] dark:border-[#244B34] bg-[#F2F7F4] dark:bg-[#13291D] text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#E1F0E5] dark:hover:bg-[#173A29]'
                : 'border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] hover:border-[#1E3A5F]/40'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5 shrink-0" />
            <span>Drive / Sheets</span>
          </button>

          <button
            type="button"
            onClick={handleOpenChangeLog}
            disabled={!activeProjectId}
            aria-label="تاریخچه تغییرات پروژه"
            className="hidden xl:inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] hover:border-[#1E3A5F]/40 dark:hover:border-[#4F8FEA]/60 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <History className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <span>تاریخچه تغییرات</span>
          </button>

          <button
            type="button"
            data-testid="skill-studio-modal-button"
            onClick={() => setSkillStudioOpen(true)}
            title="استودیو مدیریت و حاکمیت مهارت‌های بصری (HITL Skill Studio)"
            className="hidden xl:inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-600/35 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/40 px-3 py-1.5 text-xs font-bold text-amber-950 dark:text-amber-200 transition-colors hover:bg-amber-100 dark:hover:bg-amber-900/50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
            <span>مدیریت مهارت‌ها (Skill Studio)</span>
          </button>

          {/* Compact Tablet/Mobile Menu for Secondary Studio Tools (< xl) */}
          <div ref={studioToolsMenuRef} className="relative xl:hidden">
            <button
              type="button"
              data-testid="studio-tools-menu-button"
              aria-haspopup="menu"
              aria-expanded={studioToolsMenuOpen}
              onClick={() => setStudioToolsMenuOpen((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 sm:px-3 py-1.5 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">ابزارهای استودیو</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                  studioToolsMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {studioToolsMenuOpen && (
              <div
                role="menu"
                aria-label="ابزارهای استودیو"
                className="absolute left-0 top-full mt-1.5 z-50 w-64 rounded-xl border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] p-1.5 shadow-xl space-y-1"
              >
                {buildStudioToolMenuItems({
                  canManageEncyclopedia,
                  hasActiveProject: Boolean(activeProjectId),
                }).map((item) => {
                  const iconById: Record<StudioToolMenuActionId, React.ReactNode> = {
                    encyclopedia_admin: (
                      <BookMarked className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                    ),
                    google_workspace: (
                      <FolderOpen
                        className={`h-4 w-4 shrink-0 ${
                          hasWorkspaceAccess
                            ? 'text-[#14532D] dark:text-[#6EE7B7]'
                            : 'text-[#1E3A5F] dark:text-[#7EB3F5]'
                        }`}
                      />
                    ),
                    change_log: (
                      <History className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                    ),
                    skill_studio: (
                      <Sparkles className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                    ),
                  };

                  const handleSelectStudioTool = () => {
                    setStudioToolsMenuOpen(false);
                    if (item.id === 'encyclopedia_admin') {
                      setEncyclopediaAdminOpen(true);
                    } else if (item.id === 'google_workspace') {
                      setGoogleWorkspaceInitialTab(
                        activeStage === 5 && activeBook ? 'export' : 'import'
                      );
                      setGoogleWorkspaceModalOpen(true);
                    } else if (item.id === 'change_log') {
                      handleOpenChangeLog();
                    } else if (item.id === 'skill_studio') {
                      setSkillStudioOpen(true);
                    }
                  };

                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      disabled={item.disabled}
                      data-testid={`studio-tools-menu-item-${item.id}`}
                      onClick={handleSelectStudioTool}
                      className="flex w-full min-h-[40px] items-center justify-between gap-2 rounded-lg px-3 py-2 text-right text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#EEF3F8] dark:hover:bg-[#232E3E] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {iconById[item.id]}
                        <span className="truncate">{item.labelFa}</span>
                      </span>
                      {item.id === 'google_workspace' && hasWorkspaceAccess && (
                        <span className="rounded bg-[#ECFDF5] dark:bg-[#112A1E] px-1.5 py-0.5 text-[10px] font-bold text-[#14532D] dark:text-[#6EE7B7]">
                          متصل
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setAssistantOpen((v) => !v)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              assistantOpen
                ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                : 'border-[#C6D5E6] dark:border-[#334155] bg-[#EEF3F8] dark:bg-[#1C2532] text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#DFEAF5] dark:hover:bg-[#1F314A]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">دستیار و ویرایش صوتی</span>
          </button>

          <div className="flex items-center gap-1.5 border-r border-[#E2DDD3] dark:border-[#263142] pr-2">
            {isGuest ? (
              <>
                <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-bold text-[#44403C] dark:text-[#CBD5E1]">
                  <UserRound className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                  حالت مهمان
                </span>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  title="ورود با حساب گوگل برای همگام‌سازی دائمی"
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#1E3A5F]/30 bg-[#EEF3F8] dark:bg-[#172436] px-2.5 py-1 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#DFEAF5] dark:hover:bg-[#1F314A] cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">ورود با گوگل</span>
                </button>
              </>
            ) : user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'کاربر'}
                className="h-7 w-7 rounded-full border border-[#D6D0C4]"
              />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1E3A5F] dark:bg-[#2B5B9E] text-[11px] font-bold text-white">
                {(user.displayName || user.email || 'U').slice(0, 1)}
              </div>
            )}
            <button
              type="button"
              onClick={signOut}
              title={isGuest ? 'خروج از حالت مهمان' : 'خروج از حساب کاربری'}
              aria-label={isGuest ? 'خروج از حالت مهمان' : 'خروج از حساب کاربری'}
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#57534E] dark:text-[#A8B3C5] hover:bg-[#FDF2F0] dark:hover:bg-[#3A1C1C] hover:text-[#9A3412] dark:hover:text-[#FCA5A5] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Notifications */}
      {bannerError && (
        <div className="border-b border-[#E6BFB7] dark:border-[#5C2626] bg-[#FDF2F0] dark:bg-[#2D1616] px-4 py-2.5 text-xs text-[#9A3412] dark:text-[#FCA5A5] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{bannerError}</span>
          </div>
          <button type="button" onClick={() => setBannerError(null)} className="p-1 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {bannerToast && (
        <div className="border-b border-[#C7DDD0] dark:border-[#244B34] bg-[#F2F7F4] dark:bg-[#13291D] px-4 py-2.5 text-xs text-[#14532D] dark:text-[#6EE7B7] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{bannerToast}</span>
          </div>
          <button type="button" onClick={() => setBannerToast(null)} className="p-1 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 3-Column RTL Workspace Shell */}
      <div className="flex-1 flex min-w-0 relative">
        {/* Desktop Right Sidebar (Projects, 4 Modes, FileDropzone, Settings) */}
        <div className="hidden lg:block">
          <WorkspaceSidebar
            projects={projects}
            activeProjectId={activeProjectId}
            activeWorkflowMode={workflowMode}
            queuedFiles={queuedFiles}
            sourceFiles={bundle?.sourceFiles ?? []}
            contentUnits={bundle?.contentUnits ?? []}
            outlineNodes={bundle?.outlineNodes ?? []}
            ingestedFilesCount={bundle?.sourceFiles.length ?? 0}
            ingestedWordCount={ingestedWordCount}
            chapterCount={bundle?.outlineNodes.length ?? 0}
            aiUsage={projectAiUsage}
            config={config}
            providerConfig={providerConfig}
            probeData={quotaProbe}
            probingQuota={probingQuota}
            processing={processing}
            onRunLiveProbe={() => handleRunLiveProbe()}
            onOpenProviderSettings={() => setProviderModalOpen(true)}
            onSelectProject={loadProjectBundle}
            onCreateProject={handleCreateProject}
            onDeleteProject={handleDeleteProject}
            onChangeWorkflowMode={handleChangeWorkflowMode}
            onAddFiles={handleAddFiles}
            onRemoveFile={(id) => setQueuedFiles((prev) => prev.filter((f) => f.id !== id))}
            onBulkRemoveFiles={handleBulkRemoveFiles}
            onMoveFile={(id, dir) =>
              setQueuedFiles((prev) => {
                const idx = prev.findIndex((f) => f.id === id);
                if (idx === -1) return prev;
                const t = dir === 'up' ? idx - 1 : idx + 1;
                if (t < 0 || t >= prev.length) return prev;
                const copy = [...prev];
                const [moved] = copy.splice(idx, 1);
                copy.splice(t, 0, moved);
                return copy;
              })
            }
            onClearFiles={() => setQueuedFiles([])}
            onSetFileRole={handleSetFileRole}
            onBulkSetFileRole={handleBulkSetFileRole}
            onChangeConfig={handleChangeConfig}
            onChangeProviderConfig={setProviderConfig}
            onChangeOptimization={handleChangeOptimization}
            onStartPipeline={handleRunStage1Ingest}
            onJumpToSearchResult={handleJumpToSearchResult}
            uploadHistory={uploadHistory}
            onClearUploadHistory={handleClearUploadHistory}
            workspaceAccessToken={workspaceAccessToken}
            connectingWorkspace={signingIn}
            driveSyncStatus={driveSyncStatus}
            driveSyncedFilesCount={driveSyncedFiles.length}
            checkingDriveStatus={checkingDriveStatus}
            syncingNowToDrive={syncingNowToDrive}
            hasActiveBook={Boolean(activeBook)}
            onRefreshDriveStatus={() => refreshDriveSyncStatus()}
            onSyncNowToDrive={handleSyncNowToDrive}
            onConnectWorkspace={connectGoogleWorkspace}
            onOpenDriveSettings={() => {
              setGoogleWorkspaceInitialTab('settings');
              setGoogleWorkspaceModalOpen(true);
            }}
          />
        </div>

        {/* Mobile Right Sidebar Drawer */}
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden bg-black/55 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="پروژه‌ها و فایل‌های ورودی"
            dir="rtl"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileSidebarOpen(false);
            }}
          >
            <div className="relative z-10 w-[88vw] max-w-[360px] h-full flex flex-col overflow-y-auto bg-[#FCFBF8] dark:bg-[#131922] shadow-2xl border-s border-[#D8D2C5] dark:border-[#2B3749] pb-safe">
              <div className="flex items-center justify-between border-b border-[#E2DDD3] dark:border-[#263142] px-4 py-3 bg-white dark:bg-[#161D27]">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#1E3A5F] dark:bg-[#7EB3F5]" />
                  <span className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">پروژه‌ها و فایل‌های ورودی</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  aria-label="بستن منوی پروژه‌ها"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2DDD3] dark:border-[#2B3749] text-[#57534E] dark:text-[#A8B3C5] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <WorkspaceSidebar
                projects={projects}
                activeProjectId={activeProjectId}
                activeWorkflowMode={workflowMode}
                queuedFiles={queuedFiles}
                sourceFiles={bundle?.sourceFiles ?? []}
                contentUnits={bundle?.contentUnits ?? []}
                outlineNodes={bundle?.outlineNodes ?? []}
                ingestedFilesCount={bundle?.sourceFiles.length ?? 0}
                ingestedWordCount={ingestedWordCount}
                chapterCount={bundle?.outlineNodes.length ?? 0}
                aiUsage={projectAiUsage}
                config={config}
                providerConfig={providerConfig}
                probeData={quotaProbe}
                probingQuota={probingQuota}
                processing={processing}
                onRunLiveProbe={() => handleRunLiveProbe()}
                onOpenProviderSettings={() => {
                  setMobileSidebarOpen(false);
                  setProviderModalOpen(true);
                }}
                onSelectProject={(pid) => {
                  void loadProjectBundle(pid);
                  setMobileSidebarOpen(false);
                }}
                onCreateProject={handleCreateProject}
                onDeleteProject={handleDeleteProject}
                onChangeWorkflowMode={handleChangeWorkflowMode}
                onAddFiles={handleAddFiles}
                onRemoveFile={(id) => setQueuedFiles((prev) => prev.filter((f) => f.id !== id))}
                onBulkRemoveFiles={handleBulkRemoveFiles}
                onMoveFile={(id, dir) =>
                  setQueuedFiles((prev) => {
                    const idx = prev.findIndex((f) => f.id === id);
                    if (idx === -1) return prev;
                    const t = dir === 'up' ? idx - 1 : idx + 1;
                    if (t < 0 || t >= prev.length) return prev;
                    const copy = [...prev];
                    const [moved] = copy.splice(idx, 1);
                    copy.splice(t, 0, moved);
                    return copy;
                  })
                }
                onClearFiles={() => setQueuedFiles([])}
                onSetFileRole={handleSetFileRole}
                onBulkSetFileRole={handleBulkSetFileRole}
                onChangeConfig={handleChangeConfig}
                onChangeProviderConfig={setProviderConfig}
                onChangeOptimization={handleChangeOptimization}
                onStartPipeline={handleRunStage1Ingest}
                onJumpToSearchResult={handleJumpToSearchResult}
                uploadHistory={uploadHistory}
                onClearUploadHistory={handleClearUploadHistory}
                workspaceAccessToken={workspaceAccessToken}
                connectingWorkspace={signingIn}
                driveSyncStatus={driveSyncStatus}
                driveSyncedFilesCount={driveSyncedFiles.length}
                checkingDriveStatus={checkingDriveStatus}
                syncingNowToDrive={syncingNowToDrive}
                hasActiveBook={Boolean(activeBook)}
                onRefreshDriveStatus={() => refreshDriveSyncStatus()}
                onSyncNowToDrive={handleSyncNowToDrive}
                onConnectWorkspace={connectGoogleWorkspace}
                onOpenDriveSettings={() => {
                  setMobileSidebarOpen(false);
                  setGoogleWorkspaceInitialTab('settings');
                  setGoogleWorkspaceModalOpen(true);
                }}
              />
            </div>
            <div
              className="flex-1"
              onClick={() => setMobileSidebarOpen(false)}
            />
          </div>
        )}

        {/* Center Main Workspace Column */}
        <main className="flex-1 min-w-0 flex flex-col lg:h-[calc(100vh-58px)] lg:overflow-hidden">
          <PipelineStepper
            activeStage={activeStage}
            progress={workflowProgress}
            status={
              (liveState?.status === 'running'
                ? bundle?.project.status && bundle.project.status !== 'draft'
                  ? bundle.project.status
                  : 'ingesting'
                : liveState?.status === 'failed'
                  ? 'error'
                  : (liveState?.status ?? bundle?.project.status ?? 'draft')) as ProjectBundleDto['project']['status']
            }
            progressPercent={liveState?.percent}
            statusMessage={liveState?.stageMessage}
            busy={processing || finalizing}
            openConflictsCount={openConflictsCount}
            showDashboardOverview={showDashboardOverview}
            onToggleDashboardOverview={() => setShowDashboardOverview((v) => !v)}
            onPauseToggle={() => {
              if (bundle?.project.status === 'paused' || liveState?.status === 'paused') {
                void handleRunStage1Ingest();
              } else {
                pauseRequestedRef.current = true;
              }
            }}
            onSelectStageView={(st) => {
              handleNavigateStage(st);
            }}
          />

          <div className="flex-1 lg:overflow-y-auto">
            {showDashboardOverview && activeStage !== 1 && !loadingProjects && (
              <div className="mx-auto max-w-5xl px-4 pt-4 sm:px-8">
                <ProjectsDashboardWidget
                  projects={projects}
                  activeProjectId={activeProjectId}
                  activeBundle={bundle}
                  activeAiModel={config.aiModel}
                  probeData={quotaProbe}
                  onSelectProject={(pid) => {
                    void loadProjectBundle(pid);
                    setShowDashboardOverview(false);
                  }}
                  onCreateProject={(mode) => {
                    void handleCreateProject(mode);
                    setShowDashboardOverview(false);
                  }}
                  onOpenProviderSettings={() => setProviderModalOpen(true)}
                />
              </div>
            )}
            {loadingProjects ? (
              <div className="h-full flex items-center justify-center gap-2 text-sm text-[#57534E] dark:text-[#A8B3C5] py-16">
                <Loader2 className="h-5 w-5 animate-spin text-[#1E3A5F]" />
                <span>در حال بارگذاری پروژه‌های ذخیره‌شده...</span>
              </div>
            ) : activeStage === 1 ? (
              <div className="space-y-4">
                {activeAdaptiveProfile && (bundle?.sourceFiles.length ?? 0) > 0 && (
                  <div className="mx-auto max-w-5xl px-4 pt-4 sm:px-6">
                    <AdaptiveProjectProfileBanner
                      profile={activeAdaptiveProfile}
                      generatingVisuals={generatingAdaptiveVisuals}
                      canGenerateVisuals={Boolean(activeBook)}
                      onGenerateAdaptiveVisuals={handleGenerateAdaptiveVisuals}
                    />
                  </div>
                )}
                <StageIngestView
                  projects={projects}
                  activeProjectId={activeProjectId}
                  activeBundle={bundle}
                  activeAiModel={config.aiModel}
                  audioEngineLabel={capabilityPlan.audioLabelFa}
                  probeData={quotaProbe}
                  sourceFiles={bundle?.sourceFiles ?? []}
                  contentUnitsCount={bundle?.contentUnits.length ?? 0}
                  queuedFilesCount={queuedFiles.length}
                  processing={processing}
                  transcribingAudio={transcribingAudio}
                  progress={workflowProgress}
                  onSelectProject={loadProjectBundle}
                  onCreateProject={handleCreateProject}
                  onOpenProviderSettings={() => setProviderModalOpen(true)}
                  onRunStage1Ingest={handleRunStage1Ingest}
                  onTranscribeAudioFile={handleTranscribeAudioToSourceFile}
                  onRunStage2Dedup={handleRunStage2Dedup}
                  onGoToStage2={() => setActiveStage(2)}
                  onLoadDemoFiles={handleLoadQuickDemoFiles}
                  onIngestWorkspaceQueue={handleIngestWorkspaceQueue}
                  ingestingWorkspaceQueue={ingestingWorkspaceQueue}
                  onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
                  onOpenGoogleDriveImport={() => {
                    setGoogleWorkspaceInitialTab('import');
                    setGoogleWorkspaceModalOpen(true);
                  }}
                />
              </div>
            ) : activeStage === 2 && bundle ? (
              <AuditConflictsView
                auditReport={bundle.auditReport}
                clusters={bundle.dedupClusters}
                conflicts={bundle.conflicts}
                groundingConflictId={groundingConflictId}
                resolvingConflictId={resolvingConflictId}
                rescanningConflicts={rescanningConflicts}
                hasIngestedFiles={workflowProgress.hasIngestedFiles}
                hasDedupResults={workflowProgress.hasDedupResults}
                hasOutline={workflowProgress.hasOutline}
                runningDedup={processing}
                ingestingWorkspaceQueue={ingestingWorkspaceQueue}
                onRunDedup={handleRunStage2Dedup}
                onIngestWorkspaceQueue={handleIngestWorkspaceQueue}
                onProceedToOutline={() => setActiveStage(3)}
                onRescanConflicts={handleRescanConflicts}
                onCheckConflictWithGoogle={handleCheckConflictWithGoogle}
                onResolveConflict={handleResolveConflict}
              />
            ) : activeStage === 3 && bundle ? (
              <OutlineEditorView
                projectId={bundle.project.id}
                projectTitle={bundle.project.title}
                nodes={bundle.outlineNodes}
                contentUnits={bundle.contentUnits}
                sourceFiles={bundle.sourceFiles}
                unitCountsByNode={unitCountsByNode}
                highlightedNodeId={highlightedOutlineNodeId}
                saving={savingOutline}
                finalizing={finalizing}
                applyingQuickDraft={applyingQuickDraft}
                groundingNodeId={groundingNodeId}
                enrichingAllGoogle={enrichingFullGoogle}
                runningDeepReview={runningDeepReview}
                deepReviewProgress={deepReviewProgress}
                onSaveOutline={handleSaveOutline}
                onApproveAndFinalize={handleApproveAndFinalize}
                onGenerateQuickDraft={handleGenerateQuickDraft}
                onEnrichNodeWithGoogle={handleEnrichNodeWithGoogle}
                onEnrichAllWithGoogle={handleEnrichFullDocumentWithGoogle}
                onRunDeepReview={handleRunDeepAiReview}
                harness={harnessRunner}
                apiClient={api}
                validationDomain={config.validationDomain || 'ecu_winols'}
                onChangeValidationDomain={handleChangeValidationDomain}
                onOpenProviderSettings={() => setProviderModalOpen(true)}
              />
            ) : activeStage === 5 && activeBook ? (
              <StageExportView
                book={activeBook}
                projectId={bundle?.project.id || activeProjectId}
                auditReport={bundle?.auditReport ?? null}
                conflicts={bundle?.conflicts ?? []}
                outlineNodes={bundle?.outlineNodes ?? []}
                winolsGuideReport={winolsGuideReport}
                harnessState={harnessRunner.harnessState}
                deepReviewReport={deepReviewReport}
                validationDomain={config.validationDomain || 'ecu_winols'}
                config={config}
                exportingDocx={exportingDocx}
                onFetchServerMetrics={(pid) => api.getProjectQualityMetrics(pid)}
                onDownloadDocx={handleDownloadDocx}
                onDownloadMarkdown={handleDownloadMarkdown}
                onPrintPdf={handleOpenPrintPreview}
                onGoToStage4Preview={() => setActiveStage(4)}
                onGoToStage2Audit={() => setActiveStage(2)}
                onGoToStage3Outline={() => setActiveStage(3)}
                onGoToStage4Winols={() => {
                  setWinolsWorkbenchOpen(true);
                  setActiveStage(4);
                }}
                onOpenGoogleWorkspaceExport={() => {
                  setGoogleWorkspaceInitialTab('export');
                  setGoogleWorkspaceModalOpen(true);
                }}
              />
            ) : activeBook ? (
              <div className="flex flex-col h-full min-w-0">
                {/* Stage 4 Reading-First Header Bar: Calm Navigation + 1 Primary CTA + Compact Tools Menu */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DDD3] dark:border-[#263142] bg-[#F3F0E8] dark:bg-[#1A2230] px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileChaptersOpen(true)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#C8C1B4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-1 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] xl:hidden cursor-pointer"
                    >
                      <ListTree className="h-3.5 w-3.5" />
                      فصل‌ها ({toPersianDigits(activeBook.chapters.length)})
                    </button>
                    {selectedView.kind !== 'cover' && (
                      <button
                        type="button"
                        onClick={() => setSelectedView({ kind: 'cover' })}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#1E3A5F]/30 dark:border-[#7EB3F5]/35 bg-white dark:bg-[#161D27] px-3 py-1 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#1F314A] cursor-pointer"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                        فهرست سرفصل‌ها
                      </button>
                    )}
                    <span className="text-xs font-semibold text-[#44403C] dark:text-[#CBD5E1]">
                      {toPersianDigits(activeBook.chapters.length)} فصل · پوشش{' '}
                      <strong className="text-[#14532D] dark:text-[#6EE7B7]">
                        {toPersianDigits(bundle?.auditReport?.coveragePercent ?? 100)}٪
                      </strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setWinolsWorkbenchOpen((prev) => !prev)}
                      aria-expanded={winolsWorkbenchOpen}
                      title="مشاهده جدول تولیدشده تغییرات WinOLS و ماتریس ۲بعدی انتخاب سلول‌ها (RPM × بار)"
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer tabular-nums transition-colors ${
                        winolsWorkbenchOpen
                          ? 'border-[#14532D] bg-[#14532D] text-white'
                          : 'border-[#14532D]/35 dark:border-[#244B34] bg-[#ECFDF5] dark:bg-[#112A1E] text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#DCFCE7] dark:hover:bg-[#173A29]'
                      }`}
                    >
                      <Grid2x2 className="h-3.5 w-3.5" />
                      <span>
                        میز کار WinOLS ({toPersianDigits(winolsGuideReport.mapsDetected)})
                      </span>
                    </button>

                    <div ref={stage4ToolsMenuRef} className="relative">
                      <button
                        type="button"
                        data-testid="stage4-tools-menu-button"
                        aria-haspopup="menu"
                        aria-expanded={stage4ToolsMenuOpen}
                        onClick={() => setStage4ToolsMenuOpen((v) => !v)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C8C1B4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] cursor-pointer"
                      >
                        {(enrichingFullGoogle ||
                          runningDeepReview ||
                          resolvingImagesParallel ||
                          generatingAdaptiveVisuals) ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                        )}
                        <span>ابزارهای تکمیل و چاپ</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${
                            stage4ToolsMenuOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {stage4ToolsMenuOpen && (
                        <div
                          role="menu"
                          aria-label="ابزارهای تکمیل و چاپ پیش‌نویس"
                          className="absolute left-0 top-full mt-1.5 z-50 w-72 rounded-xl border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] p-2 shadow-xl space-y-1.5"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setStage4ToolsMenuOpen(false);
                              handleEnrichFullDocumentWithGoogle();
                            }}
                            disabled={enrichingFullGoogle || runningDeepReview}
                            className="flex w-full min-h-[40px] items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-bold text-[#5B21B6] dark:text-[#C4B5FD] hover:bg-[#F7F4FA] dark:hover:bg-[#221A33] disabled:opacity-50 cursor-pointer"
                          >
                            {enrichingFullGoogle ? (
                              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                            ) : (
                              <Globe className="h-4 w-4 shrink-0" />
                            )}
                            <span>
                              {enrichingFullGoogle ? 'در حال تکمیل کل متن با گوگل...' : 'تکمیل اختیاری با گوگل'}
                            </span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setStage4ToolsMenuOpen(false);
                              handleRunDeepAiReview();
                            }}
                            disabled={runningDeepReview || enrichingFullGoogle}
                            className="flex w-full min-h-[40px] items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#172436] disabled:opacity-50 cursor-pointer tabular-nums"
                          >
                            {runningDeepReview ? (
                              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                            ) : (
                              <Brain className="h-4 w-4 shrink-0" />
                            )}
                            <span>
                              {runningDeepReview
                                ? `در حال بازبینی عمیق (${toPersianDigits(deepReviewProgress?.percent ?? 5)}٪)...`
                                : 'بازبینی عمیق اختیاری'}
                            </span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            data-testid="stage4-resolve-images-btn"
                            onClick={() => {
                              setStage4ToolsMenuOpen(false);
                              handleResolveBookImagesParallel();
                            }}
                            disabled={resolvingImagesParallel || runningDeepReview}
                            className="flex w-full min-h-[40px] items-center justify-between gap-2 rounded-lg px-3 py-2 text-right text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F0F7FF] dark:hover:bg-[#152336] disabled:opacity-50 cursor-pointer tabular-nums"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {resolvingImagesParallel ? (
                                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                              ) : (
                                <ImageIcon className="h-4 w-4 shrink-0" />
                              )}
                              <span className="truncate">
                                {resolvingImagesParallel
                                  ? 'در حال جستجوی موازی تصاویر...'
                                  : 'جستجو و درج موازی تصاویر وب'}
                              </span>
                            </span>
                            <span className="shrink-0 rounded bg-[#EEF3F8] dark:bg-[#1C2532] px-1.5 py-0.5 text-[10px]">
                              {toPersianDigits(smartImageCounts.resolvedWeb)}/{toPersianDigits(smartImageCounts.aiPlaceholders)}
                            </span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            data-testid="stage4-adaptive-visuals-btn"
                            onClick={() => {
                              setStage4ToolsMenuOpen(false);
                              handleGenerateAdaptiveVisuals();
                            }}
                            disabled={generatingAdaptiveVisuals || runningDeepReview}
                            className="flex w-full min-h-[40px] items-center justify-between gap-2 rounded-lg px-3 py-2 text-right text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4] hover:bg-[#F0FDFA] dark:hover:bg-[#10282A] disabled:opacity-50 cursor-pointer tabular-nums"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {generatingAdaptiveVisuals ? (
                                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                              ) : (
                                <LineChart className="h-4 w-4 shrink-0" />
                              )}
                              <span className="truncate">
                                {generatingAdaptiveVisuals
                                  ? 'در حال رسم نمودار پایتون...'
                                  : 'خلاقیت بصری و پایتون'}
                              </span>
                            </span>
                            <span className="shrink-0 rounded bg-[#F0FDFA] dark:bg-[#15383B] px-1.5 py-0.5 text-[10px]">
                              {toPersianDigits(adaptiveVisualCounts.total)}
                            </span>
                          </button>

                          <div className="border-t border-[#EAE5DA] dark:border-[#263142] pt-1">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setStage4ToolsMenuOpen(false);
                                handleOpenPrintPreview();
                              }}
                              className="flex w-full min-h-[40px] items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] cursor-pointer"
                            >
                              <Printer className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                              <span>پیش‌نمایش چاپ استاندارد A4</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveStage(5)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] cursor-pointer shadow-xs"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>مرحله ۵: تأیید و خروجی نهایی</span>
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {activeAdaptiveProfile && (
                  <div className="border-b border-[#E2DDD3] bg-[#FAF9F6] dark:bg-[#161D27] px-4 py-2.5 sm:px-5">
                    <AdaptiveProjectProfileBanner
                      profile={activeAdaptiveProfile}
                      generatingVisuals={generatingAdaptiveVisuals}
                      canGenerateVisuals={true}
                      onGenerateAdaptiveVisuals={handleGenerateAdaptiveVisuals}
                    />
                  </div>
                )}

                {winolsWorkbenchOpen && (
                  <Suspense fallback={null}>
                    <WinolsMapWorkbench
                      projectTitle={bundle?.project.title || activeBook.title}
                      report={winolsGuideReport}
                      auditReport={bundle?.auditReport ?? null}
                      book={activeBook}
                      outlineNodes={bundle?.outlineNodes ?? []}
                      enrichingGoogle={enrichingFullGoogle}
                      onEnrichAllWithGoogle={handleEnrichFullDocumentWithGoogle}
                      onLogActivity={handleLogProjectActivity}
                      onClose={() => setWinolsWorkbenchOpen(false)}
                      hasWinolsAppendixChapter={activeBook.chapters.some(
                        (c) => c.id === 'ch_winols_quick_guide'
                      )}
                      onJumpToWinolsAppendix={() => {
                        const chapter = activeBook.chapters.find(
                          (c) => c.id === 'ch_winols_quick_guide'
                        );
                        if (chapter) {
                          setSelectedView({ kind: 'chapter', chapterNumber: chapter.chapterNumber });
                          setWinolsWorkbenchOpen(false);
                        }
                      }}
                    />
                  </Suspense>
                )}

                <DeepReviewPanel
                  report={deepReviewReport}
                  running={runningDeepReview}
                  progress={deepReviewProgress}
                  onRerun={handleRunDeepAiReview}
                />

                <div className="flex flex-1 min-h-0 min-w-0">
                  <div className="hidden xl:block h-full overflow-y-auto">
                    <ChapterSidebar
                      book={activeBook}
                      selected={selectedView}
                      onSelect={setSelectedView}
                    />
                  </div>

                  {mobileChaptersOpen && (
                    <div className="fixed inset-0 z-50 flex xl:hidden">
                      <div className="relative z-10 w-[82vw] max-w-[300px] h-full bg-[#F4F1EA] dark:bg-[#1A2230] shadow-xl flex flex-col">
                        <div className="flex items-center justify-between border-b border-[#E2DDD3] dark:border-[#263142] px-4 py-3">
                          <span className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">فهرست فصل‌ها</span>
                          <button
                            type="button"
                            onClick={() => setMobileChaptersOpen(false)}
                            className="p-1 text-[#57534E] dark:text-[#A8B3C5]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="flex-1 overflow-y-auto">
                          <ChapterSidebar
                            book={activeBook}
                            selected={selectedView}
                            onSelect={(k) => {
                              setSelectedView(k);
                              setMobileChaptersOpen(false);
                            }}
                          />
                        </div>
                      </div>
                      <div
                        className="flex-1 bg-black/40"
                        onClick={() => setMobileChaptersOpen(false)}
                      />
                    </div>
                  )}

                  <BookPreview
                    book={activeBook}
                    selected={selectedView}
                    onSelect={setSelectedView}
                    config={config}
                    onOpenChapterDrawer={() => setMobileChaptersOpen(true)}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </main>

        {/* Collapsible Left Drawer: Context-Aware Gemini Chatbot + Gemini Live Voice */}
        <AssistantDrawer
          open={assistantOpen}
          onClose={() => setAssistantOpen(false)}
          uid={user.uid}
          isGuest={isGuest}
          projectId={activeProjectId}
          outlineNodes={bundle?.outlineNodes ?? []}
          aiModel={config.aiModel}
          getIdToken={getIdToken}
          webSearchEngineLabel={capabilityPlan.webSearchLabelFa}
          onTranscribeAudio={handleTranscribeAudioToText}
          onSendChat={async (payload) => {
            if (!activeProjectId) throw new Error('پروژه‌ای انتخاب نشده است.');
            const res = await api.sendChatMessage(activeProjectId, payload);
            if (res.aiUsage) {
              setBundle((prev) =>
                prev
                  ? {
                      ...prev,
                      project: {
                        ...prev.project,
                        checkpointJson: {
                          ...(prev.project.checkpointJson || {}),
                          aiUsage: res.aiUsage,
                        },
                      },
                    }
                  : prev
              );
            }
            return res;
          }}
          onApplyProposal={handleApplyProposal}
        />
      </div>

      {providerModalOpen && (
        <Suspense fallback={null}>
          <AiProviderModal
            open={providerModalOpen}
            onClose={() => setProviderModalOpen(false)}
            providerConfig={providerConfig}
            aiModel={config.aiModel}
            probeData={quotaProbe}
            probing={probingQuota}
            onSaveProviderConfig={handleSaveProviderConfig}
            onRunLiveProbe={handleRunLiveProbe}
            onProbeModels={(payload) => api.probeProviderModels(payload)}
          />
        </Suspense>
      )}

      {changeLogOpen && (
        <Suspense fallback={null}>
          <ProjectChangeLogModal
            open={changeLogOpen}
            projectTitle={bundle?.project.title || 'پروژه فعال'}
            revisions={revisions}
            driveSyncedFiles={driveSyncedFiles}
            loading={loadingRevisions}
            error={revisionsError}
            rollingBackId={rollingBackId}
            savingCheckpoint={savingCheckpoint}
            onClose={() => setChangeLogOpen(false)}
            onRefresh={() => void refreshProjectRevisions(activeProjectId)}
            onRollback={handleRollbackRevision}
            onCreateCheckpoint={handleCreateManualCheckpoint}
            onOpenDriveSettings={() => {
              setChangeLogOpen(false);
              setGoogleWorkspaceInitialTab('settings');
              setGoogleWorkspaceModalOpen(true);
            }}
          />
        </Suspense>
      )}

      {canManageEncyclopedia && encyclopediaAdminOpen && (
        <Suspense fallback={null}>
          <MasterEncyclopediaAdminModal
            open={encyclopediaAdminOpen}
            onClose={() => setEncyclopediaAdminOpen(false)}
            api={api}
            workspaceAccessToken={workspaceAccessToken}
            onConnectWorkspace={connectGoogleWorkspace}
          />
        </Suspense>
      )}

      {googleWorkspaceModalOpen && (
        <Suspense fallback={null}>
          <GoogleWorkspaceModal
            open={googleWorkspaceModalOpen}
            initialTab={googleWorkspaceInitialTab}
            workspaceAccessToken={workspaceAccessToken}
            workspaceError={workspaceError}
            connectingWorkspace={signingIn}
            workflowMode={workflowMode}
            book={activeBook}
            auditReport={bundle?.auditReport ?? null}
            conflicts={bundle?.conflicts ?? []}
            winolsReport={winolsGuideReport}
            config={config}
            driveAutoSyncSettings={config.driveAutoSync}
            lastSyncedAt={driveSyncStatus.lastSyncedAt}
            onConnectWorkspace={connectGoogleWorkspace}
            onImportFiles={handleImportWorkspaceFiles}
            onSaveDriveAutoSyncSettings={handleSaveDriveAutoSyncSettings}
            onDriveFileSaved={(rec) =>
              recordDriveSyncSuccess(
                rec,
                rec.updated
                  ? `فایل «${rec.fileName}» در Google Drive به‌روزرسانی شد.`
                  : `فایل «${rec.fileName}» در Google Drive ذخیره شد.`
              )
            }
            onClose={() => setGoogleWorkspaceModalOpen(false)}
          />
        </Suspense>
      )}
      </div>

      {activeBook && printPreviewOpen && (
        <Suspense fallback={null}>
          <PrintPreviewModal
            open={printPreviewOpen}
            book={activeBook}
            config={config}
            activeChapterNumber={activeChapterNumber}
            onClose={() => setPrintPreviewOpen(false)}
          />
        </Suspense>
      )}

      {skillStudioOpen && (
        <Suspense fallback={null}>
          <SkillStudioModal
            isOpen={skillStudioOpen}
            onClose={() => setSkillStudioOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
}
