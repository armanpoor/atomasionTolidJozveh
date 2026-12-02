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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="flex flex-col h-[92vh] w-full max-w-7xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Top Bar Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1E3A5F] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                استودیو حاکمیت و مدیریت مهارت‌ها (Skill Studio & HITL Governance)
              </h2>
              <p className="text-xs text-slate-500">
                ثبت، تست دترمینستیک، اعتبارسنجی فیزیک و تایید مهارت‌های بصری هوش مصنوعی با بازگشت نسخه
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>پشتیبان‌گیری JSON</span>
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              <span>بازیابی JSON</span>
              <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
            </label>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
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
                ? 'bg-emerald-50 text-emerald-800 border-b border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-b border-rose-200'
            }`}
          >
            <span>{statusMsg.text}</span>
            <button type="button" onClick={() => setStatusMsg(null)} className="text-xs underline">
              بستن
            </button>
          </div>
        )}

        {/* Studio Navigation Tabs */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6">
          <div className="flex items-center gap-2">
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
                className={`relative py-3.5 px-3 text-xs font-semibold transition-colors flex items-center gap-2 ${
                  activeTab === tabId ? 'text-[#1E3A5F]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>{label}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-mono tabular-nums text-slate-600">
                  {count}
                </span>
                {activeTab === tabId && (
                  <span className="absolute bottom-0 right-0 left-0 h-0.5 bg-[#1E3A5F]" />
                )}
              </button>
            ))}
          </div>

          {activeTab !== 'audit' && (
            <div className="relative w-64">
              <Search className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="جست‌وجوی مهارت..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-slate-300 pr-8 pl-3 py-1.5 text-xs focus:border-[#1E3A5F] focus:outline-hidden"
              />
            </div>
          )}
        </div>

        {/* Modal Main Body */}
        {activeTab === 'audit' ? (
          /* Audit Log Table */
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                رویدادهای رندر و شناسنامه داده‌ها (Render Events Provenance)
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-3">زمان</th>
                      <th className="p-3">عنوان بخش / سند</th>
                      <th className="p-3">شناسه مهارت</th>
                      <th className="p-3">نسخه</th>
                      <th className="p-3">وضعیت رندر</th>
                      <th className="p-3">هش سند (SHA-256)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                    {renderEvents.map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-50">
                        <td className="p-3 text-slate-500 text-[11px]" dir="ltr">
                          {new Date(ev.timestamp).toLocaleTimeString('fa-IR')}
                        </td>
                        <td className="p-3 font-sans font-semibold text-slate-800">{ev.sectionTitle}</td>
                        <td className="p-3 font-bold text-[#1E3A5F]" dir="ltr">{ev.skillId}</td>
                        <td className="p-3" dir="ltr">v{ev.skillVersion}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10.5px] font-sans font-semibold ${
                              ev.status === 'success'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ev.status === 'repaired'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {ev.status === 'success'
                              ? 'رندر موفق'
                              : ev.status === 'repaired'
                                ? 'ترمیم خودکار'
                                : 'خطا / فال‌بک'}
                          </span>
                        </td>
                        <td className="p-3 text-slate-400 text-[11px]" dir="ltr">
                          {ev.uploadHash.slice(0, 12)}...
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                تاریخچه تصمیمات بازبینی مدیر (Skill Review Records)
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-3">زمان</th>
                      <th className="p-3">شناسه مهارت</th>
                      <th className="p-3">نسخه</th>
                      <th className="p-3">تصمیم</th>
                      <th className="p-3">یادداشت مدیر</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {reviews.map((rev) => (
                      <tr key={rev.id} className="hover:bg-slate-50">
                        <td className="p-3 text-slate-500 font-mono text-[11px]" dir="ltr">
                          {new Date(rev.timestamp).toLocaleString('fa-IR')}
                        </td>
                        <td className="p-3 font-mono font-bold text-[#1E3A5F]" dir="ltr">{rev.skillId}</td>
                        <td className="p-3 font-mono" dir="ltr">v{rev.version}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                              rev.decision === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : rev.decision === 'rolled_back'
                                  ? 'bg-purple-100 text-purple-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {rev.decision === 'approved'
                              ? 'تایید و ارتقا'
                              : rev.decision === 'rolled_back'
                                ? 'بازگشت نسخه'
                                : 'غیرفعال‌سازی'}
                          </span>
                        </td>
                        <td className="p-3 text-slate-700">{rev.note}</td>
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
            <div className="w-80 border-l border-slate-200 overflow-y-auto bg-slate-50/50 p-3 space-y-2 shrink-0">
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
                        ? 'border-[#1E3A5F] bg-white shadow-sm ring-1 ring-[#1E3A5F]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="font-bold text-slate-900 truncate">{sk.titleFa}</span>
                      <span className="font-mono text-[11px] text-slate-500" dir="ltr">
                        v{sk.activeVersion}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[#1E3A5F] mb-1.5" dir="ltr">
                      {sk.name}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>کاربرد: {sk.usageCount} بار</span>
                      <span
                        className={`px-1.5 py-0.2 rounded font-semibold ${
                          sk.status === 'approved'
                            ? 'text-emerald-700 bg-emerald-50'
                            : sk.status === 'staging'
                              ? 'text-amber-700 bg-amber-50'
                              : 'text-rose-700 bg-rose-50'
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
                <div className="p-6 text-center text-xs text-slate-400">
                  مهارتی در این بخش یافت نشد.
                </div>
              )}
            </div>

            {/* Main Inspector Pane */}
            {selectedSkill && activeVersionObj ? (
              <div className="flex-1 flex overflow-hidden">
                {/* Left Pane: Config & Schema Editor (dir="ltr") */}
                <div className="w-1/2 border-l border-slate-200 flex flex-col overflow-hidden bg-white">
                  <div className="border-b border-slate-200 px-4 py-3 bg-slate-50 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs">
                      <Code2 className="h-4 w-4 text-[#1E3A5F]" />
                      <span className="font-bold text-slate-800">
                        پیکربندی دکلراتیو، اسکیما و قوانین استخراج
                      </span>
                    </div>
                    {/* Version Selector */}
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-slate-500">نسخه:</span>
                      <select
                        value={selectedVersionNum}
                        onChange={(e) => setSelectedVersionNum(Number(e.target.value))}
                        className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs focus:outline-hidden"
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
                      <div className="flex items-center justify-between mb-1 font-semibold text-slate-700">
                        <span>قوانین تطبیق کلیدواژه‌ای (Classifier Triggers):</span>
                        <span className="text-slate-400 text-[11px] font-mono" dir="ltr">
                          checksum: {activeVersionObj.checksum}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={editableRules}
                        onChange={(e) => setEditableRules(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 p-2 text-xs focus:border-[#1E3A5F] focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <div className="mb-1 font-semibold text-slate-700">
                        اسکیمای اعتبارسنجی دکلراتیو (Zod Schema Config):
                      </div>
                      <textarea
                        value={editableZodConfig}
                        onChange={(e) => setEditableZodConfig(e.target.value)}
                        rows={8}
                        dir="ltr"
                        className="w-full rounded-lg border border-slate-300 p-2 font-mono text-[11px] focus:border-[#1E3A5F] focus:outline-hidden bg-slate-50/50"
                      />
                    </div>

                    <div>
                      <div className="mb-1 font-semibold text-slate-700">
                        داده نمونه جهت آزمون خودکار (Sample Payload):
                      </div>
                      <textarea
                        value={editableSample}
                        onChange={(e) => setEditableSample(e.target.value)}
                        rows={8}
                        dir="ltr"
                        className="w-full rounded-lg border border-slate-300 p-2 font-mono text-[11px] focus:border-[#1E3A5F] focus:outline-hidden bg-slate-50/50"
                      />
                    </div>
                  </div>

                  {/* Governance Action Buttons Bar */}
                  <div className="border-t border-slate-200 p-4 bg-slate-50 space-y-3">
                    <input
                      type="text"
                      placeholder="یادداشت داوری مدیر جهت ثبت در لاگ ممیزی..."
                      value={feedbackNote}
                      onChange={(e) => setFeedbackNote(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white focus:outline-hidden"
                    />

                    <div className="flex items-center justify-between gap-2">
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

                {/* Right Pane: Live Preview & 4-Case Deterministic Test Suite */}
                <div className="w-1/2 flex flex-col overflow-y-auto bg-white p-5 space-y-5">
                  {/* Test Suite Badges Panel */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-[#1E3A5F]" />
                        <h4 className="text-xs font-bold text-slate-900">
                          بسته آزمون‌های ۴گانه دترمینستیک (Deterministic Safety Gate)
                        </h4>
                      </div>
                      <button
                        type="button"
                        disabled={isRunningTests}
                        onClick={() => activeVersionObj && runTestsForVersion(activeVersionObj)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
                      >
                        <Play className="h-3 w-3" />
                        <span>اجرای مجدد آزمون‌ها</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {testResults.map((t) => (
                        <div
                          key={t.caseName}
                          className={`rounded-lg border p-2.5 flex items-start gap-2 ${
                            t.passed
                              ? 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
                              : 'border-rose-200 bg-rose-50/60 text-rose-950'
                          }`}
                        >
                          {t.passed ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-bold font-mono text-[11px]" dir="ltr">
                              {t.caseName}
                            </div>
                            <div className="text-[10.5px] mt-0.5 leading-tight opacity-80">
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
                      <h4 className="text-xs font-bold text-slate-900">
                        پیش‌نمایش زنده در کاتالوگ کامپوننت‌های نیتیو (Live Preview):
                      </h4>
                      <span className="text-[11px] font-mono text-slate-500" dir="ltr">
                        {activeVersionObj.rendererType}
                      </span>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-2">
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
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                مهارتی را از فهرست سمت راست انتخاب کنید.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
