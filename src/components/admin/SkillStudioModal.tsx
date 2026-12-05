import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  Download,
  Eye,
  FileCode,
  History,
  Layers,
  Play,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { skillRepository } from '../../services/skillRepository';
import {
  computeDeterministicChecksum,
  runDeterministicSkillTestSuite,
} from '../../services/skillValidator';
import type {
  RenderEvent,
  SkillReviewRecord,
  SkillStatus,
  SkillTestResult,
  SkillVersion,
  VisualSkill,
} from '../../types/skill';
import { AdaptiveVisualRenderer } from '../visual/AdaptiveVisualRenderer';

interface SkillStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SkillStudioModal({ isOpen, onClose }: SkillStudioModalProps) {
  const [activeTab, setActiveTab] = useState<'approved' | 'staging' | 'disabled' | 'audit'>(
    'approved'
  );
  const [skills, setSkills] = useState<VisualSkill[]>([]);
  const [selectedSkill, setSelectedSkill] = useState<VisualSkill | null>(null);
  const [selectedVersionNum, setSelectedVersionNum] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [reviews, setReviews] = useState<SkillReviewRecord[]>([]);
  const [renderEvents, setRenderEvents] = useState<RenderEvent[]>([]);

  // Testing & Inspection State
  const [testResults, setTestResults] = useState<SkillTestResult[]>([]);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(
    null
  );

  // Editable JSON fields in inspector
  const [editableZodConfig, setEditableZodConfig] = useState('');
  const [editableSample, setEditableSample] = useState('');
  const [editableRules, setEditableRules] = useState('');

  // Load registry data
  const refreshRegistry = async () => {
    const list = await skillRepository.getSkills();
    setSkills(list);
    const revs = await skillRepository.getReviews();
    setReviews(revs);
    const events = await skillRepository.getRenderEvents(80);
    setRenderEvents(events);

    if (selectedSkill) {
      const refreshed = list.find((s) => s.id === selectedSkill.id);
      if (refreshed) {
        setSelectedSkill(refreshed);
      }
    } else if (list.length > 0) {
      setSelectedSkill(list[0]);
      setSelectedVersionNum(list[0].activeVersion);
    }
  };

  useEffect(() => {
    if (isOpen) {
      refreshRegistry();
    }
  }, [isOpen]);

  // Sync selected skill and version to inspector
  useEffect(() => {
    if (!selectedSkill) return;
    const v =
      selectedSkill.versions.find((item) => item.version === selectedVersionNum) ||
      selectedSkill.versions[0];
    if (v) {
      setEditableZodConfig(JSON.stringify(v.zodSchemaConfig, null, 2));
      setEditableSample(JSON.stringify(v.samplePayload, null, 2));
      setEditableRules(v.classifierRules.join(', '));
      // Run initial test
      runTestsForVersion(v);
    }
  }, [selectedSkill?.id, selectedVersionNum]);

  const activeVersionObj = useMemo(() => {
    if (!selectedSkill) return null;
    return (
      selectedSkill.versions.find((v) => v.version === selectedVersionNum) ||
      selectedSkill.versions[0]
    );
  }, [selectedSkill, selectedVersionNum]);

  const runTestsForVersion = async (version: SkillVersion) => {
    setIsRunningTests(true);
    try {
      const results = await runDeterministicSkillTestSuite(version);
      setTestResults(results);
    } finally {
      setIsRunningTests(false);
    }
  };

  const allTestsPassed = useMemo(() => {
    return testResults.length === 4 && testResults.every((r) => r.passed);
  }, [testResults]);

  // Tab Filtering
  const filteredSkills = useMemo(() => {
    return skills.filter((s) => {
      const matchTab =
        activeTab === 'approved'
          ? s.status === 'approved'
          : activeTab === 'staging'
            ? s.status === 'staging'
            : activeTab === 'disabled'
              ? s.status === 'disabled'
              : true;

      const matchSearch =
        !searchQuery ||
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.titleFa.includes(searchQuery);

      return matchTab && matchSearch;
    });
  }, [skills, activeTab, searchQuery]);

  // Governance Action: Approve & Promote to Approved
  const handleApprove = async () => {
    if (!selectedSkill || !activeVersionObj) return;
    if (!allTestsPassed) {
      setStatusMsg({
        text: 'خطا: تایید مهارت مسدود است زیرا حداقل یکی از آزمون‌های ۴گانه امنیتی/فیزیکی رد شده است.',
        type: 'error',
      });
      return;
    }

    try {
      await skillRepository.promoteVersion(
        selectedSkill.id,
        activeVersionObj.version,
        feedbackNote || 'تایید نسخه توسط مدیر در استودیو حاکمیت مهارت‌ها'
      );
      setStatusMsg({ text: `مهارت «${selectedSkill.titleFa}» با موفقیت منتشر و فعال شد.`, type: 'success' });
      setFeedbackNote('');
      await refreshRegistry();
    } catch (err) {
      setStatusMsg({ text: `خطا در تایید: ${err instanceof Error ? err.message : String(err)}`, type: 'error' });
    }
  };

  // Governance Action: Rollback Version
  const handleRollback = async (verNum: number) => {
    if (!selectedSkill) return;
    try {
      await skillRepository.rollbackVersion(
        selectedSkill.id,
        verNum,
        `بازگشت اضطراری به نسخه ${verNum}`
      );
      setSelectedVersionNum(verNum);
      setStatusMsg({ text: `نسخه فعال به نسخه ${verNum} بازگردانده شد.`, type: 'success' });
      await refreshRegistry();
    } catch (err) {
      setStatusMsg({ text: `خطا در بازگشت نسخه: ${err instanceof Error ? err.message : String(err)}`, type: 'error' });
    }
  };

  // Governance Action: Kill-Switch / Disable
  const handleKillSwitch = async () => {
    if (!selectedSkill) return;
    const nextStatus: SkillStatus = selectedSkill.status === 'disabled' ? 'approved' : 'disabled';
    try {
      await skillRepository.setSkillStatus(
        selectedSkill.id,
        nextStatus,
        nextStatus === 'disabled' ? 'توقف اضطراری مهارت (Kill-Switch)' : 'فعال‌سازی مجدد'
      );
      setStatusMsg({
        text: nextStatus === 'disabled' ? 'مهارت با موفقیت غیرفعال شد.' : 'مهارت مجدداً فعال شد.',
        type: 'success',
      });
      await refreshRegistry();
    } catch (err) {
      setStatusMsg({ text: `خطا در تغییر وضعیت: ${err instanceof Error ? err.message : String(err)}`, type: 'error' });
    }
  };

  // Export Registry JSON
  const handleExportJson = async () => {
    const json = await skillRepository.exportRegistryJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skill-registry-backup-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Import Registry JSON
  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const text = ev.target?.result as string;
        const res = await skillRepository.importRegistryJson(text);
        setStatusMsg({
          text: `پشتیبان بازیابی شد: ${res.importedSkills} مهارت و ${res.importedReviews} لاگ ارزیابی وارد شدند.`,
          type: 'success',
        });
        await refreshRegistry();
      } catch (err) {
        setStatusMsg({ text: 'خطا در بارگذاری فایل پشتیبان JSON', type: 'error' });
      }
    };
    reader.readAsText(file);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="flex flex-col h-[92vh] w-full max-w-7xl rounded-2xl bg-white dark:bg-[#161D27] text-slate-900 dark:text-[#E8ECF2] shadow-2xl border border-slate-200 dark:border-[#263142] overflow-hidden">
        {/* Top Bar Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#263142] bg-slate-50 dark:bg-[#111720] px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#E8ECF2] truncate">
                استودیو حاکمیت و مدیریت مهارت‌ها (Skill Studio & HITL Governance)
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8E9BB0] truncate">
                ثبت، تست دترمینستیک، اعتبارسنجی فیزیک و تایید مهارت‌های بصری هوش مصنوعی با بازگشت نسخه
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1A2332] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-50 dark:hover:bg-[#233044] transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>پشتیبان‌گیری JSON</span>
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1A2332] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-50 dark:hover:bg-[#233044] transition-colors cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              <span>بازیابی JSON</span>
              <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
            </label>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن استودیو مهارت‌ها"
              className="p-1.5 rounded-lg text-slate-500 dark:text-[#A8B3C5] hover:text-slate-800 dark:hover:text-[#E8ECF2] hover:bg-slate-200 dark:hover:bg-[#232E3E] transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Status Toast Message */}
        {statusMsg && (
          <div
            className={`px-6 py-2 text-xs font-semibold flex items-center justify-between ${
              statusMsg.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-b border-emerald-200 dark:border-emerald-900'
                : 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border-b border-rose-200 dark:border-rose-900'
            }`}
          >
            <span>{statusMsg.text}</span>
            <button type="button" onClick={() => setStatusMsg(null)} className="text-xs underline cursor-pointer">
              بستن
            </button>
          </div>
        )}

        {/* Studio Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-[#263142] bg-white dark:bg-[#161D27] px-5">
          <div className="flex items-center gap-2 overflow-x-auto">
            {(
              [
                ['approved', 'فعال و تاییدشده (Approved)', skills.filter((s) => s.status === 'approved').length],
                ['staging', 'در انتظار تایید (Staging)', skills.filter((s) => s.status === 'staging').length],
                ['disabled', 'غیرفعال (Disabled)', skills.filter((s) => s.status === 'disabled').length],
                ['audit', 'گزارش رندر و بازبینی (Audit Log)', renderEvents.length],
              ] as const
            ).map(([tabId, label, count]) => (
              <button
                key={tabId}
                data-testid={`skill-tab-${tabId}`}
                type="button"
                onClick={() => {
                  setActiveTab(tabId);
                  const firstOfTab = skills.find((s) => s.status === tabId);
                  if (firstOfTab) {
                    setSelectedSkill(firstOfTab);
                    setSelectedVersionNum(firstOfTab.activeVersion);
                  }
                }}
                className={`relative shrink-0 whitespace-nowrap py-3.5 px-3 text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
                  activeTab === tabId
                    ? 'text-[#1E3A5F] dark:text-[#7EB3F5]'
                    : 'text-slate-500 dark:text-[#8E9BB0] hover:text-slate-800 dark:hover:text-[#E8ECF2]'
                }`}
              >
                <span>{label}</span>
                <span className="rounded-full bg-slate-100 dark:bg-[#232E3E] px-2 py-0.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-[#CBD5E1]">
                  {count}
                </span>
                {activeTab === tabId && (
                  <span className="absolute bottom-0 right-0 left-0 h-0.5 bg-[#1E3A5F] dark:bg-[#7EB3F5]" />
                )}
              </button>
            ))}
          </div>

          {activeTab !== 'audit' && (
            <div className="relative w-64 py-1.5">
              <Search className="pointer-events-none absolute right-3 top-4 h-3.5 w-3.5 text-slate-400 dark:text-[#8E9BB0]" />
              <input
                type="text"
                placeholder="جست‌وجوی مهارت..."
                aria-label="جست‌وجوی مهارت"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0D1117] text-slate-900 dark:text-[#E8ECF2] placeholder:text-slate-400 dark:placeholder:text-[#8E9BB0] pr-8 pl-3 py-1.5 text-xs focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-hidden"
              />
            </div>
          )}
        </div>

        {/* Modal Main Body */}
        {activeTab === 'audit' ? (
          /* Audit Log Table */
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-white dark:bg-[#0D1117]">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-[#E8ECF2] mb-2">
                رویدادهای رندر و شناسنامه داده‌ها (Render Events Provenance)
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#263142]">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-100 dark:bg-[#161D27] text-slate-700 dark:text-[#CBD5E1] font-bold border-b border-slate-200 dark:border-[#263142]">
                    <tr>
                      <th className="p-3">زمان</th>
                      <th className="p-3">عنوان بخش / سند</th>
                      <th className="p-3">شناسه مهارت</th>
                      <th className="p-3">نسخه</th>
                      <th className="p-3">وضعیت رندر</th>
                      <th className="p-3">هش سند (SHA-256)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#222D3D] bg-white dark:bg-[#111720] font-mono tabular-nums">
                    {renderEvents.map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-50 dark:hover:bg-[#1A2332]">
                        <td className="p-3 text-slate-500 dark:text-[#8E9BB0] text-[11px]" dir="ltr">
                          {new Date(ev.timestamp).toLocaleTimeString('fa-IR')}
                        </td>
                        <td className="p-3 font-sans font-semibold text-slate-800 dark:text-[#E8ECF2]">{ev.sectionTitle}</td>
                        <td className="p-3 font-bold text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">{ev.skillId}</td>
                        <td className="p-3 text-slate-700 dark:text-[#CBD5E1]" dir="ltr">v{ev.skillVersion}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10.5px] font-sans font-semibold ${
                              ev.status === 'success'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : ev.status === 'repaired'
                                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                  : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                            }`}
                          >
                            {ev.status === 'success'
                              ? 'رندر موفق'
                              : ev.status === 'repaired'
                                ? 'ترمیم خودکار'
                                : 'خطا / فال‌بک'}
                          </span>
                        </td>
                        <td className="p-3 text-slate-400 dark:text-[#8E9BB0] text-[11px]" dir="ltr">
                          {ev.uploadHash.slice(0, 12)}...
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-[#E8ECF2] mb-2">
                تاریخچه تصمیمات بازبینی مدیر (Skill Review Records)
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#263142]">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-100 dark:bg-[#161D27] text-slate-700 dark:text-[#CBD5E1] font-bold border-b border-slate-200 dark:border-[#263142]">
                    <tr>
                      <th className="p-3">زمان</th>
                      <th className="p-3">شناسه مهارت</th>
                      <th className="p-3">نسخه</th>
                      <th className="p-3">تصمیم</th>
                      <th className="p-3">یادداشت مدیر</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#222D3D] bg-white dark:bg-[#111720]">
                    {reviews.map((rev) => (
                      <tr key={rev.id} className="hover:bg-slate-50 dark:hover:bg-[#1A2332]">
                        <td className="p-3 text-slate-500 dark:text-[#8E9BB0] font-mono text-[11px]" dir="ltr">
                          {new Date(rev.timestamp).toLocaleString('fa-IR')}
                        </td>
                        <td className="p-3 font-mono font-bold text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">{rev.skillId}</td>
                        <td className="p-3 font-mono text-slate-700 dark:text-[#CBD5E1]" dir="ltr">v{rev.version}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                              rev.decision === 'approved'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : rev.decision === 'rolled_back'
                                  ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300'
                                  : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                            }`}
                          >
                            {rev.decision === 'approved'
                              ? 'تایید و ارتقا'
                              : rev.decision === 'rolled_back'
                                ? 'بازگشت نسخه'
                                : 'غیرفعال‌سازی'}
                          </span>
                        </td>
                        <td className="p-3 text-slate-700 dark:text-[#CBD5E1]">{rev.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* Split-View Inspector */
          <div className="flex-1 flex overflow-hidden">
            {/* Sidebar Skill List */}
            <div className="w-72 xl:w-80 border-l border-slate-200 dark:border-[#263142] overflow-y-auto bg-slate-50/70 dark:bg-[#111720] p-3 space-y-2 shrink-0">
              {filteredSkills.map((sk) => {
                const isSelected = selectedSkill?.id === sk.id;
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => {
                      setSelectedSkill(sk);
                      setSelectedVersionNum(sk.activeVersion);
                    }}
                    className={`w-full text-right p-3 rounded-xl border transition-all text-xs cursor-pointer ${
                      isSelected
                        ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-white dark:bg-[#1A2332] shadow-sm ring-1 ring-[#1E3A5F] dark:ring-[#4F8FEA]'
                        : 'border-slate-200 dark:border-[#263142] bg-white dark:bg-[#161D27] hover:border-slate-300 dark:hover:border-[#3A4B63]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="font-bold text-slate-900 dark:text-[#E8ECF2] truncate">{sk.titleFa}</span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB0]" dir="ltr">
                        v{sk.activeVersion}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[#1E3A5F] dark:text-[#7EB3F5] mb-1.5" dir="ltr">
                      {sk.name}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8E9BB0]">
                      <span>کاربرد: {sk.usageCount} بار</span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-semibold ${
                          sk.status === 'approved'
                            ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60'
                            : sk.status === 'staging'
                              ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60'
                              : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60'
                        }`}
                      >
                        {sk.status === 'approved'
                          ? 'فعال'
                          : sk.status === 'staging'
                            ? 'در انتظار'
                            : 'مسدود'}
                      </span>
                    </div>
                  </button>
                );
              })}
              {filteredSkills.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-400 dark:text-[#8E9BB0]">
                  مهارتی در این بخش یافت نشد.
                </div>
              )}
            </div>

            {/* Main Inspector Pane */}
            {selectedSkill && activeVersionObj ? (
              <div className="flex-1 flex min-w-0 overflow-hidden">
                {/* Config & Schema Editor */}
                <div className="w-1/2 min-w-0 border-l border-slate-200 dark:border-[#263142] flex flex-col overflow-hidden bg-white dark:bg-[#161D27]">
                  <div className="border-b border-slate-200 dark:border-[#263142] px-4 py-3 bg-slate-50 dark:bg-[#111720] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs min-w-0">
                      <Code2 className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                      <span className="font-bold text-slate-800 dark:text-[#E8ECF2] truncate">
                        پیکربندی دکلراتیو، اسکیما و قوانین استخراج
                      </span>
                    </div>
                    {/* Version Selector */}
                    <div className="flex items-center gap-1.5 text-xs shrink-0">
                      <span className="text-slate-500 dark:text-[#8E9BB0]">نسخه:</span>
                      <select
                        aria-label="نسخه مهارت"
                        value={selectedVersionNum}
                        onChange={(e) => setSelectedVersionNum(Number(e.target.value))}
                        className="rounded border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0D1117] text-slate-900 dark:text-[#E8ECF2] px-2 py-1 font-mono text-xs focus:outline-hidden"
                      >
                        {selectedSkill.versions.map((ver) => (
                          <option key={ver.version} value={ver.version}>
                            v{ver.version} {ver.version === selectedSkill.activeVersion ? '(فعال)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                    <div>
                      <div className="flex items-center justify-between mb-1 font-semibold text-slate-700 dark:text-[#CBD5E1]">
                        <span>قوانین تطبیق کلیدواژه‌ای (Classifier Triggers):</span>
                        <span className="text-slate-400 dark:text-[#8E9BB0] text-[11px] font-mono" dir="ltr">
                          checksum: {activeVersionObj.checksum}
                        </span>
                      </div>
                      <input
                        type="text"
                        aria-label="قوانین تطبیق کلیدواژه‌ای"
                        value={editableRules}
                        onChange={(e) => setEditableRules(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0D1117] text-slate-900 dark:text-[#E8ECF2] p-2 text-xs focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <div className="mb-1 font-semibold text-slate-700 dark:text-[#CBD5E1]">
                        اسکیمای اعتبارسنجی دکلراتیو (Zod Schema Config):
                      </div>
                      <textarea
                        aria-label="اسکیمای اعتبارسنجی دکلراتیو"
                        value={editableZodConfig}
                        onChange={(e) => setEditableZodConfig(e.target.value)}
                        rows={8}
                        dir="ltr"
                        className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-slate-50/70 dark:bg-[#0D1117] text-slate-900 dark:text-[#E8ECF2] p-2.5 font-mono text-[11px] leading-relaxed focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <div className="mb-1 font-semibold text-slate-700 dark:text-[#CBD5E1]">
                        داده نمونه جهت آزمون خودکار (Sample Payload):
                      </div>
                      <textarea
                        aria-label="داده نمونه جهت آزمون خودکار"
                        value={editableSample}
                        onChange={(e) => setEditableSample(e.target.value)}
                        rows={8}
                        dir="ltr"
                        className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-slate-50/70 dark:bg-[#0D1117] text-slate-900 dark:text-[#E8ECF2] p-2.5 font-mono text-[11px] leading-relaxed focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  {/* Governance Action Buttons Bar */}
                  <div className="border-t border-slate-200 dark:border-[#263142] p-4 bg-slate-50 dark:bg-[#111720] space-y-3">
                    <input
                      type="text"
                      placeholder="یادداشت داوری مدیر جهت ثبت در لاگ ممیزی..."
                      aria-label="یادداشت داوری مدیر"
                      value={feedbackNote}
                      onChange={(e) => setFeedbackNote(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0D1117] text-slate-900 dark:text-[#E8ECF2] placeholder:text-slate-400 dark:placeholder:text-[#8E9BB0] px-3 py-1.5 text-xs focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-hidden"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {selectedSkill.status === 'staging' && (
                          <button
                            type="button"
                            onClick={handleApprove}
                            disabled={!allTestsPassed}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white transition-colors ${
                              allTestsPassed
                                ? 'bg-emerald-700 hover:bg-emerald-800 cursor-pointer'
                                : 'bg-slate-400 cursor-not-allowed opacity-60'
                            }`}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            <span>تایید و انتشار نسخه جدید (Approve)</span>
                          </button>
                        )}

                        {selectedSkill.activeVersion !== selectedVersionNum && (
                          <button
                            type="button"
                            onClick={() => handleRollback(selectedVersionNum)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-purple-700 hover:bg-purple-800 text-white transition-colors cursor-pointer"
                          >
                            <RotateCcw className="h-4 w-4" />
                            <span>بازگشت به این نسخه (Rollback)</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleKillSwitch}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          selectedSkill.status === 'disabled'
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-rose-600 hover:bg-rose-700 text-white'
                        }`}
                      >
                        <AlertOctagon className="h-4 w-4" />
                        <span>
                          {selectedSkill.status === 'disabled'
                            ? 'رفع توقف و فعال‌سازی'
                            : 'توقف اضطراری (Kill-Switch)'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Preview & 4-Case Deterministic Test Suite */}
                <div className="w-1/2 min-w-0 flex flex-col overflow-y-auto bg-white dark:bg-[#0D1117] p-5 space-y-5">
                  {/* Test Suite Badges Panel */}
                  <div className="rounded-xl border border-slate-200 dark:border-[#263142] bg-slate-50/80 dark:bg-[#161D27] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        <h4 className="text-xs font-bold text-slate-900 dark:text-[#E8ECF2]">
                          بسته آزمون‌های ۴گانه دترمینستیک (Deterministic Safety Gate)
                        </h4>
                      </div>
                      <button
                        type="button"
                        disabled={isRunningTests}
                        onClick={() => activeVersionObj && runTestsForVersion(activeVersionObj)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
                      >
                        <Play className="h-3 w-3" />
                        <span>اجرای مجدد آزمون‌ها</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-2 text-xs">
                      {testResults.map((t) => (
                        <div
                          key={t.caseName}
                          className={`rounded-lg border p-2.5 flex items-start gap-2 ${
                            t.passed
                              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-200'
                              : 'border-rose-200 dark:border-rose-900 bg-rose-50/60 dark:bg-rose-950/35 text-rose-950 dark:text-rose-200'
                          }`}
                        >
                          {t.passed ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="font-bold font-mono text-[11px]" dir="ltr">
                              {t.caseName}
                            </div>
                            <div className="text-[10.5px] mt-0.5 leading-tight opacity-85">
                              {t.details}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Live Render Preview */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-[#E8ECF2]">
                        پیش‌نمایش زنده در کاتالوگ کامپوننت‌های نیتیو (Live Preview):
                      </h4>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-[#8E9BB0]" dir="ltr">
                        {activeVersionObj.rendererType}
                      </span>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-[#263142] bg-white dark:bg-[#131922] p-2">
                      <AdaptiveVisualRenderer
                        payload={{
                          rendererType: activeVersionObj.rendererType,
                          skillId: selectedSkill.id,
                          skillVersion: activeVersionObj.version,
                          status: selectedSkill.status,
                          data: activeVersionObj.samplePayload,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400 dark:text-[#8E9BB0] bg-white dark:bg-[#0D1117]">
                مهارتی را از فهرست سمت راست انتخاب کنید.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
