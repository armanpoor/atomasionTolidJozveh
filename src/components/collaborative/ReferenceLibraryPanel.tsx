import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  Calculator,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  History,
  Link2,
  Loader2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Users,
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
import {
  AdaptiveVisualRenderer,
  type VisualRenderPayload,
} from '../visual/AdaptiveVisualRenderer';
import type {
  CalibrationComparisonPair,
  EncyclopediaFigureAsset,
} from '../../lib/masterEncyclopedia/remapAndProgrammersVisuals';
import { MasterUnitRichRenderer } from './MasterUnitRichRenderer';
import { WorkshopToolsDrawer, type WorkshopDrawerTab } from './WorkshopToolsDrawer';
import { GlossarySearchPanel } from './GlossarySearchPanel';
import { CalibrationBeforeAfterCard } from './CalibrationBeforeAfterCard';
import {
  TechnicalFigureCard,
  TechnicalImageLightbox,
} from './TechnicalImageLightbox';
import { IranEcuHistoricalMatrixWidget } from './IranEcuHistoricalMatrixWidget';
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

  // Workshop Tools Drawer (Hex-Finder Cheat-Sheet + 8-Formula Calculator + Siemens/Crouse Decoder)
  const [workshopDrawerOpen, setWorkshopDrawerOpen] = useState(false);
  const [workshopDrawerTab, setWorkshopDrawerTab] = useState<WorkshopDrawerTab>('cheatsheet');

  // Sidebar Chapter Search, Image Lightbox & Reading Progress
  const [chapterSearchQuery, setChapterSearchQuery] = useState('');
  const [lightboxFigure, setLightboxFigure] = useState<EncyclopediaFigureAsset | null>(null);
  const [readingProgressPct, setReadingProgressPct] = useState(0);
  const chapterReaderRef = useRef<HTMLDivElement>(null);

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

  const loadLibrary = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.getCollabLibrary();
      setData(res);
      if (res.volumes.length > 0) {
        const nextVol =
          res.volumes.find((v) => v.id === (selectedVolumeId || initialVolumeId)) ||
          res.volumes[0];
        setSelectedVolumeId(nextVol.id);
        const nextCh =
          nextVol.chapters.find((c) => c.id === (selectedChapterId || initialChapterId)) ||
          nextVol.chapters[0] ||
          null;
        setSelectedChapterId(nextCh ? nextCh.id : null);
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
    if (initialVolumeId && data) {
      const found = data.volumes.find((v) => v.id === initialVolumeId);
      if (found) {
        setSelectedVolumeId(found.id);
        const ch =
          (initialChapterId && found.chapters.find((c) => c.id === initialChapterId)) ||
          found.chapters[0] ||
          null;
        setSelectedChapterId(ch ? ch.id : null);
        if (initialAnchorId) {
          setHighlightedAnchorId(initialAnchorId);
        }
      }
    }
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

  const handleNavigateCrossReference = (
    targetVolumeId: string,
    targetChapterId?: string,
    targetAnchorId?: string | null
  ) => {
    if (!data) return;
    const targetVol = data.volumes.find((v) => v.id === targetVolumeId);
    if (targetVol) {
      setSelectedVolumeId(targetVol.id);
      const matchedChapter =
        (targetChapterId && targetVol.chapters.find((c) => c.id === targetChapterId)) ||
        targetVol.chapters[0] ||
        null;
      setSelectedChapterId(matchedChapter ? matchedChapter.id : null);
      setChapterSearchQuery('');
      setShowDocEmbed(false);
      setNoticeMsg(
        matchedChapter
          ? `انتقال به ${targetVol.title} — ${matchedChapter.title}`
          : `انتقال به ${targetVol.title}`
      );
      if (targetAnchorId) {
        setHighlightedAnchorId(null);
        window.setTimeout(() => setHighlightedAnchorId(targetAnchorId), 40);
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

          const synced = await syncReferenceVolumeToGoogleDoc({
            accessToken: resolvedToken,
            volumeTitle: activeVolume.title,
            markdownContent: buildVolumeMarkdownForDoc(activeVolume),
            existingDocId: activeVolume.googleDoc?.googleDocId,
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

          // Rebuild and auto-sync updated volume .docx to Google Drive before finishing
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

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header & Workshop Engineering Utility Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-[#1A1816] dark:text-[#E8ECF2]">
            کتابخانه مرجع تخصصی خودرو ({data?.volumes.length || 0} جلد کتاب مرجع تخصصی + نمایشگر PDF و Google Docs)
          </h2>
          <p className="mt-0.5 text-xs text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
            {data?.volumes.length || 0} جلد کتاب مرجع فعال · {data?.pdfAssets.length || 0} فایل PDF
            قابل مشاهده درون اپلیکیشن
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="open-cheatsheet-btn"
            onClick={() => {
              setWorkshopDrawerTab('cheatsheet');
              setWorkshopDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] cursor-pointer"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>برگه تقلب پای خودرو</span>
          </button>
          <button
            type="button"
            data-testid="open-calculator-btn"
            onClick={() => {
              setWorkshopDrawerTab('calculator');
              setWorkshopDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#1E3A5F]/30 dark:border-[#7EB3F5]/35 bg-[#F3F6FA] dark:bg-[#152030] px-3.5 py-2 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>ماشین‌حساب کالیبراسیون</span>
          </button>
          <button
            type="button"
            data-testid="open-decoder-btn"
            onClick={() => {
              setWorkshopDrawerTab('decoder');
              setWorkshopDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#B45309]/35 bg-[#FCF7EA] dark:bg-[#2A2010] px-3.5 py-2 text-xs font-semibold text-[#78350F] dark:text-[#FCD34D] hover:bg-[#F7ECD0] dark:hover:bg-[#3A2C14] cursor-pointer"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-[#9A3412] dark:text-[#FCA5A5]" />
            <span>کدخوان زیمنس و ضدبریک</span>
          </button>
          <button
            type="button"
            data-testid="open-preremap-tool-btn"
            onClick={() => {
              setWorkshopDrawerTab('preremap');
              setWorkshopDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-700/30 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/35 px-3.5 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/45 cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>چک‌لیست پیش از ریمپ</span>
          </button>
          <button
            type="button"
            data-testid="open-buffer-endian-tool-btn"
            onClick={() => {
              setWorkshopDrawerTab('buffer_endian');
              setWorkshopDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-sky-700/30 dark:border-sky-500/35 bg-sky-50 dark:bg-sky-950/35 px-3.5 py-2 text-xs font-semibold text-sky-900 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/45 cursor-pointer"
          >
            <Calculator className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
            <span>بافر/اندیان و Base Map</span>
          </button>
          <button
            type="button"
            data-testid="open-diag-reverse-tool-btn"
            onClick={() => {
              setWorkshopDrawerTab('diag_reverse');
              setWorkshopDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-indigo-700/30 dark:border-indigo-500/35 bg-indigo-50 dark:bg-indigo-950/35 px-3.5 py-2 text-xs font-semibold text-indigo-900 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/45 cursor-pointer"
          >
            <Calculator className="h-3.5 w-3.5 text-indigo-700 dark:text-indigo-400" />
            <span>معکوس دیاگ + Bilinear</span>
          </button>
          <button
            type="button"
            data-testid="open-post-remap-crisis-tool-btn"
            onClick={() => {
              setWorkshopDrawerTab('post_remap_crisis');
              setWorkshopDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-700/30 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-950/35 px-3.5 py-2 text-xs font-semibold text-rose-900 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/45 cursor-pointer"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-rose-700 dark:text-rose-400" />
            <span>بحران ریمپ و Idle 2×2</span>
          </button>
          <button
            type="button"
            data-testid="jump-glossary-btn"
            onClick={() =>
              handleNavigateCrossReference('vol-master-10-remap-tuning-winols', 'ch-remap-app-1')
            }
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F1ECE1] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <BookMarked className="h-3.5 w-3.5 text-[#78350F] dark:text-[#FCD34D]" />
            <span>واژه‌نامه تخصصی</span>
          </button>
          <button
            type="button"
            onClick={() => void loadLibrary()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F1ECE1] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>بروزرسانی</span>
          </button>
        </div>
      </div>

      {noticeMsg && (
        <div className="rounded-xl border border-[#C9D8E8] bg-[#F3F7FB] dark:bg-[#152030] px-4 py-3 text-xs font-medium text-[#1E3A5F] dark:text-[#7EB3F5]">
          {noticeMsg}
        </div>
      )}

      {/* Quick-Access Bar for Session 4 Interactive Workshop Tools */}
      <div
        data-testid="s4-quick-tools-bar"
        className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
            ابزارهای تعاملی تخصصی سشن ۴ (دسترسی سریع کتابخانه مرجع)
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'visual', labelFa: 'ماتریس تشخیص چشمی' },
                { id: 'cng', labelFa: 'توپولوژی گاز نسل اول' },
                { id: 'jumper', labelFa: 'جامپر -40°C (M1D4-M1A3)' },
                { id: 'timeline', labelFa: 'تایم‌لاین ۴ فاز تکامل' },
              ] as const
            ).map((tool) => {
              const active = activeQuickS4Tool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  data-testid={`s4-quick-tool-btn-${tool.id}`}
                  onClick={() => setActiveQuickS4Tool(active ? null : tool.id)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                    active
                      ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                      : 'border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA]'
                  }`}
                >
                  {tool.labelFa}
                </button>
              );
            })}
          </div>
        </div>

        {activeQuickS4Tool === 'visual' && (
          <Session4VisualDiagnosisWidget
            onJumpToChapterAnchor={(volId, chId, anchorId) => {
              setActiveQuickS4Tool(null);
              handleNavigateCrossReference(volId, chId, anchorId);
            }}
          />
        )}
        {activeQuickS4Tool === 'cng' && <Session4CngTopologyWidget />}
        {activeQuickS4Tool === 'jumper' && <Session4CtsJumperWidget />}
        {activeQuickS4Tool === 'timeline' && (
          <Session4EvolutionTimelineWidget
            onJumpToChapterAnchor={(volId, chId, anchorId) => {
              setActiveQuickS4Tool(null);
              handleNavigateCrossReference(volId, chId, anchorId);
            }}
          />
        )}
      </div>

      {/* Interactive Iran ECU/TCU/EV Historical Matrix Widget in Library Overview (when not viewing contextual Vol 4 / Vol 6 card) */}
      {activeVolume?.id !== 'vol-ref-04-ecu-fundamentals' &&
        activeVolume?.id !== 'vol-ref-06-transmission-chassis-ev' && (
          <IranEcuHistoricalMatrixWidget
            key="matrix-overview"
            apiClient={apiClient}
            contextMode="overview"
            defaultExpanded={true}
            onJumpToEntry={handleNavigateCrossReference}
          />
        )}

      {/* Main 2-Column Split: Volumes & Chapters List | Reader + Docs + Attribution */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Right Column (RTL first): Volumes & Chapters Navigation */}
        <aside className="space-y-3 lg:col-span-4">
          {data?.volumes.map((vol) => {
            const isSelected = activeVolume?.id === vol.id;
            return (
              <div
                key={vol.id}
                className={`rounded-2xl border transition ${
                  isSelected
                    ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-white dark:bg-[#161D27] shadow-sm'
                    : 'border-[#E2DDD3] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] hover:border-[#C7BFA9]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedVolumeId(vol.id);
                    setSelectedChapterId(vol.chapters[0]?.id || null);
                    setShowDocEmbed(false);
                  }}
                  className="w-full p-4 text-right"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">{vol.title}</span>
                    <BookOpen
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        isSelected ? 'text-[#1E3A5F] dark:text-[#7EB3F5]' : 'text-[#8C8375] dark:text-[#7D8A9E]'
                      }`}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                    {vol.chapters.length} فصل · {vol.wordCount.toLocaleString('fa-IR')} کلمه
                    {vol.googleDoc ? ' · متصل به Google Docs' : ''}
                  </p>
                </button>

                {isSelected && vol.chapters.length > 0 && (
                  <div className="border-t border-[#EFEAE0] dark:border-[#222D3D] px-3 py-2.5 space-y-2">
                    {vol.chapters.length >= 6 && (
                      <div className="relative">
                        <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C8375] dark:text-[#7D8A9E]" />
                        <input
                          type="text"
                          data-testid="sidebar-chapter-search"
                          value={chapterSearchQuery}
                          onChange={(e) => setChapterSearchQuery(e.target.value)}
                          placeholder="جستجو در فصول این جلد (مثلاً ME17، ACS، TNM، داینو)..."
                          className="w-full rounded-lg border border-[#DDD7CB] bg-[#FAF9F6] dark:bg-[#0D1117] py-1.5 pr-8 pl-2.5 text-[11.5px] text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
                        />
                      </div>
                    )}
                    <div className="max-h-[420px] space-y-1 overflow-y-auto pl-0.5">
                      {vol.chapters
                        .filter((ch) => {
                          const q = chapterSearchQuery.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            ch.title.toLowerCase().includes(q) ||
                            (ch.shortSummary || '').toLowerCase().includes(q)
                          );
                        })
                        .map((ch) => {
                          const origIdx = vol.chapters.findIndex((item) => item.id === ch.id);
                          const chActive = activeChapter?.id === ch.id;
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => setSelectedChapterId(ch.id)}
                              className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-right text-xs transition cursor-pointer ${
                                chActive
                                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] font-semibold text-white'
                                  : 'text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#F3EFE6] dark:hover:bg-[#232E3E]'
                              }`}
                            >
                              <span className="truncate">
                                {origIdx + 1}. {ch.title}
                              </span>
                              <span
                                className={`shrink-0 tabular-nums ${
                                  chActive ? 'text-white/80' : 'text-[#7A7267] dark:text-[#8E9BB0]'
                                }`}
                              >
                                {ch.unitsCount} بند
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </aside>

        {/* Left Column: Active Volume & Chapter Reader */}
        <div className="space-y-5 lg:col-span-8">
          {activeVolume && (
            <div className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-6">
              {/* Volume Header + Google Docs Sync Bar */}
              <div className="mb-5 flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#6B645B] dark:text-[#8E9BB0]">
                    {activeVolume.domainLabelFa}
                  </p>
                  <h3 className="text-lg font-bold text-[#1A1816] dark:text-[#E8ECF2]">{activeVolume.title}</h3>
                  {activeVolume.description && (
                    <p className="text-xs leading-6 text-[#5A544C] dark:text-[#A8B3C5]">
                      {activeVolume.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="download-volume-docx-btn"
                    disabled={docxBusy}
                    onClick={() => void handleDownloadVolumeDocx()}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#F3F6FA] dark:bg-[#152030] px-3.5 py-2 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] disabled:opacity-60 cursor-pointer"
                  >
                    {docxBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>دانلود نسخه Word (.docx)</span>
                  </button>

                  {data?.canUseDocs && (
                    <>
                      <button
                        type="button"
                        disabled={docBusy}
                        onClick={() => void handleSyncVolumeToGoogleDocs()}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-60"
                      >
                        {docBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <FileText className="h-3.5 w-3.5" />
                        )}
                        {activeVolume.googleDoc
                          ? 'به‌روزرسانی Google Docs'
                          : 'ساخت / اتصال Google Docs'}
                      </button>

                      {activeVolume.googleDoc && (
                        <>
                          <a
                            href={activeVolume.googleDoc.googleDocUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F5F2EB] dark:hover:bg-[#232E3E]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            باز کردن و ویرایش در Docs
                          </a>
                          <button
                            type="button"
                            onClick={() => setShowDocEmbed((v) => !v)}
                            className="whitespace-nowrap rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs font-medium text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#F1ECE1] dark:hover:bg-[#232E3E]"
                          >
                            {showDocEmbed ? 'بستن نمای Docs' : 'نمایش Docs درون اپ'}
                          </button>
                          <button
                            type="button"
                            disabled={docBusy}
                            onClick={() => void handlePullEditsFromGoogleDocs()}
                            className="whitespace-nowrap rounded-xl border border-[#1E3A5F]/30 dark:border-[#7EB3F5]/35 bg-[#F3F6FA] dark:bg-[#152030] px-3 py-2 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] disabled:opacity-60"
                          >
                            دریافت ویرایش‌ها از Docs
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Optional Embedded Google Doc Viewer */}
              {showDocEmbed && activeVolume.googleDoc && (
                <div className="mb-6 overflow-hidden rounded-xl border border-[#D8D2C5] dark:border-[#334155]">
                  <div className="flex items-center justify-between bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2 text-xs text-[#4A453F] dark:text-[#B8C4D6]">
                    <span>نمایش زنده Google Docs: {activeVolume.title}</span>
                    <button
                      type="button"
                      onClick={() => setShowDocEmbed(false)}
                      className="rounded p-1 hover:bg-[#EAE4D9] dark:hover:bg-[#232E3E]"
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

              {/* Contextual Pre-Filtered Historical ECU / TCU / EV Matrix at Top of Vol 4 & Vol 6 */}
              {(activeVolume.id === 'vol-ref-04-ecu-fundamentals' ||
                activeVolume.id === 'vol-ref-06-transmission-chassis-ev') && (
                <div className="mb-6">
                  <IranEcuHistoricalMatrixWidget
                    key={`matrix-${activeVolume.id}`}
                    apiClient={apiClient}
                    contextMode={
                      activeVolume.id === 'vol-ref-04-ecu-fundamentals'
                        ? 'vol4_ecu'
                        : 'vol6_tcu_ev'
                    }
                    defaultExpanded={true}
                    onJumpToEntry={handleNavigateCrossReference}
                  />
                </div>
              )}

              {/* Active Chapter Content */}
              {activeChapter ? (
                <div ref={chapterReaderRef} className="space-y-5">
                  {/* Thin Editorial Reading Progress Bar */}
                  <div className="sticky top-0 z-20 -mx-6 -mt-2 border-b border-[#EFEAE0] dark:border-[#222D3D] bg-white/95 dark:bg-[#161D27]/95 px-6 py-2 backdrop-blur-xs">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                      <span className="truncate font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
                        {activeChapter.title}
                      </span>
                      <span className="shrink-0">
                        پیشرفت مطالعه:{' '}
                        <span className="font-mono font-semibold tabular-nums">
                          {readingProgressPct}%
                        </span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#EFEAE0] dark:bg-[#1F2937]">
                      <div
                        className="h-full rounded-full bg-[#1E3A5F] dark:bg-[#2B5B9E] transition-all duration-150"
                        style={{ width: `${readingProgressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="text-base font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                        {activeChapter.title}
                      </h4>
                      {activeChapter.shortSummary && (
                        <p className="mt-1 text-xs leading-6 text-[#6B645B] dark:text-[#8E9BB0]">
                          {activeChapter.shortSummary}
                        </p>
                      )}
                    </div>
                    {activeChapter.units.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyChapterText()}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1.5 text-[11px] font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F1ECE1] dark:hover:bg-[#232E3E] cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                          کپی متن فصل
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadChapterMarkdown}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F3F6FA] dark:hover:bg-[#232E3E] cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          دانلود فصل (.md)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Interactive WinOLS 8-Zone Thermal Heatmap & Kick-down Simulator in Vol 5 */}
                  {activeVolume.id === VOL_05_ADVANCED_REMAP_WINOLS_ID &&
                    activeChapter.id === CH_NB5_WINOLS_8ZONES_TORQUE_ID && (
                      <WinolsIgnition8ZonesWidget
                        onJumpToAnchor={(anchorId) => {
                          setHighlightedAnchorId(null);
                          window.setTimeout(() => setHighlightedAnchorId(anchorId), 40);
                        }}
                      />
                    )}

                  {/* Contextual Session 4 Interactive Widgets on Dedicated Chapters */}
                  {activeChapter.id === CH_S4_VISUAL_DIAGNOSIS_ID && (
                    <Session4VisualDiagnosisWidget
                      onJumpToChapterAnchor={handleNavigateCrossReference}
                      onJumpToLocalAnchor={(anchorId) => {
                        setHighlightedAnchorId(null);
                        window.setTimeout(() => setHighlightedAnchorId(anchorId), 40);
                      }}
                    />
                  )}
                  {activeChapter.id === CH_S4_SAGEM_VALEO_FAMILY_ID && <Session4CtsJumperWidget />}
                  {activeChapter.id === CH_S4_GEN1_CNG_MASTER_SLAVE_ID && (
                    <Session4CngTopologyWidget />
                  )}
                  {activeChapter.id === CH_S4_EVOLUTION_4PHASES_ID && (
                    <Session4EvolutionTimelineWidget
                      onJumpToChapterAnchor={handleNavigateCrossReference}
                      onJumpToLocalAnchor={(anchorId) => {
                        setHighlightedAnchorId(null);
                        window.setTimeout(() => setHighlightedAnchorId(anchorId), 40);
                      }}
                    />
                  )}

                  {/* Contextual Session 5B Clinical Toolbox Triggers */}
                  {(activeChapter.id === CH_S5B_TNM_KIT_ME744_7ZONES_ID ||
                    activeChapter.id === CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID ||
                    activeChapter.id === CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID) && (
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

                  {activeChapter.id === CH_S5B_POST_REMAP_CRISIS_ID && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/25 px-4 py-2.5 text-xs">
                      <span className="font-bold text-rose-950 dark:text-rose-200">
                        جعبه ابزار بالینی بحران پس از ریمپ: تریاژ بریک (Boot Mode)، جدول Idle 2×2، تایمر ۳ دقیقه و اطلس شمع
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setWorkshopDrawerTab('post_remap_crisis');
                          setWorkshopDrawerOpen(true);
                        }}
                        className="rounded-lg bg-rose-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-800 cursor-pointer"
                      >
                        باز کردن جادوگر بحران و ریلرن
                      </button>
                    </div>
                  )}

                  {activeChapter.units.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-6 text-center text-sm text-[#6B645B] dark:text-[#8E9BB0]">
                      این فصل هنوز از صفر ایجاد شده و آماده دریافت اولین مشارکت‌های تخصصی تیم است.
                      با آپلود فایل‌های متنی، PDF، صوتی یا WinOLS مرتبط، محتوای این فصل به‌صورت خودکار
                      رشد می‌کند.
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {activeChapter.units.map((unit) => {
                        const meta = (unit.technicalMetadataJson || {}) as Record<string, unknown>;
                        const contributor = String(
                          meta.contributorDisplayName || meta.contributorEmail || 'تیم مرجع'
                        );
                        const srcFile = String(meta.sourceFileName || '');
                        const continuedFrom = typeof meta.continuedFrom === 'string' ? meta.continuedFrom : null;
                        const continuesTo = typeof meta.continuesTo === 'string' ? meta.continuesTo : null;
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
                            className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] p-5 shadow-2xs"
                          >
                            {/* Supervisory Harness Continuity Badges */}
                            {Boolean(continuedFrom || continuesTo) && (
                              <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-2 text-[10.5px] text-[#6B645B] dark:text-[#8E9BB0]">
                                <div>
                                  {continuedFrom && (
                                    <span className="inline-flex items-center gap-1 rounded bg-[#F1ECE1] dark:bg-[#1C2532] px-2 py-0.5 font-medium text-[#4A453F] dark:text-[#B8C4D6]">
                                      <ArrowRight className="h-3 w-3" />
                                      ادامه از واحد قبلی ({continuedFrom})
                                    </span>
                                  )}
                                </div>
                                <div>
                                  {continuesTo && (
                                    <span className="inline-flex items-center gap-1 rounded bg-[#F1ECE1] dark:bg-[#1C2532] px-2 py-0.5 font-medium text-[#4A453F] dark:text-[#B8C4D6]">
                                      ادامه در واحد بعدی ({continuesTo})
                                      <ArrowLeft className="h-3 w-3" />
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Local Technical Hardware Figures with Click-to-Zoom Lightbox */}
                            {figureAssets.length > 0 && (
                              <div className="mb-4 space-y-3">
                                {figureAssets.map((fig, fIdx) => (
                                  <TechnicalFigureCard
                                    key={fig.id || `${unit.id}-fig-${fIdx}`}
                                    figure={fig}
                                    onZoom={(selected) => setLightboxFigure(selected)}
                                  />
                                ))}
                              </div>
                            )}

                            {/* Interactive 287-Term Bilingual Technical Glossary Panel (Appendix A) */}
                            {isGlossary ? (
                              <GlossarySearchPanel
                                markdownSource={unit.cleanText}
                                onNavigateToChapter={(volId, chId) =>
                                  handleNavigateCrossReference(volId, chId)
                                }
                              />
                            ) : (
                              /* Clean Rich Editorial Markdown, LaTeX, Callouts & Interactive Quizzes */
                              <MasterUnitRichRenderer
                                content={unit.cleanText}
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
                                enableWinolsWidget={activeChapter.id === CH_NB5_WINOLS_8ZONES_TORQUE_ID ? false : undefined}
                                enableSession4Widgets={
                                  activeChapter.id === CH_S4_VISUAL_DIAGNOSIS_ID ||
                                  activeChapter.id === CH_S4_SAGEM_VALEO_FAMILY_ID ||
                                  activeChapter.id === CH_S4_GEN1_CNG_MASTER_SLAVE_ID ||
                                  activeChapter.id === CH_S4_EVOLUTION_4PHASES_ID
                                    ? false
                                    : undefined
                                }
                              />
                            )}

                            {/* Interactive Calibration Before / After / Diff Map Pairs (e.g. Valeo J34 TNM Atlas) */}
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

                            {/* Declarative A2UI Visual Renderers */}
                            {Array.isArray(meta.visualPayloads) && meta.visualPayloads.length > 0 && (
                              <div className="mt-5 space-y-4">
                                {(meta.visualPayloads as VisualRenderPayload[]).map((vp, vIdx) => (
                                  <AdaptiveVisualRenderer key={vIdx} payload={vp} />
                                ))}
                              </div>
                            )}

                            {/* Clickable Cross-Reference Chips (↗) */}
                            {crossRefs.length > 0 && (
                              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EFEAE0] dark:border-[#222D3D] pt-3 text-xs">
                                <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">ارجاع متقابل دانشنامه‌ای:</span>
                                {crossRefs.map((ref, rIdx) => {
                                  const label =
                                    ref.labelFa || ref.targetLabelFa || ref.targetTitleFa || ref.targetVolumeId;
                                  const tip = ref.relationFa || ref.reasonFa || ref.descriptionFa || '';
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

                            {/* Attribution Footer */}
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] dark:border-[#222D3D] pt-2.5 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                              <span>
                                مشارکت‌کننده و مؤلف:{' '}
                                <strong className="text-[#3E3934] dark:text-[#CBD5E1] font-bold">{contributor}</strong>
                                {srcFile ? ` · منبع: ${srcFile}` : ''}
                              </span>
                              <span className="tabular-nums">
                                تأیید منابع مستقل: {unit.corroborationCount} ·{' '}
                                {unit.verificationStatus === 'verified'
                                  ? 'تأییدشده و قفل‌شده'
                                  : 'در صف بازبینی'}
                              </span>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {/* Contributor Attribution & Owner Rollback Audit Trail */}
                  <div className="grid grid-cols-1 gap-4 border-t border-[#EFEAE0] dark:border-[#222D3D] pt-5 md:grid-cols-2">
                    <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-4">
                      <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                        <Users className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        مشارکت‌کنندگان این فصل
                      </div>
                      {activeChapter.contributors.length === 0 ? (
                        <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">هنوز مشارکتی ثبت نشده است.</p>
                      ) : (
                        <ul className="space-y-1.5 text-xs text-[#3E3934] dark:text-[#CBD5E1]">
                          {activeChapter.contributors.map((c, idx) => (
                            <li
                              key={`${c.email}-${idx}`}
                              className="flex items-center justify-between gap-2"
                            >
                              <span className="truncate font-medium">{c.displayName}</span>
                              <span className="shrink-0 text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                                {c.count} بند علمی
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-4">
                      <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                        <History className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        تاریخچه تغییرات فصل {data?.isOwner ? '(Rollback مالک)' : ''}
                      </div>
                      {activeChapter.recentBatches.length === 0 ? (
                        <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">تاریخچه‌ای ثبت نشده است.</p>
                      ) : (
                        <ul className="space-y-2 text-xs">
                          {activeChapter.recentBatches.map((b) => (
                            <li
                              key={b.ingestBatchId}
                              className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#161D27] px-2.5 py-1.5 border border-[#EFEAE0] dark:border-[#222D3D]"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-[#1A1816] dark:text-[#E8ECF2]">
                                  {b.sourceFileName}
                                </p>
                                <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                                  {b.contributorName} · {b.unitsCount} واحد
                                </p>
                              </div>
                              {data?.isOwner && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOwnerRollback(b.ingestBatchId, b.sourceFileName)
                                  }
                                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] px-2.5 py-1 text-[11px] font-semibold text-[#8C2D2D] dark:text-[#FCA5A5] hover:bg-[#F9DFDF] dark:hover:bg-[#3A1C1C]"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Rollback
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Team Comments & Correction Suggestions */}
                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-4">
                    <div className="mb-3 flex items-center gap-2 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                      <MessageSquare className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                      یادداشت‌ها و پیشنهادهای اصلاحی تیم برای این فصل ({comments.length})
                    </div>

                    <form onSubmit={handlePostComment} className="mb-4 flex flex-col gap-2 sm:flex-row">
                      <select
                        value={commentType}
                        onChange={(e) =>
                          setCommentType(e.target.value as 'comment' | 'correction')
                        }
                        aria-label="نوع یادداشت"
                        className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs font-medium text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                      >
                        <option value="comment">یادداشت فنی</option>
                        <option value="correction">پیشنهاد اصلاح</option>
                      </select>
                      <input
                        type="text"
                        value={commentBody}
                        onChange={(e) => setCommentBody(e.target.value)}
                        placeholder="نکته تکمیلی یا اصلاح تخصصی خود درباره این فصل را بنویسید..."
                        className="flex-1 rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3.5 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={postingComment || commentBody.trim().length < 3}
                        className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        ثبت
                      </button>
                    </form>

                    {comments.length === 0 ? (
                      <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                        هنوز یادداشتی برای این فصل ثبت نشده است.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {comments.map((cm) => (
                          <div
                            key={cm.id}
                            className="flex items-start justify-between gap-3 rounded-xl border border-[#E6E0D5] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3 text-xs"
                          >
                            <div className="space-y-1">
                              <p className="text-[#6B645B] dark:text-[#8E9BB0]">
                                <strong className="text-[#1A1816] dark:text-[#E8ECF2]">{cm.authorName}</strong> ·{' '}
                                {cm.commentType === 'correction' ? 'پیشنهاد اصلاح' : 'یادداشت فنی'} ·{' '}
                                {cm.status === 'resolved' ? 'بررسی و بسته شد' : 'باز'}
                              </p>
                              <p className="leading-6 text-[#2C2824]">{cm.body}</p>
                            </div>
                            {data?.isOwner && cm.status === 'open' && (
                              <button
                                type="button"
                                onClick={() => void handleResolveComment(cm.id)}
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#C5DEC9] dark:border-[#1E4D36] bg-[#EFF8F1] dark:bg-[#112A1E] px-2.5 py-1 text-[11px] font-semibold text-[#1F6B43] dark:text-[#6EE7B7] hover:bg-[#E1F3E5] dark:hover:bg-[#173A29]"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                تأیید شد
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* Internal PDF Viewer Library Section */}
          <section className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                  نمایشگر داخلی فایل‌های PDF مرجع
                </h3>
                <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                  مطالعه مستقیم PDFهای آپلودشده توسط تیم در محیط اپلیکیشن بدون نیاز به خروج
                </p>
              </div>
              {activePdfAsset && (
                <button
                  type="button"
                  onClick={() => {
                    setActivePdfAsset(null);
                    setActivePdfUrl(null);
                  }}
                  className="text-xs font-semibold text-[#8C2D2D] dark:text-[#FCA5A5] hover:underline"
                >
                  بستن نمایشگر PDF
                </button>
              )}
            </div>

            {data && data.pdfAssets.length > 0 ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {data.pdfAssets.map((pdf) => (
                  <div
                    key={pdf.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">{pdf.fileName}</p>
                      <p className="truncate text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                        {[pdf.vehicleModel, pdf.ecuModel, pdf.uploaderDisplayName]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleOpenInternalPdf(pdf)}
                      className="shrink-0 whitespace-nowrap rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8]"
                    >
                      مشاهده PDF
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-4 text-center text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                هنوز فایل PDF تخصصی آپلود نشده است. پس از ارسال هر فایل PDF در بخش مشارکت، می‌توانید
                آن را مستقیماً در همین نمایشگر مطالعه کنید.
              </p>
            )}

            {activePdfAsset && (
              <div className="mt-4 overflow-hidden rounded-xl border border-[#D8D2C5] dark:border-[#334155]">
                <div className="flex items-center justify-between bg-[#FAF9F6] dark:bg-[#0D1117] px-4 py-2 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2]">
                  <span>در حال مطالعه: {activePdfAsset.fileName}</span>
                  {activePdfAsset.driveWebViewLink && (
                    <a
                      href={activePdfAsset.driveWebViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#1E3A5F] dark:text-[#7EB3F5] underline"
                    >
                      باز کردن در Google Drive
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                {loadingPdf ? (
                  <div className="flex h-64 items-center justify-center bg-white dark:bg-[#161D27] text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    در حال بارگذاری PDF...
                  </div>
                ) : activePdfUrl ? (
                  <iframe
                    src={activePdfUrl}
                    title={activePdfAsset.fileName}
                    className="h-[540px] w-full bg-white dark:bg-[#161D27]"
                  />
                ) : (
                  <div className="p-6 text-center text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                    نسخه پیش‌نمایش داخلی برای این PDF در دسترس نیست.
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Workshop Cheat-Sheet & Calibration Calculator Drawer */}
      <WorkshopToolsDrawer
        open={workshopDrawerOpen}
        initialTab={workshopDrawerTab}
        onClose={() => setWorkshopDrawerOpen(false)}
        onNavigateToChapter={(volId, chId) => handleNavigateCrossReference(volId, chId)}
      />

      {/* Local Technical Image Lightbox */}
      <TechnicalImageLightbox
        figure={lightboxFigure}
        onClose={() => setLightboxFigure(null)}
      />
    </div>
  );
};
