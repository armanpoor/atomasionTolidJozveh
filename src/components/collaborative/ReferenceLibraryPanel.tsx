import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  Info,
  Link2,
  ListTree,
  Loader2,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import type { ApiClient } from '../../lib/apiClient';
import type {
  ChapterCommentItem,
  TeamUploadedAssetRecord,
} from '../../lib/collaboration/platformTypes';
import {
  autoSyncWorkspaceFileToDrive,
  CANONICAL_PROJECT_DRIVE_FOLDERS,
  DOCX_MIME_TYPE,
  findOrCreateDriveFolder,
  isWorkspaceAuthExpiredError,
  MARKDOWN_MIME_TYPE,
  pullGoogleDocContentAsMarkdown,
  syncReferenceVolumeToGoogleDoc,
  verifyGoogleWorkspaceConnection,
} from '../../lib/googleWorkspace';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';
import type { VisualRenderPayload } from '../visual/AdaptiveVisualRenderer';
import type {
  CalibrationComparisonPair,
  EncyclopediaFigureAsset,
} from '../../lib/masterEncyclopedia/remapAndProgrammersVisuals';
import { MasterUnitRichRenderer } from './MasterUnitRichRenderer';
import type { WorkshopDrawerTab } from './WorkshopToolsDrawer';
import { GlossarySearchPanel } from './GlossarySearchPanel';
import { CalibrationBeforeAfterCard } from './CalibrationBeforeAfterCard';
import { TechnicalFigureCard } from './TechnicalImageLightbox';

const AdaptiveVisualRenderer = lazy(() =>
  import('../visual/AdaptiveVisualRenderer').then((m) => ({ default: m.AdaptiveVisualRenderer }))
);
const WorkshopToolsDrawer = lazy(() =>
  import('./WorkshopToolsDrawer').then((m) => ({ default: m.WorkshopToolsDrawer }))
);
const TechnicalImageLightbox = lazy(() =>
  import('./TechnicalImageLightbox').then((m) => ({ default: m.TechnicalImageLightbox }))
);
const EngineeringToolsPanel = lazy(() =>
  import('./EngineeringToolsPanel').then((m) => ({ default: m.EngineeringToolsPanel }))
);
import { WinolsIgnition8ZonesWidget } from './WinolsIgnition8ZonesWidget';
import { Session4VisualDiagnosisWidget } from './Session4VisualDiagnosisWidget';
import { Session4CngTopologyWidget } from './Session4CngTopologyWidget';
import { Session4CtsJumperWidget } from './Session4CtsJumperWidget';
import { Session4EvolutionTimelineWidget } from './Session4EvolutionTimelineWidget';
import {
  CH_NB5_WINOLS_8ZONES_TORQUE_ID,
  VOL_05_ADVANCED_REMAP_WINOLS_ID,
} from '../../lib/masterEncyclopedia/notebook5ChatsShared';
import {
  CH_S4_EVOLUTION_4PHASES_ID,
  CH_S4_GEN1_CNG_MASTER_SLAVE_ID,
  CH_S4_SAGEM_VALEO_FAMILY_ID,
  CH_S4_VISUAL_DIAGNOSIS_ID,
} from '../../lib/masterEncyclopedia/notebook6ChatsSession4Shared';
import {
  CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID,
  CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID,
  CH_S5B_POST_REMAP_CRISIS_ID,
  CH_S5B_TNM_KIT_ME744_7ZONES_ID,
} from '../../lib/masterEncyclopedia/notebook20LessonsPart2Shared';
import {
  CANONICAL_CHAPTER_REDIRECT_MAP,
  VOL4_UNIFIED_HISTORY_CHAPTER_IDS,
  resolveCanonicalChapterTarget,
  type CanonicalRedirectEntry,
} from '../../lib/masterEncyclopedia/canonicalMatrixRedirect';
import {
  extractChapterHeadings,
  getAdjacentChapters,
  getReaderCanvasSurfaceClasses,
  getReaderTypographyVars,
  loadReaderPreferences,
  saveReaderPreferences,
  type ReaderPreferences,
} from './readingPreferences';
import { ReaderSettingsPopover } from './ReaderSettingsPopover';
import {
  ChapterMetadataTabs,
  type ChapterMetadataTabId,
} from './ChapterMetadataTabs';

interface Props {
  apiClient: ApiClient;
  initialVolumeId?: string | null;
  initialChapterId?: string | null;
  initialAnchorId?: string | null;
  workspaceAccessToken: string | null;
  onConnectWorkspace: () => Promise<string | null>;
  driveRootFolderId: string | null;
  driveRootFolderName?: string;
  onRequestWorkspaceConfirm: (req: WorkspaceConfirmRequest) => void;
  refreshSignal: number;
}

type LibraryData = Awaited<ReturnType<ApiClient['getCollabLibrary']>>;

export const ReferenceLibraryPanel: React.FC<Props> = ({
  apiClient,
  initialVolumeId,
  initialChapterId,
  initialAnchorId,
  workspaceAccessToken,
  onConnectWorkspace,
  driveRootFolderId,
  driveRootFolderName = 'دیتابیس مرجع تخصصی خودرو',
  onRequestWorkspaceConfirm,
  refreshSignal,
}) => {
  const [data, setData] = useState<LibraryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingChapterId, setLoadingChapterId] = useState<string | null>(null);
  const [chapterLoadError, setChapterLoadError] = useState<string | null>(null);
  const inflightChapterIdsRef = useRef<Set<string>>(new Set());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [selectedVolumeId, setSelectedVolumeId] = useState<string | null>(
    initialVolumeId || null
  );
  const [activeQuickS4Tool, setActiveQuickS4Tool] = useState<
    'visual' | 'cng' | 'jumper' | 'timeline' | null
  >(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(
    initialChapterId || null
  );
  const [highlightedAnchorId, setHighlightedAnchorId] = useState<string | null>(
    initialAnchorId || null
  );
  const [migrationBanner, setMigrationBanner] = useState<CanonicalRedirectEntry | null>(null);

  // Reading UX state (Aa typography, Focus/Zen mode, Sidebar, Drawers, Menus)
  const [readerPrefs, setReaderPrefs] = useState<ReaderPreferences>(() => loadReaderPreferences());
  const [focusMode, setFocusMode] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toolsPanelOpen, setToolsPanelOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [metadataExpanded, setMetadataExpanded] = useState(false);
  const [metadataTab, setMetadataTab] = useState<ChapterMetadataTabId>('comments');

  // Expanded volumes in the tree sidebar
  const [expandedVolumeIds, setExpandedVolumeIds] = useState<Record<string, boolean>>({});

  // Chapter comments state
  const [comments, setComments] = useState<ChapterCommentItem[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [commentType, setCommentType] = useState<'comment' | 'correction'>('comment');
  const [postingComment, setPostingComment] = useState(false);

  // Google Docs sync & Word (.docx) export busy states
  const [docBusy, setDocBusy] = useState(false);
  const [docxBusy, setDocxBusy] = useState(false);
  const [showDocEmbed, setShowDocEmbed] = useState(false);

  // Internal PDF Viewer state
  const [activePdfAsset, setActivePdfAsset] = useState<TeamUploadedAssetRecord | null>(null);
  const [activePdfUrl, setActivePdfUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const pdfRequestSeqRef = useRef(0);

  // Workshop Tools Drawer
  const [workshopDrawerOpen, setWorkshopDrawerOpen] = useState(false);
  const [workshopDrawerTab, setWorkshopDrawerTab] = useState<WorkshopDrawerTab>('cheatsheet');

  // Unified Sidebar Search, Image Lightbox & Reading Progress
  const [chapterSearchQuery, setChapterSearchQuery] = useState('');
  const [lightboxFigure, setLightboxFigure] = useState<EncyclopediaFigureAsset | null>(null);
  const [readingProgressPct, setReadingProgressPct] = useState(0);
  const chapterReaderRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const handleUpdateReaderPrefs = (next: ReaderPreferences) => {
    setReaderPrefs(next);
    saveReaderPreferences(next);
  };

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [exportMenuOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    document.body.classList.add('modal-open');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    const handleScroll = () => {
      const el = chapterReaderRef.current;
      if (!el) {
        setReadingProgressPct(0);
        return;
      }
      const rect = el.getBoundingClientRect();
      const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight * 0.6);
      const progressed = Math.min(totalScrollable, Math.max(0, -rect.top + 120));
      setReadingProgressPct(Math.round((progressed / totalScrollable) * 100));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [selectedVolumeId, selectedChapterId]);

  const resolveWithMap = (
    volId: string | null | undefined,
    chId: string | null | undefined,
    anchorId?: string | null
  ) => {
    const cleanVol = volId || CANONICAL_CHAPTER_REDIRECT_MAP[chId || '']?.legacyVolumeId || '';
    const resolved = resolveCanonicalChapterTarget(cleanVol, chId, anchorId);
    const serverRedirect = chId && data?.redirectMap?.[chId] ? data.redirectMap[chId] : undefined;
    if (resolved.redirected && !resolved.redirectInfo && serverRedirect) {
      return { ...resolved, redirectInfo: serverRedirect };
    }
    return resolved;
  };

  const loadLibrary = async () => {
    setLoading(true);
    setErrorMsg(null);
    setChapterLoadError(null);
    inflightChapterIdsRef.current.clear();
    try {
      const res = await apiClient.getCollabLibrary({
        mode: 'index',
        volumeId: selectedVolumeId || initialVolumeId || null,
        chapterId: selectedChapterId || initialChapterId || null,
      });
      setData(res);
      if (res.volumes.length > 0) {
        const incomingVol = selectedVolumeId || initialVolumeId || '';
        const incomingCh = selectedChapterId || initialChapterId || null;
        const resolved = resolveCanonicalChapterTarget(incomingVol, incomingCh, highlightedAnchorId);
        const targetVolId = resolved.targetVolumeId || incomingVol;
        const targetChId = resolved.targetChapterId || incomingCh;

        if (resolved.redirected && resolved.redirectInfo) {
          setMigrationBanner(resolved.redirectInfo);
        }

        const nextVol =
          res.volumes.find((v) => v.id === targetVolId) ||
          (targetChId ? res.volumes.find((v) => v.chapters.some((c) => c.id === targetChId)) : undefined) ||
          res.volumes[0];
        setSelectedVolumeId(nextVol.id);
        setExpandedVolumeIds((prev) => ({ ...prev, [nextVol.id]: true }));
        const nextCh =
          (targetChId && nextVol.chapters.find((c) => c.id === targetChId)) ||
          nextVol.chapters[0] ||
          null;
        setSelectedChapterId(nextCh ? nextCh.id : null);
        if (resolved.targetAnchorId) {
          setHighlightedAnchorId(resolved.targetAnchorId);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در بارگذاری کتابخانه مرجع.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLibrary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  useEffect(() => {
    if ((initialVolumeId || initialChapterId) && data) {
      const resolved = resolveWithMap(initialVolumeId, initialChapterId, initialAnchorId);
      const foundVol =
        data.volumes.find((v) => v.id === resolved.targetVolumeId) ||
        (resolved.targetChapterId
          ? data.volumes.find((v) => v.chapters.some((c) => c.id === resolved.targetChapterId))
          : undefined);
      if (foundVol) {
        setSelectedVolumeId(foundVol.id);
        setExpandedVolumeIds((prev) => ({ ...prev, [foundVol.id]: true }));
        const ch =
          (resolved.targetChapterId &&
            foundVol.chapters.find((c) => c.id === resolved.targetChapterId)) ||
          foundVol.chapters[0] ||
          null;
        setSelectedChapterId(ch ? ch.id : null);
        setMigrationBanner(resolved.redirected && resolved.redirectInfo ? resolved.redirectInfo : null);
        if (resolved.targetAnchorId) {
          setHighlightedAnchorId(resolved.targetAnchorId);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialVolumeId, initialChapterId, initialAnchorId, data]);

  const activeVolume = useMemo(
    () => data?.volumes.find((v) => v.id === selectedVolumeId) || data?.volumes[0] || null,
    [data, selectedVolumeId]
  );

  const activeChapter = useMemo(() => {
    if (!activeVolume) return null;
    return (
      activeVolume.chapters.find((c) => c.id === selectedChapterId) ||
      activeVolume.chapters[0] ||
      null
    );
  }, [activeVolume, selectedChapterId]);

  const loadChapterContentOnDemand = async (chapterId: string) => {
    if (inflightChapterIdsRef.current.has(chapterId)) {
      setLoadingChapterId(chapterId);
      return;
    }
    inflightChapterIdsRef.current.add(chapterId);
    setLoadingChapterId(chapterId);
    setChapterLoadError(null);
    try {
      const chData = await apiClient.getCollabLibraryChapter(chapterId);
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          volumes: prev.volumes.map((vol) => {
            if (!vol.chapters.some((c) => c.id === chapterId || c.id === chData.chapterId)) {
              return vol;
            }
            return {
              ...vol,
              chapters: vol.chapters.map((c) =>
                c.id === chapterId || c.id === chData.chapterId
                  ? {
                      ...c,
                      units: chData.units,
                      unitsCount: chData.unitsCount,
                      wordCount: chData.wordCount,
                      unitsLoaded: true,
                      sourceOriginIds: chData.sourceOriginIds,
                      contributors: chData.contributors,
                      recentBatches: chData.recentBatches,
                    }
                  : c
              ),
            };
          }),
        };
      });
    } catch (err) {
      setChapterLoadError(
        err instanceof Error ? err.message : 'خطا در بارگذاری متن این فصل. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      inflightChapterIdsRef.current.delete(chapterId);
      setLoadingChapterId((curr) => (curr === chapterId ? null : curr));
    }
  };

  useEffect(() => {
    if (!activeChapter || activeChapter.unitsLoaded !== false) {
      return;
    }
    void loadChapterContentOnDemand(activeChapter.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChapter?.id, activeChapter?.unitsLoaded]);

  const chapterHeadings = useMemo(
    () => (activeChapter ? extractChapterHeadings(activeChapter.units) : []),
    [activeChapter]
  );

  const adjacentChapters = useMemo(
    () =>
      data?.volumes
        ? getAdjacentChapters(data.volumes, activeVolume?.id, activeChapter?.id)
        : { prev: null, next: null, currentIndexInVolume: 0, totalInVolume: 0 },
    [data?.volumes, activeVolume?.id, activeChapter?.id]
  );

  const matchesChapterOrOrigin = (
    ch: NonNullable<typeof activeChapter> | null,
    targetId: string
  ): boolean => {
    if (!ch) return false;
    return ch.id === targetId || Boolean(ch.sourceOriginIds?.includes(targetId));
  };

  useEffect(() => {
    if (!activeChapter) {
      setComments([]);
      return;
    }
    let cancelled = false;
    apiClient
      .getCollabChapterComments(activeChapter.id)
      .then((res) => {
        if (!cancelled) setComments(res.comments);
      })
      .catch(() => {
        if (!cancelled) setComments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeChapter, apiClient]);

  // Cleanup PDF blob URLs
  useEffect(() => {
    return () => {
      if (activePdfUrl && activePdfUrl.startsWith('blob:')) {
        URL.revokeObjectURL(activePdfUrl);
      }
    };
  }, [activePdfUrl]);

  // Escape closes active PDF viewer
  useEffect(() => {
    if (!activePdfAsset) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        pdfRequestSeqRef.current += 1;
        setActivePdfAsset(null);
        setActivePdfUrl(null);
        setLoadingPdf(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePdfAsset]);

  const handleOpenInternalPdf = async (asset: TeamUploadedAssetRecord) => {
    const reqSeq = ++pdfRequestSeqRef.current;
    setActivePdfAsset(asset);
    setLoadingPdf(true);
    setNoticeMsg(null);
    setActivePdfUrl(null);
    try {
      if (asset.hasLocalPdfPreview) {
        const blobUrl = await apiClient.fetchCollabPdfBlobUrl(asset.id);
        if (pdfRequestSeqRef.current !== reqSeq) {
          URL.revokeObjectURL(blobUrl);
          return;
        }
        setActivePdfUrl(blobUrl);
      } else if (asset.driveFileId) {
        if (pdfRequestSeqRef.current !== reqSeq) return;
        setActivePdfUrl(
          `https://drive.google.com/file/d/${encodeURIComponent(asset.driveFileId)}/preview`
        );
      } else {
        setActivePdfUrl(null);
      }
    } catch (err) {
      if (pdfRequestSeqRef.current !== reqSeq) return;
      setNoticeMsg(err instanceof Error ? err.message : 'خطا در نمایش PDF داخلی.');
      setActivePdfUrl(null);
    } finally {
      if (pdfRequestSeqRef.current === reqSeq) {
        setLoadingPdf(false);
      }
    }
  };

  const handleSelectChapter = (volumeId: string, chapterId: string | null) => {
    setSelectedVolumeId(volumeId);
    setExpandedVolumeIds((prev) => ({ ...prev, [volumeId]: true }));
    setSelectedChapterId(chapterId);
    setMigrationBanner(null);
    setShowDocEmbed(false);
    setMobileNavOpen(false);
    setMobileTocOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToHeading = (headingId: string) => {
    setMobileTocOpen(false);
    setHighlightedAnchorId(null);
    window.setTimeout(() => setHighlightedAnchorId(headingId), 20);
  };

  const handleNavigateCrossReference = (
    targetVolumeId: string,
    targetChapterId?: string,
    targetAnchorId?: string | null
  ) => {
    if (!data) return;
    const resolved = resolveWithMap(targetVolumeId, targetChapterId, targetAnchorId);
    const targetVol =
      data.volumes.find((v) => v.id === resolved.targetVolumeId) ||
      (resolved.targetChapterId
        ? data.volumes.find((v) => v.chapters.some((c) => c.id === resolved.targetChapterId))
        : undefined);
    if (targetVol) {
      setSelectedVolumeId(targetVol.id);
      setExpandedVolumeIds((prev) => ({ ...prev, [targetVol.id]: true }));
      const matchedChapter =
        (resolved.targetChapterId &&
          targetVol.chapters.find((c) => c.id === resolved.targetChapterId)) ||
        targetVol.chapters[0] ||
        null;
      setSelectedChapterId(matchedChapter ? matchedChapter.id : null);
      setChapterSearchQuery('');
      setShowDocEmbed(false);
      setMobileNavOpen(false);
      setMobileTocOpen(false);
      setMigrationBanner(resolved.redirected && resolved.redirectInfo ? resolved.redirectInfo : null);
      setNoticeMsg(
        matchedChapter
          ? `انتقال به ${targetVol.title} — ${matchedChapter.title}`
          : `انتقال به ${targetVol.title}`
      );
      if (resolved.targetAnchorId) {
        setHighlightedAnchorId(null);
        window.setTimeout(() => setHighlightedAnchorId(resolved.targetAnchorId!), 40);
      } else {
        setHighlightedAnchorId(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const buildChapterMarkdown = (
    volTitle: string,
    ch: NonNullable<typeof activeChapter>
  ): string => {
    const lines = [`# ${volTitle} — ${ch.title}`];
    if (ch.shortSummary) lines.push('', ch.shortSummary);
    for (const u of ch.units) {
      lines.push('', u.cleanText);
    }
    return lines.join('\n');
  };

  const handleCopyChapterText = async () => {
    if (!activeVolume || !activeChapter || activeChapter.units.length === 0) return;
    try {
      await navigator.clipboard.writeText(buildChapterMarkdown(activeVolume.title, activeChapter));
      setNoticeMsg(`متن فصل «${activeChapter.title}» در حافظه کپی شد.`);
    } catch {
      setNoticeMsg('امکان کپی خودکار متن در این مرورگر وجود ندارد.');
    }
  };

  const syncFileToScopedDriveIfConnected = async (params: {
    bucket: 'wordDocx' | 'pdfs';
    subFolderName?: string | null;
    fileName: string;
    mimeType: string;
    data: Blob | string | Uint8Array;
    description: string;
    tokenOverride?: string | null;
  }): Promise<string | null> => {
    const token = params.tokenOverride || workspaceAccessToken;
    if (!token) return null;
    try {
      const res = await autoSyncWorkspaceFileToDrive({
        accessToken: token,
        rootFolderId: driveRootFolderId,
        rootFolderName: driveRootFolderName,
        bucket: params.bucket,
        subFolderName: params.subFolderName,
        fileName: params.fileName,
        mimeType: params.mimeType,
        data: params.data,
        description: params.description,
      });
      return res.folderPath;
    } catch (err) {
      if (isWorkspaceAuthExpiredError(err)) {
        const refreshed = await onConnectWorkspace();
        if (refreshed) {
          const res = await autoSyncWorkspaceFileToDrive({
            accessToken: refreshed,
            rootFolderId: driveRootFolderId,
            rootFolderName: driveRootFolderName,
            bucket: params.bucket,
            subFolderName: params.subFolderName,
            fileName: params.fileName,
            mimeType: params.mimeType,
            data: params.data,
            description: params.description,
          });
          return res.folderPath;
        }
      }
      console.warn('[ReferenceLibrary] Auto-sync to Drive warning:', err);
      return null;
    }
  };

  const handleDownloadChapterMarkdown = async () => {
    if (!activeVolume || !activeChapter || activeChapter.units.length === 0) return;
    const md = buildChapterMarkdown(activeVolume.title, activeChapter);
    const blob = new Blob(['\uFEFF', md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = activeChapter.title.replace(/[^\u0600-\u06FFa-zA-Z0-9_-]+/g, '-').slice(0, 60);
    const fileName = `${safeName || 'chapter'}.md`;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);

    const drivePath = await syncFileToScopedDriveIfConnected({
      bucket: 'pdfs',
      subFolderName: 'فصول_Markdown',
      fileName,
      mimeType: MARKDOWN_MIME_TYPE,
      data: md,
      description: `فصل Markdown از ${activeVolume.title}: ${activeChapter.title}`,
    });

    setNoticeMsg(
      drivePath
        ? `فایل Markdown فصل «${activeChapter.title}» دانلود و در Google Drive (${drivePath}) ذخیره شد.`
        : `فایل Markdown فصل «${activeChapter.title}» دانلود شد.`
    );
  };

  const handleDownloadVolumeDocx = async () => {
    if (!activeVolume) return;
    setDocxBusy(true);
    setNoticeMsg(null);
    try {
      const { bytes, fileName } = await apiClient.downloadCollabVolumeDocx(activeVolume.id);
      const safeBytes = new Uint8Array(bytes.byteLength);
      safeBytes.set(bytes);
      const blob = new Blob([safeBytes.buffer], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      const drivePath = await syncFileToScopedDriveIfConnected({
        bucket: 'wordDocx',
        fileName,
        mimeType: DOCX_MIME_TYPE,
        data: bytes,
        description: `نسخه صفحه‌آرایی‌شده Word (.docx) — ${activeVolume.title}`,
      });

      setNoticeMsg(
        drivePath
          ? `نسخه Word (.docx) «${fileName}» آماده، دانلود و در Google Drive (${drivePath}) ذخیره/به‌روزرسانی شد.`
          : `نسخه Word (.docx) صفحه‌آرایی‌شده «${fileName}» آماده و دانلود شد.`
      );
    } catch (err) {
      setNoticeMsg(err instanceof Error ? err.message : 'خطا در تولید فایل Word (.docx).');
    } finally {
      setDocxBusy(false);
    }
  };

  const buildVolumeMarkdownForDoc = (vol: NonNullable<typeof activeVolume>): string => {
    const sections: string[] = [];
    if (vol.description) sections.push(vol.description);
    for (const ch of vol.chapters) {
      sections.push(`\n## ${ch.title}`);
      if (ch.shortSummary) sections.push(ch.shortSummary);
      if (ch.units.length === 0) {
        sections.push('(این فصل آماده دریافت مشارکت‌های تخصصی تیم است.)');
      } else {
        for (const u of ch.units) {
          sections.push(u.cleanText);
        }
      }
    }
    return sections.join('\n\n');
  };

  const handleSyncVolumeToGoogleDocs = async () => {
    if (!activeVolume) return;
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
    const isUpdate = Boolean(activeVolume.googleDoc?.googleDocId);

    onRequestWorkspaceConfirm({
      title: isUpdate
        ? 'به‌روزرسانی سند Google Docs این جلد مرجع'
        : 'ساخت سند Google Docs برای این جلد مرجع',
      description: isUpdate
        ? 'محتوای فعلی کتاب مرجع در سند Google Docs متصل به‌روزرسانی می‌شود تا اعضای تیم بتوانند آن را مطالعه و ویرایش کنند.'
        : 'یک سند راست‌چین فارسی در Google Docs برای این جلد ساخته شده و به کتابخانه مرجع متصل می‌شود.',
      actionLabel: isUpdate ? 'به‌روزرسانی Google Docs' : 'ساخت و اتصال Google Docs',
      details: [
        `جلد: ${activeVolume.title}`,
        `تعداد فصل‌ها: ${activeVolume.chapters.length} فصل`,
      ],
      onConfirm: async () => {
        setDocBusy(true);
        setNoticeMsg(null);
        try {
          const rootFolder = driveRootFolderId
            ? { id: driveRootFolderId }
            : await findOrCreateDriveFolder({
                accessToken: resolvedToken,
                folderName: driveRootFolderName,
              });
          const docsBucketFolder = await findOrCreateDriveFolder({
            accessToken: resolvedToken,
            folderName: CANONICAL_PROJECT_DRIVE_FOLDERS.googleDocs,
            parentId: rootFolder.id,
          });

          const unloadedChapters = activeVolume.chapters.filter((ch) => ch.unitsLoaded === false);
          let hydratedVolume = activeVolume;
          if (unloadedChapters.length > 0) {
            const loadedList = await Promise.all(
              unloadedChapters.map((ch) => apiClient.getCollabLibraryChapter(ch.id))
            );
            const loadedById = new Map(loadedList.map((item) => [item.chapterId, item]));
            hydratedVolume = {
              ...activeVolume,
              chapters: activeVolume.chapters.map((ch) => {
                const fetched = loadedById.get(ch.id);
                return fetched ? { ...ch, units: fetched.units, unitsLoaded: true } : ch;
              }),
            };
          }

          const synced = await syncReferenceVolumeToGoogleDoc({
            accessToken: resolvedToken,
            volumeTitle: hydratedVolume.title,
            markdownContent: buildVolumeMarkdownForDoc(hydratedVolume),
            existingDocId: hydratedVolume.googleDoc?.googleDocId,
            parentFolderId: docsBucketFolder.id,
          });
          await apiClient.linkCollabVolumeGoogleDoc(activeVolume.id, {
            googleDocId: synced.documentId,
            googleDocUrl: synced.documentUrl,
          });
          setNoticeMsg('سند Google Docs با موفقیت در پوشه استاندارد Google Drive همگام‌سازی و متصل شد.');
          await loadLibrary();
        } catch (err) {
          setNoticeMsg(err instanceof Error ? err.message : 'خطا در اتصال Google Docs.');
        } finally {
          setDocBusy(false);
        }
      },
    });
  };

  const handlePullEditsFromGoogleDocs = async () => {
    if (!activeVolume?.googleDoc?.googleDocId) return;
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
      title: 'دریافت آخرین ویرایش‌های تیم از Google Docs',
      description:
        'متن ویرایش‌شده از سند Google Docs خوانده شده و صرفاً تغییرات جدید (Delta-Merge) با ثبت تاریخچه نسخه (قابل Rollback) در کتاب مرجع ادغام می‌شوند.',
      actionLabel: 'دریافت و ادغام تغییرات',
      details: [`جلد: ${activeVolume.title}`],
      onConfirm: async () => {
        setDocBusy(true);
        setNoticeMsg(null);
        try {
          const text = await pullGoogleDocContentAsMarkdown({
            accessToken: resolvedToken,
            documentId: activeVolume.googleDoc!.googleDocId,
          });
          const res = await apiClient.linkCollabVolumeGoogleDoc(activeVolume.id, {
            googleDocId: activeVolume.googleDoc!.googleDocId,
            googleDocUrl: activeVolume.googleDoc!.googleDocUrl,
            pulledMarkdown: text,
          });
          const ms = res.mergeSummary;

          let syncedDocxName: string | null = null;
          try {
            const { bytes, fileName } = await apiClient.downloadCollabVolumeDocx(activeVolume.id);
            const drivePath = await syncFileToScopedDriveIfConnected({
              bucket: 'wordDocx',
              fileName,
              mimeType: DOCX_MIME_TYPE,
              data: bytes,
              description: `نسخه به‌روزرسانی‌شده پس از همگام‌سازی Google Docs — ${activeVolume.title}`,
              tokenOverride: resolvedToken,
            });
            if (drivePath) syncedDocxName = fileName;
          } catch (syncErr) {
            console.warn('[ReferenceLibrary] Post-pull docx auto-sync warning:', syncErr);
          }

          setNoticeMsg(
            ms
              ? `تغییرات Google Docs ادغام شد: ${ms.newUnitsCount} واحد جدید و ${ms.mergedUnitsCount} ادغام تکمیلی.${syncedDocxName ? ` فایل Word («${syncedDocxName}») نیز در Google Drive به‌روزرسانی شد.` : ''}`
              : `محتوای Google Docs بررسی شد.${syncedDocxName ? ` نسخه Word («${syncedDocxName}») در Google Drive هماهنگ شد.` : ''}`
          );
          await loadLibrary();
        } catch (err) {
          setNoticeMsg(err instanceof Error ? err.message : 'خطا در دریافت از Google Docs.');
        } finally {
          setDocBusy(false);
        }
      },
    });
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVolume || !activeChapter || commentBody.trim().length < 3) return;
    setPostingComment(true);
    try {
      const res = await apiClient.addCollabChapterComment(activeChapter.id, {
        volumeId: activeVolume.id,
        commentType,
        body: commentBody.trim(),
      });
      setComments((prev) => [res.comment, ...prev]);
      setCommentBody('');
    } catch (err) {
      setNoticeMsg(err instanceof Error ? err.message : 'خطا در ثبت یادداشت.');
    } finally {
      setPostingComment(false);
    }
  };

  const handleResolveComment = async (commentId: string) => {
    try {
      const res = await apiClient.resolveCollabChapterComment(commentId);
      setComments((prev) => prev.map((c) => (c.id === commentId ? res.comment : c)));
    } catch (err) {
      setNoticeMsg(err instanceof Error ? err.message : 'خطا در بستن یادداشت.');
    }
  };

  const handleOwnerRollback = (ingestBatchId: string, sourceFileName: string) => {
    onRequestWorkspaceConfirm({
      title: 'بازگردانی (Rollback) تغییرات این دسته پردازش',
      description: `آیا مطمئن هستید که می‌خواهید تمام تغییرات اضافه‌شده از منبع «${sourceFileName}» را به حالت قبل بازگردانید؟`,
      actionLabel: 'اجرای Rollback',
      details: [`شناسه دسته: ${ingestBatchId}`],
      onConfirm: async () => {
        try {
          const res = await apiClient.rollbackCollabBatch(ingestBatchId);
          const deleted = res.deletedUnits ?? res.deletedCount ?? 0;
          const reverted = res.revertedUnits ?? res.revertedCount ?? 0;

          let syncedDocxName: string | null = null;
          if (workspaceAccessToken && activeVolume) {
            try {
              const { bytes, fileName } = await apiClient.downloadCollabVolumeDocx(activeVolume.id);
              const drivePath = await syncFileToScopedDriveIfConnected({
                bucket: 'wordDocx',
                fileName,
                mimeType: DOCX_MIME_TYPE,
                data: bytes,
                description: `به‌روزرسانی خودکار پس از Rollback در ${activeVolume.title}`,
              });
              if (drivePath) syncedDocxName = fileName;
            } catch (syncErr) {
              console.warn('[ReferenceLibrary] Post-rollback docx auto-sync warning:', syncErr);
            }
          }

          setNoticeMsg(
            `بازگردانی انجام شد: ${deleted} واحد حذف و ${reverted} واحد به نسخه قبلی برگشت.${syncedDocxName ? ` فایل Word («${syncedDocxName}») در Google Drive به‌روزرسانی شد.` : ''}`
          );
          await loadLibrary();
        } catch (err) {
          setNoticeMsg(err instanceof Error ? err.message : 'خطا در بازگردانی تغییرات.');
        }
      },
    });
  };

  const openMetadataSection = (tab: ChapterMetadataTabId) => {
    setMetadataTab(tab);
    setMetadataExpanded(true);
    window.setTimeout(() => {
      document.getElementById('chapter-secondary-metadata')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 50);
  };

  // Filtered volumes & chapters for the unified book tree search
  const filteredVolumesTree = useMemo(() => {
    const volumes = data?.volumes || [];
    const q = chapterSearchQuery.trim().toLowerCase();
    if (!q) {
      return volumes.map((vol) => ({
        vol,
        chapters: vol.chapters,
        forceExpanded: Boolean(expandedVolumeIds[vol.id] ?? (activeVolume?.id === vol.id)),
      }));
    }
    return volumes
      .map((vol) => {
        const volMatch =
          vol.title.toLowerCase().includes(q) ||
          (vol.domainLabelFa || '').toLowerCase().includes(q);
        const matchingChapters = volMatch
          ? vol.chapters
          : vol.chapters.filter(
              (ch) =>
                ch.title.toLowerCase().includes(q) ||
                (ch.shortSummary || '').toLowerCase().includes(q)
            );
        return {
          vol,
          chapters: matchingChapters,
          forceExpanded: true,
        };
      })
      .filter((entry) => entry.chapters.length > 0);
  }, [data?.volumes, chapterSearchQuery, expandedVolumeIds, activeVolume?.id]);

  const typographyVars = useMemo(() => getReaderTypographyVars(readerPrefs), [readerPrefs]);
  const canvasSurfaces = useMemo(() => getReaderCanvasSurfaceClasses(readerPrefs), [readerPrefs]);

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-12 text-sm text-[#5A544C] dark:text-[#A8B3C5]">
        <Loader2 className="ml-2 h-5 w-5 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
        در حال بارگذاری مجموعه کتاب‌های مرجع خودرو...
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="rounded-2xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] p-6 text-sm text-[#8C2D2D] dark:text-[#FCA5A5]">
        {errorMsg}
      </div>
    );
  }

  const renderVolumeTreeBody = () => (
    <div className="flex h-full flex-col">
      {/* Unified Search */}
      <div className="p-3 border-b border-[#EFEAE0] dark:border-[#222D3D]">
        <div className="relative">
          <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C8375] dark:text-[#7D8A9E]" />
          <input
            type="text"
            data-testid="sidebar-chapter-search"
            value={chapterSearchQuery}
            onChange={(e) => setChapterSearchQuery(e.target.value)}
            placeholder="جستجو در ۱۰ جلد و فصول..."
            className="w-full rounded-xl border border-[#DDD7CB] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] py-2 pr-8 pl-8 text-xs text-[#1A1816] dark:text-[#E8ECF2] placeholder:text-[#8C8375] dark:placeholder:text-[#7D8A9E] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
          />
          {chapterSearchQuery && (
            <button
              type="button"
              onClick={() => setChapterSearchQuery('')}
              aria-label="پاک کردن جستجوی فصول"
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#8C8375] hover:text-[#1A1816] dark:hover:text-[#E8ECF2] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Tree Navigation of 10 Volumes */}
      <nav
        aria-label="فهرست کتاب‌ها و فصل‌های مرجع"
        className="flex-1 overflow-y-auto p-2.5 space-y-1"
      >
        {filteredVolumesTree.map(({ vol, chapters, forceExpanded }) => {
          const isVolActive = activeVolume?.id === vol.id;
          const isExpanded = forceExpanded;
          return (
            <div key={vol.id} className="rounded-xl">
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => {
                  const nextOpen = !isExpanded;
                  setExpandedVolumeIds((prev) => ({ ...prev, [vol.id]: nextOpen }));
                  if (!isVolActive) {
                    setSelectedVolumeId(vol.id);
                    setSelectedChapterId(vol.chapters[0]?.id || null);
                    setMigrationBanner(null);
                    setShowDocEmbed(false);
                  }
                }}
                className={`flex w-full items-start justify-between gap-2 rounded-xl px-3 py-2.5 text-right transition-colors cursor-pointer ${
                  isVolActive
                    ? 'bg-[#F3F6FA] dark:bg-[#152030] text-[#1E3A5F] dark:text-[#7EB3F5]'
                    : 'text-[#292524] dark:text-[#DCE3EE] hover:bg-[#F5F2EB] dark:hover:bg-[#1B2432]'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-xs font-bold leading-5">{vol.title}</div>
                  <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                    {vol.chapters.length.toLocaleString('fa-IR')} فصل · {vol.wordCount.toLocaleString('fa-IR')} کلمه
                  </div>
                </div>
                {isExpanded ? (
                  <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-[#6B645B] dark:text-[#8E9BB0]" />
                ) : (
                  <ChevronLeft className="mt-0.5 h-4 w-4 shrink-0 text-[#6B645B] dark:text-[#8E9BB0]" />
                )}
              </button>

              {isExpanded && chapters.length > 0 && (
                <ul className="mt-1 mr-3 border-r border-[#E6E0D5] dark:border-[#243247] pr-2.5 space-y-0.5">
                  {chapters.map((ch) => {
                    const origIdx = vol.chapters.findIndex((item) => item.id === ch.id);
                    const chActive = activeVolume?.id === vol.id && activeChapter?.id === ch.id;
                    return (
                      <li key={ch.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectChapter(vol.id, ch.id)}
                          className={`flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-[12px] transition-colors cursor-pointer ${
                            chActive
                              ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] font-bold text-white'
                              : 'text-[#4A453F] dark:text-[#B8C4D6] hover:bg-[#F3EFE6] dark:hover:bg-[#1E293B]'
                          }`}
                        >
                          <span className="line-clamp-2 leading-5">
                            {(origIdx + 1).toLocaleString('fa-IR')}. {ch.title}
                          </span>
                          <span
                            className={`mt-0.5 shrink-0 text-[10.5px] tabular-nums ${
                              chActive ? 'text-white/80' : 'text-[#8C8375] dark:text-[#7D8A9E]'
                            }`}
                          >
                            {ch.unitsCount.toLocaleString('fa-IR')}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}

        {filteredVolumesTree.length === 0 && (
          <p className="p-4 text-center text-xs text-[#6B645B] dark:text-[#8E9BB0]">
            فصلی با این عبارت یافت نشد.
          </p>
        )}
      </nav>
    </div>
  );

  return (
    <div className="space-y-4" dir="rtl">
      {/* Compact Single Reading Control Bar (hidden in Focus / Zen Mode) */}
      {!focusMode && (
        <div
          data-testid="reader-control-bar"
          className="flex flex-col gap-2 rounded-2xl border border-[#E4DFD4] dark:border-[#243247] bg-white dark:bg-[#161D27] p-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4 sm:py-2.5"
        >
          {/* Right cluster: Book & TOC Drawer triggers + Engineering Tools */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Mobile Book/Chapters Sheet Trigger */}
            <button
              type="button"
              data-testid="mobile-chapters-drawer-btn"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex flex-1 lg:hidden items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#1E3A5F]/25 dark:border-[#4F8FEA]/35 bg-[#F3F6FA] dark:bg-[#152030] px-3 py-2 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] cursor-pointer"
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>فهرست ۱۰ جلد و فصول</span>
            </button>

            {/* Desktop Sidebar Collapse Toggle */}
            <button
              type="button"
              data-testid="desktop-sidebar-toggle-btn"
              onClick={() => setDesktopSidebarOpen((v) => !v)}
              className="hidden lg:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] cursor-pointer"
            >
              {desktopSidebarOpen ? (
                <>
                  <PanelRightClose className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                  <span>بستن فهرست جلدها</span>
                </>
              ) : (
                <>
                  <PanelRightOpen className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                  <span>فهرست ۱۰ جلد ({data?.volumes.length || 0})</span>
                </>
              )}
            </button>

            {/* Engineering Tools & Interactive References Trigger */}
            <button
              type="button"
              data-testid="engineering-tools-toggle"
              onClick={() => setToolsPanelOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-2 sm:px-3 text-[11.5px] sm:text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] cursor-pointer"
            >
              <Wrench className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">ابزارهای مهندسی و مراجع تعاملی</span>
              <span className="sm:hidden">ابزارهای مهندسی</span>
            </button>
          </div>

          {/* Left cluster: Export & Docs Dropdown, Info/PDFs, Aa Typography, Focus Mode */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:justify-end sm:gap-2">
            {/* Export & Google Docs Unified Dropdown */}
            {activeVolume && (
              <div ref={exportMenuRef} className="relative">
                <button
                  type="button"
                  data-testid="export-docs-menu-btn"
                  aria-expanded={exportMenuOpen}
                  onClick={() => setExportMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-2 sm:px-3 text-[11.5px] sm:text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                  <span className="hidden sm:inline">خروجی و Google Docs</span>
                  <span className="sm:hidden">خروجی و Docs</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#6B645B] dark:text-[#8E9BB0]" />
                </button>

                {exportMenuOpen && (
                  <div
                    role="menu"
                    data-testid="export-docs-menu"
                    className="absolute left-0 top-full z-30 mt-1.5 w-64 rounded-2xl border border-[#DED8CC] dark:border-[#2C3B50] bg-white dark:bg-[#161D27] p-1.5 shadow-xl space-y-0.5"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="download-volume-docx-btn"
                      disabled={docxBusy}
                      onClick={() => {
                        setExportMenuOpen(false);
                        void handleDownloadVolumeDocx();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-right text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F3F6FA] dark:hover:bg-[#1F314A] disabled:opacity-60 cursor-pointer"
                    >
                      {docxBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                      ) : (
                        <Download className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>دانلود نسخه Word (.docx) جلد</span>
                    </button>

                    {activeChapter && activeChapter.units.length > 0 && (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setExportMenuOpen(false);
                            void handleCopyChapterText();
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-right text-xs font-medium text-[#292524] dark:text-[#DCE3EE] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5 shrink-0 text-[#6B645B] dark:text-[#8E9BB0]" />
                          <span>کپی متن همین فصل</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setExportMenuOpen(false);
                            void handleDownloadChapterMarkdown();
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-right text-xs font-medium text-[#292524] dark:text-[#DCE3EE] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5 shrink-0 text-[#6B645B] dark:text-[#8E9BB0]" />
                          <span>دانلود فصل (.md)</span>
                        </button>
                      </>
                    )}

                    {data?.canUseDocs && (
                      <>
                        <div className="my-1 border-t border-[#EFEAE0] dark:border-[#222D3D]" />
                        <button
                          type="button"
                          role="menuitem"
                          disabled={docBusy}
                          onClick={() => {
                            setExportMenuOpen(false);
                            void handleSyncVolumeToGoogleDocs();
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-right text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F3F6FA] dark:hover:bg-[#1F314A] disabled:opacity-60 cursor-pointer"
                        >
                          {docBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                          ) : (
                            <FileText className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>
                            {activeVolume.googleDoc
                              ? 'به‌روزرسانی Google Docs'
                              : 'ساخت / اتصال Google Docs'}
                          </span>
                        </button>

                        {activeVolume.googleDoc && (
                          <>
                            <a
                              href={activeVolume.googleDoc.googleDocUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setExportMenuOpen(false)}
                              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-right text-xs font-medium text-[#292524] dark:text-[#DCE3EE] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E]"
                            >
                              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#6B645B] dark:text-[#8E9BB0]" />
                              <span>باز کردن و ویرایش در Docs</span>
                            </a>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setExportMenuOpen(false);
                                setShowDocEmbed((v) => !v);
                              }}
                              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-right text-xs font-medium text-[#292524] dark:text-[#DCE3EE] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5 shrink-0 text-[#6B645B] dark:text-[#8E9BB0]" />
                              <span>{showDocEmbed ? 'بستن نمای Docs' : 'نمایش Docs درون اپ'}</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              disabled={docBusy}
                              onClick={() => {
                                setExportMenuOpen(false);
                                void handlePullEditsFromGoogleDocs();
                              }}
                              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-right text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F3F6FA] dark:hover:bg-[#1F314A] disabled:opacity-60 cursor-pointer"
                            >
                              <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                              <span>دریافت ویرایش‌ها از Docs</span>
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Quick Info & PDFs jump */}
            <button
              type="button"
              data-testid="open-chapter-pdfs-btn"
              onClick={() => openMetadataSection('pdfs')}
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-2 sm:px-3 text-[11.5px] sm:text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] cursor-pointer"
            >
              <Info className="h-3.5 w-3.5 shrink-0 text-[#6B645B] dark:text-[#8E9BB0]" />
              <span className="hidden sm:inline">اطلاعات و PDFها</span>
              <span className="sm:hidden">PDFها</span>
            </button>

            {/* Typography Settings (Aa) */}
            <div className="relative">
              <button
                type="button"
                data-testid="reader-settings-btn"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border px-2.5 py-2 sm:px-3 text-xs font-bold transition cursor-pointer ${
                  settingsOpen
                    ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                    : 'border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#1A1816] dark:text-[#E8ECF2] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA]'
                }`}
              >
                <span className="font-mono text-xs font-extrabold">Aa</span>
                <span className="hidden sm:inline">تنظیمات مطالعه</span>
              </button>

              <ReaderSettingsPopover
                open={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                preferences={readerPrefs}
                onChangePreferences={handleUpdateReaderPrefs}
                focusMode={focusMode}
                onToggleFocusMode={() => setFocusMode((v) => !v)}
              />
            </div>

            {/* Focus / Zen Mode Toggle */}
            <button
              type="button"
              data-testid="focus-mode-toggle-btn"
              onClick={() => setFocusMode(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[#1E3A5F]/25 dark:border-[#4F8FEA]/35 bg-[#F3F6FA] dark:bg-[#152030] px-2.5 py-2 sm:px-3 text-[11.5px] sm:text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1E2E45] cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">حالت مطالعه متمرکز</span>
              <span className="md:hidden">تمرکز</span>
            </button>
          </div>
        </div>
      )}

      {noticeMsg && !focusMode && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C9D8E8] dark:border-[#2A3F5C] bg-[#F3F7FB] dark:bg-[#152030] px-4 py-2.5 text-xs font-medium text-[#1E3A5F] dark:text-[#7EB3F5]">
          <span>{noticeMsg}</span>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            aria-label="بستن پیام"
            className="rounded p-1 hover:bg-[#E1EBF5] dark:hover:bg-[#1F314A] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {migrationBanner && !focusMode && (
        <div
          data-testid="chapter-redirect-banner"
          role="status"
          className="rounded-xl border border-[#D4DFEC] dark:border-[#2A3F5C] bg-[#F5F8FC] dark:bg-[#152030] p-4 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                <Link2 className="h-4 w-4 shrink-0" />
                <span>هدایت خودکار بر اساس ماتریس یکپارچه‌سازی ۱۰ جلدی:</span>
              </div>
              <p className="text-[#292524] dark:text-[#DCE3EE] leading-6">
                مبحث <strong className="font-bold">{migrationBanner.sourceTitleFa}</strong>{' '}
                (<code className="font-mono text-[11px]" dir="ltr">{migrationBanner.legacyChapterId}</code>)
                به خانه اصلی جدید{' '}
                <strong className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  {migrationBanner.targetTitleFa}
                </strong>{' '}
                منتقل شد. {migrationBanner.reasonFa}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMigrationBanner(null)}
              aria-label="بستن اعلان انتقال فصل"
              className="rounded-lg p-1 text-[#6B645B] dark:text-[#8E9BB0] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {migrationBanner.secondaryTargets && migrationBanner.secondaryTargets.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#D8E2EE] dark:border-[#263142] pt-2.5">
              <span className="text-[11px] font-bold text-[#5A544C] dark:text-[#A8B3C5]">
                بخش‌های تفکیک‌شده دیگر همین فصل مبدأ:
              </span>
              {migrationBanner.secondaryTargets.map((sec) => (
                <button
                  key={`${sec.volumeId}-${sec.chapterId}-${sec.anchorId || ''}`}
                  type="button"
                  onClick={() =>
                    handleNavigateCrossReference(sec.volumeId, sec.chapterId, sec.anchorId)
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#1E3A5F]/25 dark:border-[#7EB3F5]/30 bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
                >
                  <span>↗ {sec.labelFa}</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Optional Embedded Google Doc Viewer */}
      {showDocEmbed && activeVolume?.googleDoc && !focusMode && (
        <div className="overflow-hidden rounded-2xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27]">
          <div className="flex items-center justify-between bg-[#FAF9F6] dark:bg-[#0D1117] px-4 py-2.5 text-xs text-[#4A453F] dark:text-[#B8C4D6]">
            <span>نمایش زنده Google Docs: {activeVolume.title}</span>
            <button
              type="button"
              onClick={() => setShowDocEmbed(false)}
              className="rounded p-1 hover:bg-[#EAE4D9] dark:hover:bg-[#232E3E] cursor-pointer"
              aria-label="بستن نمایش Google Docs"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <iframe
            src={`https://docs.google.com/document/d/${encodeURIComponent(activeVolume.googleDoc.googleDocId)}/preview`}
            title={activeVolume.title}
            className="h-[460px] w-full bg-white dark:bg-[#161D27]"
          />
        </div>
      )}

      {/* 3-Part Reading Workspace: Books Tree (Desktop) | Editorial Canvas | On-This-Page TOC */}
      <div className="flex items-start gap-6">
        {/* Part 1: Desktop Collapsible Volumes & Chapters Tree Sidebar */}
        {!focusMode && desktopSidebarOpen && (
          <aside
            data-testid="desktop-books-sidebar"
            className="hidden lg:block sticky top-[72px] w-[285px] xl:w-[300px] shrink-0 max-h-[calc(100vh-84px)] overflow-hidden rounded-2xl border border-[#E4DFD4] dark:border-[#243247] bg-white dark:bg-[#161D27]"
          >
            {renderVolumeTreeBody()}
          </aside>
        )}

        {/* Part 2: Centered Editorial Reading Canvas */}
        <main className="min-w-0 flex-1">
          {activeVolume && activeChapter ? (
            <div
              ref={chapterReaderRef}
              style={typographyVars as React.CSSProperties}
              data-testid="editorial-reading-canvas"
              className={`editorial-reading-canvas mx-auto rounded-2xl border transition-colors ${
                focusMode ? 'max-w-[74ch]' : 'max-w-[78ch]'
              } ${canvasSurfaces.paperClass}`}
            >
              {/* Sticky Reading Progress Bar (docked accurately under shell header without collision) */}
              <div
                className={`sticky top-[50px] sm:top-[57px] z-20 rounded-t-2xl border-b px-4 py-2 sm:px-6 shadow-xs ${canvasSurfaces.stickyBarClass}`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                  <span className="truncate font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    {activeChapter.title}
                  </span>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="tabular-nums">
                      پیشرفت:{' '}
                      <span className="font-mono font-semibold">{readingProgressPct}%</span>
                    </span>
                    {focusMode && (
                      <button
                        type="button"
                        data-testid="exit-focus-mode-btn"
                        onClick={() => setFocusMode(false)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#1E3A5F]/30 dark:border-[#4F8FEA]/40 bg-[#F3F6FA] dark:bg-[#152030] px-2.5 py-1 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
                      >
                        <Minimize2 className="h-3 w-3" />
                        <span>خروج از حالت تمرکز</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#EFEAE0] dark:bg-[#1F2937]">
                  <div
                    className="h-full rounded-full bg-[#1E3A5F] dark:bg-[#2B5B9E] transition-all duration-150"
                    style={{ width: `${readingProgressPct}%` }}
                  />
                </div>
              </div>

              {/* Inner Reading Column */}
              <div className="px-4 py-6 sm:px-8 sm:py-8">
                {/* Editorial Chapter Masthead */}
                <header className="mb-6 border-b border-[#EAE4D9] dark:border-[#243247] pb-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                    <span className="font-semibold">
                      {activeVolume.title}
                      {' · '}
                      <span className="tabular-nums">
                        فصل {(adjacentChapters.currentIndexInVolume + 1).toLocaleString('fa-IR')} از{' '}
                        {adjacentChapters.totalInVolume.toLocaleString('fa-IR')}
                      </span>
                    </span>

                    {/* Mobile/Tablet Quick On-This-Page TOC Dropdown */}
                    {chapterHeadings.length > 0 && !focusMode && (
                      <div className="relative xl:hidden">
                        <button
                          type="button"
                          data-testid="mobile-toc-toggle-btn"
                          onClick={() => setMobileTocOpen((v) => !v)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] cursor-pointer"
                        >
                          <ListTree className="h-3.5 w-3.5" />
                          <span>سرفصل‌های این فصل ({chapterHeadings.length.toLocaleString('fa-IR')})</span>
                        </button>

                        {mobileTocOpen && (
                          <div className="absolute left-0 top-full z-30 mt-1.5 max-h-72 w-72 overflow-y-auto rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] p-2 shadow-xl space-y-0.5">
                            {chapterHeadings.map((hd) => (
                              <button
                                key={hd.id}
                                type="button"
                                onClick={() => handleJumpToHeading(hd.id)}
                                className={`block w-full rounded-lg px-2.5 py-1.5 text-right text-xs transition hover:bg-[#F3F6FA] dark:hover:bg-[#1F314A] cursor-pointer ${
                                  hd.level === 2
                                    ? 'font-bold text-[#1E3A5F] dark:text-[#7EB3F5]'
                                    : hd.level === 3
                                      ? 'pr-4 font-semibold text-[#292524] dark:text-[#DCE3EE]'
                                      : 'pr-7 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]'
                                }`}
                              >
                                {hd.text}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <h1 className="text-xl sm:text-2xl font-extrabold leading-snug text-[#1A1816] dark:text-[#E8ECF2]">
                    {activeChapter.title}
                  </h1>

                  {activeChapter.shortSummary && (
                    <p className="text-sm leading-7 text-[#5A544C] dark:text-[#A8B3C5]">
                      {activeChapter.shortSummary}
                    </p>
                  )}
                </header>

                {/* Contextual Interactive Widgets for Specific Chapters */}
                <div className="space-y-4 mb-6 empty:hidden">
                  {activeVolume.id === VOL_05_ADVANCED_REMAP_WINOLS_ID &&
                    matchesChapterOrOrigin(activeChapter, CH_NB5_WINOLS_8ZONES_TORQUE_ID) && (
                      <WinolsIgnition8ZonesWidget
                        onJumpToAnchor={(anchorId) => {
                          setHighlightedAnchorId(null);
                          window.setTimeout(() => setHighlightedAnchorId(anchorId), 40);
                        }}
                      />
                    )}

                  {matchesChapterOrOrigin(activeChapter, CH_S4_VISUAL_DIAGNOSIS_ID) && (
                    <Session4VisualDiagnosisWidget
                      onJumpToChapterAnchor={handleNavigateCrossReference}
                      onJumpToLocalAnchor={(anchorId) => {
                        setHighlightedAnchorId(null);
                        window.setTimeout(() => setHighlightedAnchorId(anchorId), 40);
                      }}
                    />
                  )}
                  {matchesChapterOrOrigin(activeChapter, CH_S4_SAGEM_VALEO_FAMILY_ID) && (
                    <Session4CtsJumperWidget />
                  )}
                  {matchesChapterOrOrigin(activeChapter, CH_S4_GEN1_CNG_MASTER_SLAVE_ID) && (
                    <Session4CngTopologyWidget />
                  )}
                  {matchesChapterOrOrigin(activeChapter, CH_S4_EVOLUTION_4PHASES_ID) && (
                    <Session4EvolutionTimelineWidget
                      onJumpToChapterAnchor={handleNavigateCrossReference}
                      onJumpToLocalAnchor={(anchorId) => {
                        const resolved = resolveWithMap(
                          activeVolume.id,
                          CH_S4_EVOLUTION_4PHASES_ID,
                          anchorId
                        );
                        if (resolved.targetChapterId && resolved.targetChapterId !== activeChapter.id) {
                          handleNavigateCrossReference(
                            resolved.targetVolumeId,
                            resolved.targetChapterId,
                            resolved.targetAnchorId
                          );
                          return;
                        }
                        setHighlightedAnchorId(null);
                        window.setTimeout(() => setHighlightedAnchorId(anchorId), 40);
                      }}
                    />
                  )}

                  {(matchesChapterOrOrigin(activeChapter, CH_S5B_TNM_KIT_ME744_7ZONES_ID) ||
                    matchesChapterOrOrigin(activeChapter, CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID) ||
                    matchesChapterOrOrigin(activeChapter, CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID)) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/25 px-4 py-2.5 text-xs">
                      <span className="font-bold text-indigo-950 dark:text-indigo-200">
                        ابزار محاسباتی مرتبط با این فصل: ماشین‌حساب معکوس دیاگ ← هگز و حلگر درونیابی Bilinear 2D
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setWorkshopDrawerTab('diag_reverse');
                          setWorkshopDrawerOpen(true);
                        }}
                        className="rounded-lg bg-indigo-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-800 cursor-pointer"
                      >
                        باز کردن حلگر معکوس و Bilinear
                      </button>
                    </div>
                  )}

                  {(matchesChapterOrOrigin(activeChapter, CH_S5B_POST_REMAP_CRISIS_ID) ||
                    matchesChapterOrOrigin(
                      activeChapter,
                      VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY
                    )) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/25 px-4 py-2.5 text-xs">
                      <span className="font-bold text-rose-950 dark:text-rose-200">
                        جعبه ابزار بالینی بحران پس از ریمپ و ریکاوری بریک: تریاژ Boot Mode، جدول Idle 2×2، تایمر ۳ دقیقه و اطلس شمع
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setWorkshopDrawerTab('post_remap_crisis');
                          setWorkshopDrawerOpen(true);
                        }}
                        className="rounded-lg bg-rose-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-800 cursor-pointer"
                      >
                        باز کردن جادوگر بحران و ریکاوری
                      </button>
                    </div>
                  )}
                </div>

                {/* Main Book Prose Flow */}
                {activeChapter.unitsLoaded === false || loadingChapterId === activeChapter.id ? (
                  chapterLoadError ? (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 p-6 text-center text-sm text-rose-800 dark:text-rose-200 space-y-3">
                      <p>{chapterLoadError}</p>
                      <button
                        type="button"
                        onClick={() => void loadChapterContentOnDemand(activeChapter.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] cursor-pointer"
                      >
                        تلاش مجدد بارگذاری فصل
                      </button>
                    </div>
                  ) : (
                    <div
                      data-testid="chapter-content-loading"
                      className="rounded-xl border border-[#E4DFD4] dark:border-[#243247] bg-[#FAF9F6] dark:bg-[#0D1117] p-8 space-y-4"
                    >
                      <div className="flex items-center justify-center gap-2 text-sm font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>در حال بارگذاری محتوای فصل «{activeChapter.title}»...</span>
                      </div>
                      <div className="space-y-2.5 animate-pulse">
                        <div className="h-3.5 w-3/4 rounded bg-[#E7E2D7] dark:bg-[#1F2A3A]" />
                        <div className="h-3.5 w-full rounded bg-[#E7E2D7] dark:bg-[#1F2A3A]" />
                        <div className="h-3.5 w-5/6 rounded bg-[#E7E2D7] dark:bg-[#1F2A3A]" />
                      </div>
                    </div>
                  )
                ) : activeChapter.units.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-8 text-center text-sm text-[#6B645B] dark:text-[#8E9BB0]">
                    این فصل هنوز از صفر ایجاد شده و آماده دریافت اولین مشارکت‌های تخصصی تیم است.
                    با آپلود فایل‌های متنی، PDF، صوتی یا WinOLS مرتبط، محتوای این فصل به‌صورت خودکار
                    رشد می‌کند.
                  </div>
                ) : (
                  <div className="divide-y divide-[#ECE7DC] dark:divide-[#222D3D]">
                    {activeChapter.units.map((unit) => {
                      const meta = (unit.technicalMetadataJson || {}) as Record<string, unknown>;
                      const contributor = String(
                        meta.contributorDisplayName || meta.contributorEmail || 'تیم مرجع'
                      );
                      const srcFile = String(meta.sourceFileName || '');
                      const continuedFrom =
                        typeof meta.continuedFrom === 'string' ? meta.continuedFrom : null;
                      const continuesTo =
                        typeof meta.continuesTo === 'string' ? meta.continuesTo : null;
                      const isGlossary = Boolean(meta.isGlossaryChapter);
                      const figureAssets = Array.isArray(meta.figureAssets)
                        ? (meta.figureAssets as EncyclopediaFigureAsset[])
                        : [];
                      const calibrationComparisons = Array.isArray(meta.calibrationComparisons)
                        ? (meta.calibrationComparisons as CalibrationComparisonPair[])
                        : [];
                      const crossRefs = Array.isArray(meta.crossReferences)
                        ? (meta.crossReferences as Array<{
                            targetVolumeId: string;
                            targetChapterId?: string;
                            targetAnchorId?: string;
                            targetTitleFa?: string;
                            targetLabelFa?: string;
                            labelFa?: string;
                            descriptionFa?: string;
                            reasonFa?: string;
                            relationFa?: string;
                          }>)
                        : [];

                      return (
                        <article
                          key={unit.id}
                          className="py-5 first:pt-0 last:pb-0"
                        >
                          {Boolean(continuedFrom || continuesTo) && (
                            <div className="mb-3 flex items-center justify-between gap-2 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                              <div>
                                {continuedFrom && (
                                  <span
                                    title={continuedFrom}
                                    className="inline-flex items-center gap-1"
                                  >
                                    <ArrowRight className="h-3 w-3" />
                                    ادامه از بخش قبلی
                                  </span>
                                )}
                              </div>
                              <div>
                                {continuesTo && (
                                  <span
                                    title={continuesTo}
                                    className="inline-flex items-center gap-1"
                                  >
                                    ادامه در بخش بعدی
                                    <ArrowLeft className="h-3 w-3" />
                                  </span>
                                )}
                              </div>
                            </div>
                          )}

                          {(() => {
                            const unembeddedFigures = figureAssets.filter(
                              (fig) =>
                                !fig.src ||
                                !activeChapter.units.some((u) => u.cleanText.includes(fig.src!))
                            );
                            if (unembeddedFigures.length === 0) return null;
                            return (
                              <div className="mb-4 space-y-3">
                                {unembeddedFigures.map((fig, fIdx) => (
                                  <TechnicalFigureCard
                                    key={fig.id || `${unit.id}-fig-${fIdx}`}
                                    figure={fig}
                                    onZoom={(selected) => setLightboxFigure(selected)}
                                  />
                                ))}
                              </div>
                            );
                          })()}

                          {isGlossary ? (
                            <GlossarySearchPanel
                              markdownSource={unit.cleanText}
                              onNavigateToChapter={(volId, chId) =>
                                handleNavigateCrossReference(volId, chId)
                              }
                            />
                          ) : (
                            <MasterUnitRichRenderer
                              content={unit.cleanText}
                              tocIdPrefix={`toc-${unit.id}`}
                              onImageClick={(fig) => {
                                const matched = activeChapter.units
                                  .flatMap((u) => {
                                    const m = (u.technicalMetadataJson || {}) as Record<string, unknown>;
                                    return Array.isArray(m.figureAssets)
                                      ? (m.figureAssets as EncyclopediaFigureAsset[])
                                      : [];
                                  })
                                  .find((fa) => fa.src === fig.src);
                                setLightboxFigure(
                                  matched ?? {
                                    id: fig.src,
                                    src: fig.src,
                                    altFa: fig.altFa || fig.captionFa,
                                    captionFa: fig.captionFa,
                                    figureCode:
                                      fig.captionFa.match(/شکل\s*[^:：]+/)?.[0]?.trim() || 'FIG',
                                    aspectRatio: '16:9',
                                  }
                                );
                              }}
                              tableRowAnchors={
                                Array.isArray(meta.tableRowAnchors)
                                  ? (meta.tableRowAnchors as string[])
                                  : undefined
                              }
                              anchorIds={
                                Array.isArray(meta.anchorIds)
                                  ? (meta.anchorIds as string[])
                                  : undefined
                              }
                              redLinesAnchorId={
                                typeof meta.redLinesAnchorId === 'string'
                                  ? meta.redLinesAnchorId
                                  : undefined
                              }
                              highlightedAnchorId={highlightedAnchorId}
                              enableWinolsWidget={
                                matchesChapterOrOrigin(activeChapter, CH_NB5_WINOLS_8ZONES_TORQUE_ID)
                                  ? false
                                  : undefined
                              }
                              enableSession4Widgets={
                                matchesChapterOrOrigin(activeChapter, CH_S4_VISUAL_DIAGNOSIS_ID) ||
                                matchesChapterOrOrigin(activeChapter, CH_S4_SAGEM_VALEO_FAMILY_ID) ||
                                matchesChapterOrOrigin(activeChapter, CH_S4_GEN1_CNG_MASTER_SLAVE_ID) ||
                                matchesChapterOrOrigin(activeChapter, CH_S4_EVOLUTION_4PHASES_ID)
                                  ? false
                                  : undefined
                              }
                            />
                          )}

                          {calibrationComparisons.length > 0 && (
                            <div className="mt-5 space-y-4" data-testid="calibration-comparison-atlas">
                              {calibrationComparisons.map((pair) => (
                                <CalibrationBeforeAfterCard
                                  key={pair.id}
                                  pair={pair}
                                  onZoom={(selected) => setLightboxFigure(selected)}
                                />
                              ))}
                            </div>
                          )}

                          {Array.isArray(meta.visualPayloads) && meta.visualPayloads.length > 0 && (
                            <div className="mt-5 space-y-4">
                              <Suspense
                                fallback={
                                  <div className="flex items-center justify-center rounded-xl border border-[#E4DFD4] dark:border-[#243247] p-4 text-xs text-[#6B645B]">
                                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                                    در حال بارگذاری نمودار تخصصی...
                                  </div>
                                }
                              >
                                {(meta.visualPayloads as VisualRenderPayload[]).map((vp, vIdx) => (
                                  <AdaptiveVisualRenderer key={vIdx} payload={vp} />
                                ))}
                              </Suspense>
                            </div>
                          )}

                          {crossRefs.length > 0 && (
                            <div className="mt-4 flex flex-wrap items-center gap-2 pt-2 text-xs">
                              <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                                ارجاع متقابل دانشنامه‌ای:
                              </span>
                              {crossRefs.map((ref, rIdx) => {
                                const label =
                                  ref.labelFa ||
                                  ref.targetLabelFa ||
                                  ref.targetTitleFa ||
                                  ref.targetVolumeId;
                                const tip =
                                  ref.relationFa || ref.reasonFa || ref.descriptionFa || '';
                                return (
                                  <button
                                    key={rIdx}
                                    type="button"
                                    onClick={() =>
                                      handleNavigateCrossReference(
                                        ref.targetVolumeId,
                                        ref.targetChapterId,
                                        ref.targetAnchorId
                                      )
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F]/20 dark:border-[#7EB3F5]/25 bg-[#F3F6FA] dark:bg-[#152030] px-2.5 py-1 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] transition-colors cursor-pointer"
                                    title={tip}
                                  >
                                    <span>↗ {label}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Quiet unboxed unit attribution line */}
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7A7267] dark:text-[#8E9BB0]">
                            <span>
                              مؤلف: <strong className="font-semibold">{contributor}</strong>
                              {srcFile ? ` · منبع: ${srcFile}` : ''}
                            </span>
                            <span className="tabular-nums">
                              تأیید منابع: {unit.corroborationCount.toLocaleString('fa-IR')} ·{' '}
                              {unit.verificationStatus === 'verified'
                                ? 'تأییدشده'
                                : 'در صف بازبینی'}
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* Book-like Prev / Next Chapter Navigation Bar */}
                <nav
                  aria-label="پیمایش فصل قبلی و بعدی"
                  data-testid="adjacent-chapters-nav"
                  className="mt-8 grid grid-cols-1 gap-3 border-t border-[#E4DFD4] dark:border-[#243247] pt-6 sm:grid-cols-2"
                >
                  {adjacentChapters.prev ? (
                    <button
                      type="button"
                      data-testid="chapter-prev-btn"
                      onClick={() =>
                        handleSelectChapter(
                          adjacentChapters.prev!.volumeId,
                          adjacentChapters.prev!.chapterId
                        )
                      }
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#DFD9CC] dark:border-[#2C3B50] bg-[#FAF9F6] dark:bg-[#0D1117] px-4 py-3 text-right hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] transition-colors cursor-pointer"
                    >
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                          فصل قبلی
                          {adjacentChapters.prev.isCrossVolume
                            ? ` · ${adjacentChapters.prev.volumeTitle}`
                            : ''}
                        </div>
                        <div className="truncate text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                          {adjacentChapters.prev.chapterTitle}
                        </div>
                      </div>
                    </button>
                  ) : (
                    <div className="hidden sm:block" />
                  )}

                  {adjacentChapters.next ? (
                    <button
                      type="button"
                      data-testid="chapter-next-btn"
                      onClick={() =>
                        handleSelectChapter(
                          adjacentChapters.next!.volumeId,
                          adjacentChapters.next!.chapterId
                        )
                      }
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#DFD9CC] dark:border-[#2C3B50] bg-[#FAF9F6] dark:bg-[#0D1117] px-4 py-3 text-left hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                          فصل بعدی
                          {adjacentChapters.next.isCrossVolume
                            ? ` · ${adjacentChapters.next.volumeTitle}`
                            : ''}
                        </div>
                        <div className="truncate text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                          {adjacentChapters.next.chapterTitle}
                        </div>
                      </div>
                      <ArrowLeft className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                    </button>
                  ) : null}
                </nav>

                {/* Progressive Disclosure Bottom Metadata Tabs & Internal PDF Viewer */}
                {!focusMode && (
                  <ChapterMetadataTabs
                    expanded={metadataExpanded}
                    onToggleExpanded={() => setMetadataExpanded((v) => !v)}
                    activeTab={metadataTab}
                    onChangeTab={setMetadataTab}
                    isOwner={Boolean(data?.isOwner)}
                    sourceOriginIds={activeChapter.sourceOriginIds}
                    contributors={activeChapter.contributors}
                    recentBatches={activeChapter.recentBatches}
                    onOwnerRollback={handleOwnerRollback}
                    comments={comments}
                    commentBody={commentBody}
                    onChangeCommentBody={setCommentBody}
                    commentType={commentType}
                    onChangeCommentType={setCommentType}
                    postingComment={postingComment}
                    onPostComment={handlePostComment}
                    onResolveComment={(id) => void handleResolveComment(id)}
                    pdfAssets={data?.pdfAssets || []}
                    activePdfAsset={activePdfAsset}
                    activePdfUrl={activePdfUrl}
                    loadingPdf={loadingPdf}
                    onOpenInternalPdf={(pdf) => void handleOpenInternalPdf(pdf)}
                    onCloseInternalPdf={() => {
                      setActivePdfAsset(null);
                      setActivePdfUrl(null);
                    }}
                  />
                )}
              </div>
            </div>
          ) : null}
        </main>

        {/* Part 3: Desktop On-This-Page TOC Rail */}
        {!focusMode && chapterHeadings.length > 0 && (
          <aside
            data-testid="on-this-page-toc"
            aria-label="سرفصل‌های این فصل"
            className="hidden xl:block sticky top-[72px] w-[220px] shrink-0 max-h-[calc(100vh-84px)] overflow-y-auto rounded-2xl border border-[#E4DFD4] dark:border-[#243247] bg-white/80 dark:bg-[#161D27]/85 p-3.5"
          >
            <div className="mb-2.5 flex items-center gap-1.5 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-2 text-[11.5px] font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
              <ListTree className="h-3.5 w-3.5" />
              <span>سرفصل‌های این فصل</span>
            </div>
            <ul className="space-y-1">
              {chapterHeadings.map((hd) => (
                <li key={hd.id}>
                  <button
                    type="button"
                    onClick={() => handleJumpToHeading(hd.id)}
                    className={`block w-full rounded-lg px-2 py-1.5 text-right text-[11.5px] leading-5 transition hover:bg-[#F3F6FA] dark:hover:bg-[#1E2A3A] cursor-pointer ${
                      hd.level === 2
                        ? 'font-bold text-[#1A1816] dark:text-[#E8ECF2]'
                        : hd.level === 3
                          ? 'ps-4 font-medium text-[#4A453F] dark:text-[#CBD5E1]'
                          : 'ps-6 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]'
                    }`}
                  >
                    {hd.text}
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>

      {/* Mobile & Tablet Books / Chapters Drawer (Standard RTL Bottom Sheet with Drag Handle) */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="فهرست کتاب‌ها و فصل‌ها"
            data-testid="mobile-chapters-sheet"
            onClick={(e) => e.stopPropagation()}
            className="flex h-[84vh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-[#DED8CC] dark:border-[#2C3B50] bg-white dark:bg-[#161D27] shadow-2xl pb-safe"
          >
            {/* Mobile Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1 lg:hidden" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[#D8D2C5] dark:bg-[#334155]" />
            </div>

            <div className="flex items-center justify-between border-b border-[#EFEAE0] dark:border-[#222D3D] px-4 py-3">
              <div className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                فهرست ۱۰ جلد و فصل‌های مرجع
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="بستن فهرست کتاب‌ها"
                className="rounded-lg p-1.5 text-[#6B645B] dark:text-[#8E9BB0] hover:bg-[#F3EFE6] dark:hover:bg-[#232E3E] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden">
              {renderVolumeTreeBody()}
            </div>
          </div>
        </div>
      )}

      {/* Categorized Engineering Tools & Historical Matrix Modal/Drawer */}
      {toolsPanelOpen && (
        <Suspense fallback={null}>
          <EngineeringToolsPanel
            open={toolsPanelOpen}
            onClose={() => setToolsPanelOpen(false)}
            apiClient={apiClient}
            activeVolumeId={activeVolume?.id}
            activeQuickS4Tool={activeQuickS4Tool}
            onSelectQuickS4Tool={setActiveQuickS4Tool}
            onOpenWorkshopTab={(tab) => {
              setWorkshopDrawerTab(tab);
              setWorkshopDrawerOpen(true);
            }}
            onJumpGlossary={() =>
              handleNavigateCrossReference('vol-master-10-remap-tuning-winols', 'ch-remap-app-1')
            }
            onRefreshLibrary={() => void loadLibrary()}
            onNavigateCrossReference={handleNavigateCrossReference}
          />
        </Suspense>
      )}

      {/* Workshop Cheat-Sheet & Calibration Calculator Drawer */}
      {workshopDrawerOpen && (
        <Suspense fallback={null}>
          <WorkshopToolsDrawer
            open={workshopDrawerOpen}
            initialTab={workshopDrawerTab}
            onClose={() => setWorkshopDrawerOpen(false)}
            onNavigateToChapter={(volId, chId) => handleNavigateCrossReference(volId, chId)}
          />
        </Suspense>
      )}

      {/* Local Technical Image Lightbox */}
      {lightboxFigure && (
        <Suspense fallback={null}>
          <TechnicalImageLightbox
            figure={lightboxFigure}
            onClose={() => setLightboxFigure(null)}
          />
        </Suspense>
      )}
    </div>
  );
};
