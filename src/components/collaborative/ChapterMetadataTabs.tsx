import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  History,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Users,
} from 'lucide-react';
import type {
  ChapterCommentItem,
  TeamUploadedAssetRecord,
} from '../../lib/collaboration/platformTypes';

export type ChapterMetadataTabId = 'comments' | 'attribution' | 'pdfs';

interface ChapterContributor {
  email: string;
  displayName: string;
  count: number;
}

interface ChapterBatch {
  ingestBatchId: string;
  sourceFileName: string;
  contributorName: string;
  unitsCount: number;
}

interface ChapterMetadataTabsProps {
  expanded: boolean;
  onToggleExpanded: () => void;
  activeTab: ChapterMetadataTabId;
  onChangeTab: (tab: ChapterMetadataTabId) => void;
  isOwner: boolean;
  sourceOriginIds?: string[];
  contributors: ChapterContributor[];
  recentBatches: ChapterBatch[];
  onOwnerRollback: (ingestBatchId: string, sourceFileName: string) => void;
  comments: ChapterCommentItem[];
  commentBody: string;
  onChangeCommentBody: (val: string) => void;
  commentType: 'comment' | 'correction';
  onChangeCommentType: (val: 'comment' | 'correction') => void;
  postingComment: boolean;
  onPostComment: (e: React.FormEvent) => void;
  onResolveComment: (commentId: string) => void;
  pdfAssets: TeamUploadedAssetRecord[];
  activePdfAsset: TeamUploadedAssetRecord | null;
  activePdfUrl: string | null;
  loadingPdf: boolean;
  onOpenInternalPdf: (pdf: TeamUploadedAssetRecord) => void;
  onCloseInternalPdf: () => void;
}

export const ChapterMetadataTabs: React.FC<ChapterMetadataTabsProps> = ({
  expanded,
  onToggleExpanded,
  activeTab,
  onChangeTab,
  isOwner,
  sourceOriginIds,
  contributors,
  recentBatches,
  onOwnerRollback,
  comments,
  commentBody,
  onChangeCommentBody,
  commentType,
  onChangeCommentType,
  postingComment,
  onPostComment,
  onResolveComment,
  pdfAssets,
  activePdfAsset,
  activePdfUrl,
  loadingPdf,
  onOpenInternalPdf,
  onCloseInternalPdf,
}) => {
  const [showOriginsDetail, setShowOriginsDetail] = useState(false);

  return (
    <section
      id="chapter-secondary-metadata"
      data-testid="chapter-metadata-disclosure"
      className="mt-8 rounded-2xl border border-[#E4DFD4] dark:border-[#243247] bg-[#FAF9F6] dark:bg-[#111722] overflow-hidden"
    >
      {/* Collapsed Summary Toggle Bar */}
      <button
        type="button"
        data-testid="chapter-metadata-toggle-btn"
        aria-expanded={expanded}
        onClick={onToggleExpanded}
        className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-right hover:bg-[#F3EFE6] dark:hover:bg-[#17202E] transition-colors cursor-pointer"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
            اطلاعات تکمیلی فصل، یادداشت‌ها و فایل‌های PDF مرجع
          </div>
          <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums truncate">
            {comments.length.toLocaleString('fa-IR')} یادداشت
            {' · '}
            {contributors.length.toLocaleString('fa-IR')} مشارکت‌کننده
            {' · '}
            {recentBatches.length.toLocaleString('fa-IR')} سابقه تغییر
            {' · '}
            {pdfAssets.length.toLocaleString('fa-IR')} فایل PDF
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
          <span>{expanded ? 'بستن' : 'مشاهده'}</span>
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-[#E4DFD4] dark:border-[#243247] bg-white dark:bg-[#161D27] p-4 sm:p-5 space-y-4">
          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="بخش‌های اطلاعات تکمیلی فصل"
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E6E0D5] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'comments'}
              data-testid="metadata-tab-comments"
              onClick={() => onChangeTab('comments')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === 'comments'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                  : 'text-[#4A453F] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#1C2532]'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>یادداشت‌ها ({comments.length.toLocaleString('fa-IR')})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'attribution'}
              data-testid="metadata-tab-attribution"
              onClick={() => onChangeTab('attribution')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === 'attribution'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                  : 'text-[#4A453F] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#1C2532]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>مشارکت‌کنندگان، شناسه‌ها و تاریخچه</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pdfs'}
              data-testid="metadata-tab-pdfs"
              onClick={() => onChangeTab('pdfs')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === 'pdfs'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                  : 'text-[#4A453F] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#1C2532]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>فایل‌های PDF مرجع ({pdfAssets.length.toLocaleString('fa-IR')})</span>
            </button>
          </div>

          {/* Tab 1: Comments & Corrections */}
          {activeTab === 'comments' && (
            <div className="space-y-4">
              <form onSubmit={onPostComment} className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={commentType}
                  onChange={(e) => onChangeCommentType(e.target.value as 'comment' | 'correction')}
                  aria-label="نوع یادداشت"
                  className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs font-medium text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                >
                  <option value="comment">یادداشت فنی</option>
                  <option value="correction">پیشنهاد اصلاح</option>
                </select>
                <input
                  type="text"
                  value={commentBody}
                  onChange={(e) => onChangeCommentBody(e.target.value)}
                  placeholder="نکته تکمیلی یا اصلاح تخصصی خود درباره این فصل را بنویسید..."
                  className="flex-1 rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={postingComment || commentBody.trim().length < 3}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>ثبت</span>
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
                      className="flex items-start justify-between gap-3 rounded-xl border border-[#E6E0D5] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3 text-xs"
                    >
                      <div className="space-y-1">
                        <p className="text-[#6B645B] dark:text-[#8E9BB0]">
                          <strong className="text-[#1A1816] dark:text-[#E8ECF2]">{cm.authorName}</strong>
                          {' · '}
                          {cm.commentType === 'correction' ? 'پیشنهاد اصلاح' : 'یادداشت فنی'}
                          {' · '}
                          {cm.status === 'resolved' ? 'بررسی و بسته شد' : 'باز'}
                        </p>
                        <p className="leading-6 text-[#2C2824] dark:text-[#DCE3EE]">{cm.body}</p>
                      </div>
                      {isOwner && cm.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => onResolveComment(cm.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#C5DEC9] dark:border-[#1E4D36] bg-[#EFF8F1] dark:bg-[#112A1E] px-2.5 py-1 text-[11px] font-semibold text-[#1F6B43] dark:text-[#6EE7B7] hover:bg-[#E1F3E5] dark:hover:bg-[#173A29] cursor-pointer"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>تأیید شد</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Source Origins, Contributors & Rollback History */}
          {activeTab === 'attribution' && (
            <div className="space-y-4">
              {sourceOriginIds && sourceOriginIds.length > 0 && (
                <div
                  data-testid="chapter-source-origins"
                  className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                      شناسه‌های مبدأ پوشش‌داده‌شده ({sourceOriginIds.length.toLocaleString('fa-IR')} منبع)
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowOriginsDetail((v) => !v)}
                      className="text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
                    >
                      {showOriginsDetail ? 'جمع کردن فهرست' : 'نمایش همه شناسه‌ها'}
                    </button>
                  </div>
                  {(showOriginsDetail || sourceOriginIds.length <= 6) && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#5A544C] dark:text-[#A8B3C5]">
                      {sourceOriginIds.map((oid) => (
                        <code
                          key={oid}
                          dir="ltr"
                          className="rounded-md border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]"
                        >
                          {oid}
                        </code>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-4">
                  <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                    <Users className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                    <span>مشارکت‌کنندگان این فصل</span>
                  </div>
                  {contributors.length === 0 ? (
                    <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                      هنوز مشارکتی ثبت نشده است.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-[#3E3934] dark:text-[#CBD5E1]">
                      {contributors.map((c, idx) => (
                        <li
                          key={`${c.email}-${idx}`}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-medium">{c.displayName}</span>
                          <span className="shrink-0 text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                            {c.count.toLocaleString('fa-IR')} بند علمی
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-4">
                  <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                    <History className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                    <span>تاریخچه تغییرات فصل {isOwner ? '(Rollback مالک)' : ''}</span>
                  </div>
                  {recentBatches.length === 0 ? (
                    <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                      تاریخچه‌ای ثبت نشده است.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {recentBatches.map((b) => (
                        <li
                          key={b.ingestBatchId}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-white dark:bg-[#161D27] px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#1A1816] dark:text-[#E8ECF2]">
                              {b.sourceFileName}
                            </p>
                            <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                              {b.contributorName} · {b.unitsCount.toLocaleString('fa-IR')} واحد
                            </p>
                          </div>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => onOwnerRollback(b.ingestBatchId, b.sourceFileName)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] px-2.5 py-1 text-[11px] font-semibold text-[#8C2D2D] dark:text-[#FCA5A5] hover:bg-[#F9DFDF] dark:hover:bg-[#3A1C1C] cursor-pointer"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Rollback</span>
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Internal PDF Viewer Library */}
          {activeTab === 'pdfs' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                    نمایشگر داخلی فایل‌های PDF مرجع
                  </h4>
                  <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                    مطالعه مستقیم PDFهای آپلودشده توسط تیم در محیط اپلیکیشن
                  </p>
                </div>
                {activePdfAsset && (
                  <button
                    type="button"
                    onClick={onCloseInternalPdf}
                    className="text-xs font-semibold text-[#8C2D2D] dark:text-[#FCA5A5] hover:underline cursor-pointer"
                  >
                    بستن نمایشگر PDF
                  </button>
                )}
              </div>

              {pdfAssets.length > 0 ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {pdfAssets.map((pdf) => (
                    <div
                      key={pdf.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                          {pdf.fileName}
                        </p>
                        <p className="truncate text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                          {[pdf.vehicleModel, pdf.ecuModel, pdf.uploaderDisplayName]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenInternalPdf(pdf)}
                        className="shrink-0 whitespace-nowrap rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] cursor-pointer"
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
                <div className="overflow-hidden rounded-xl border border-[#D8D2C5] dark:border-[#334155]">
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
            </div>
          )}
        </div>
      )}
    </section>
  );
};
