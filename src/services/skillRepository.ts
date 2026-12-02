import type {
  RenderEvent,
  SkillReviewRecord,
  SkillStatus,
  SkillVersion,
  VisualSkill,
} from '../types/skill';
import { computeDeterministicChecksum } from './skillValidator';

export interface ISkillRepository {
  getSkills(filter?: { status?: SkillStatus; search?: string }): Promise<VisualSkill[]>;
  getSkillById(id: string): Promise<VisualSkill | null>;
  saveSkill(skill: VisualSkill): Promise<void>;
  promoteVersion(skillId: string, versionNumber: number, note?: string): Promise<VisualSkill>;
  rollbackVersion(skillId: string, targetVersion: number, note?: string): Promise<VisualSkill>;
  setSkillStatus(skillId: string, status: SkillStatus, note?: string): Promise<VisualSkill>;
  logReview(review: SkillReviewRecord): Promise<void>;
  getReviews(skillId?: string): Promise<SkillReviewRecord[]>;
  logRenderEvent(event: RenderEvent): Promise<void>;
  getRenderEvents(limit?: number): Promise<RenderEvent[]>;
  exportRegistryJson(): Promise<string>;
  importRegistryJson(jsonStr: string): Promise<{ importedSkills: number; importedReviews: number }>;
}

/**
 * 3 Immutable Pre-Seeded Approved Built-In Skills
 */
export const BUILT_IN_APPROVED_SKILLS: VisualSkill[] = [
  {
    id: 'dyno-graph-analyzer',
    name: 'dyno-graph-analyzer',
    titleFa: 'تحلیل‌گر تخصصی نمودارهای داینو (توان، گشتاور، بوست و AFR)',
    description: 'رسم چندمحوره هماهنگ دور موتور (RPM) در برابر توان، گشتاور، بوست توربو و نسبت سوخت با کراس‌اور فیزیکی.',
    domainTags: ['dyno', 'horsepower', 'torque', 'afr', 'boost', 'crossover'],
    status: 'approved',
    activeVersion: 1,
    usageCount: 42,
    createdBy: 'system',
    approvedBy: 'Admin (System Pre-seed)',
    updatedAt: new Date().toISOString(),
    versions: [
      {
        version: 1,
        checksum: computeDeterministicChecksum('dyno-graph-analyzer-v1'),
        changelog: 'نسخه پایه نیتیو با هماهنگی ۴ محور و محاسبه دترمینستیک تقاطع گشتاور/توان.',
        routeType: 'A_QUANTITATIVE',
        rendererType: 'native-dyno',
        classifierRules: [
          'داینو',
          'dyno',
          'اسب بخار',
          'hp',
          'گشتاور',
          'torque',
          'تست داینامومتر',
          'پیک توان',
          'ریمپ استیج',
          'afr',
          'بوست',
        ],
        extractionSpec: 'دور موتور (RPM)، توان فابریک و ریمپ (HP)، گشتاور (Nm یا lb-ft)، و در صورت وجود بوست و AFR را استخراج کن.',
        zodSchemaConfig: {
          peakTunedHp: { type: 'number', min: 10, max: 2500, required: true },
          peakStockHp: { type: 'number', min: 10, max: 2500, required: true },
          peakTunedTorqueNm: { type: 'number', min: 20, max: 3000, required: true },
          peakStockTorqueNm: { type: 'number', min: 20, max: 3000, required: true },
          torqueUnit: { type: 'string', required: false },
          points: { type: 'array', required: true },
        },
        samplePayload: {
          stageLabel: 'Stage 1 Remap',
          peakTunedHp: 128.4,
          peakStockHp: 105.0,
          peakTunedTorqueNm: 172.5,
          peakStockTorqueNm: 142.0,
          torqueUnit: 'Nm',
          points: [
            { rpm: 2000, stockHp: 42, tunedHp: 48, stockTorqueNm: 120, tunedTorqueNm: 138, stockAfr: 14.5, tunedAfr: 13.8 },
            { rpm: 3000, stockHp: 68, tunedHp: 78, stockTorqueNm: 138, tunedTorqueNm: 162, stockAfr: 14.2, tunedAfr: 13.2 },
            { rpm: 4000, stockHp: 88, tunedHp: 104, stockTorqueNm: 142, tunedTorqueNm: 172.5, stockAfr: 13.8, tunedAfr: 12.8 },
            { rpm: 5000, stockHp: 102, tunedHp: 124, stockTorqueNm: 136, tunedTorqueNm: 168, stockAfr: 13.2, tunedAfr: 12.5 },
            { rpm: 5800, stockHp: 105, tunedHp: 128.4, stockTorqueNm: 122, tunedTorqueNm: 151, stockAfr: 12.9, tunedAfr: 12.4 },
            { rpm: 6500, stockHp: 96, tunedHp: 118, stockTorqueNm: 101, tunedTorqueNm: 126, stockAfr: 12.6, tunedAfr: 12.1 },
          ],
        },
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  },
  {
    id: 'winols-calibration-map',
    name: 'winols-calibration-map',
    titleFa: 'نمایشگر مپ‌های کالیبراسیون و جداول ایسیو در WinOLS',
    description: 'نمایش سه‌گانه مپ‌های کالیبراسیون ایسیو: جدول هگز/دسیمال LTR، نقشه حرارتی دوبعدی و مش سه‌بعدی.',
    domainTags: ['winols', 'damos', 'calibration', 'ecu_map', 'hex', 'ignition_advance', 'injection'],
    status: 'approved',
    activeVersion: 1,
    usageCount: 38,
    createdBy: 'system',
    approvedBy: 'Admin (System Pre-seed)',
    updatedAt: new Date().toISOString(),
    versions: [
      {
        version: 1,
        checksum: computeDeterministicChecksum('winols-calibration-map-v1'),
        changelog: 'نسخه پایه هگز/دسیمال LTR و هیت‌مپ یکپارچه با کنترل اختلاف مقادیر ریمپ.',
        routeType: 'A_QUANTITATIVE',
        rendererType: 'native-winols',
        classifierRules: [
          'winols',
          'مپ ایسیو',
          'جدول کالیبراسیون',
          'جرقه',
          'پاشش',
          'آدرس هگز',
          'دیکود دامپ',
          'دورانگاشت',
          'فاکتور افست',
          'spark advance',
          'injection table',
        ],
        extractionSpec: 'آدرس هگز مپ، فاکتور و افست تبدیل، محورهای RPM و بار، و ماتریس مقادیر فابریک و ریمپ را استخراج کن.',
        zodSchemaConfig: {
          mapCode: { type: 'string', required: true },
          hexAddress: { type: 'string', required: true },
          factorOffset: { type: 'string', required: false },
          unit: { type: 'string', required: true },
          rpmAxis: { type: 'array', required: true },
          loadAxis: { type: 'array', required: true },
          tunedMatrix: { type: 'matrix', required: true },
        },
        samplePayload: {
          mapCode: 'KFZW / Spark Advance Base',
          hexAddress: '0x14E20',
          factorOffset: 'Factor: 0.75 / Offset: 0.0',
          unit: '° BTDC',
          rpmAxis: [1000, 1500, 2000, 3000, 4500, 6000],
          loadAxis: [20, 40, 60, 80, 100],
          stockMatrix: [
            [22, 25, 29, 34, 38, 41],
            [18, 22, 26, 31, 35, 38],
            [14, 18, 22, 27, 31, 34],
            [10, 14, 18, 23, 27, 30],
            [6, 10, 14, 19, 23, 26],
          ],
          tunedMatrix: [
            [23.5, 26.5, 30.5, 35.5, 39.5, 42.5],
            [19.5, 23.5, 28.0, 33.0, 37.0, 40.0],
            [15.5, 19.5, 24.0, 29.5, 33.5, 36.5],
            [11.5, 15.5, 20.0, 25.5, 29.5, 32.5],
            [8.0, 12.0, 16.5, 21.5, 25.5, 28.5],
          ],
        },
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  },
  {
    id: 'ecu-diagnostic-flow',
    name: 'ecu-diagnostic-flow',
    titleFa: 'جریان عیب‌یابی دیاگ، درخت تصمیم DTC و توپولوژی شبکه CAN',
    description: 'ترسیم دیاگرام‌های فنی Mermaid برای معماری ارتباطی شبکه خودرو و مراحل قدم‌به‌قدم عیب‌یابی خطاهای ایسیو.',
    domainTags: ['diagram', 'dtc', 'troubleshooting', 'can_bus', 'pinout', 'sensors', 'mermaid'],
    status: 'approved',
    activeVersion: 1,
    usageCount: 29,
    createdBy: 'system',
    approvedBy: 'Admin (System Pre-seed)',
    updatedAt: new Date().toISOString(),
    versions: [
      {
        version: 1,
        checksum: computeDeterministicChecksum('ecu-diagnostic-flow-v1'),
        changelog: 'نسخه پایه رندر دکلراتیو Mermaid با سیاست امنیتی strict برای پروتکل‌های CAN و دیاگ.',
        routeType: 'B_DIAGRAM',
        rendererType: 'native-mermaid',
        classifierRules: [
          'دیاگ',
          'عیب‌یابی',
          'کد خطا',
          'dtc',
          'شبکه can',
          'پین‌اوت',
          'سنسور اکسیژن',
          'مدار برقی',
          'درخت تصمیم',
          'فلوچارت',
        ],
        extractionSpec: 'کدهای DTC، علائم خرابی، مراحل تست ولتاژ و مقاومت، و دیاگرام دکلراتیو Mermaid با فرمت flowchart TD را استخراج کن.',
        zodSchemaConfig: {
          title: { type: 'string', required: true },
          dtcCode: { type: 'string', required: false },
          mermaidCode: { type: 'string', required: true },
        },
        declarativeTemplate: `flowchart TD
    A[شروع عیب‌یابی: بررسی خطای P0300] --> B{آیا جرقه شمع‌ها سالم است؟}
    B -- بله --> C[تست فشار ریل سوخت: 3.5 Bar]
    B -- خیر --> D[بررسی کوئل دوبل و اهم وایرها]
    C --> E{آیا انژکتورها پاشش یکنواخت دارند؟}
    E -- خیر --> F[شست‌وشوی انژکتور یا تعویض اورینگ]
    E -- بله --> G[بررسی عدم مکش هوای کاذب از منیفولد]`,
        samplePayload: {
          title: 'الگوریتم عیب‌یابی میس‌فایر چندسیلندر (DTC P0300)',
          dtcCode: 'P0300',
          mermaidCode: `flowchart TD
    A[شروع عیب‌یابی: بررسی خطای P0300] --> B{آیا جرقه شمع‌ها سالم است؟}
    B -- بله --> C[تست فشار ریل سوخت: 3.5 Bar]
    B -- خیر --> D[بررسی کوئل دوبل و اهم وایرها]
    C --> E{آیا انژکتورها پاشش یکنواخت دارند؟}
    E -- خیر --> F[شست‌وشوی انژکتور یا تعویض اورینگ]
    E -- بله --> G[بررسی عدم مکش هوای کاذب از منیفولد]`,
        },
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  },
];

const SKILL_STORAGE_KEY = 'ais_visual_skills_registry_v1';
const REVIEWS_STORAGE_KEY = 'ais_skill_reviews_v1';
const RENDER_EVENTS_STORAGE_KEY = 'ais_render_events_v1';

export class LocalSkillRepository implements ISkillRepository {
  private memorySkills: Map<string, VisualSkill> = new Map();
  private memoryReviews: SkillReviewRecord[] = [];
  private memoryRenderEvents: RenderEvent[] = [];

  constructor() {
    this.init();
  }

  private init(): void {
    // Load pre-seeds
    for (const s of BUILT_IN_APPROVED_SKILLS) {
      this.memorySkills.set(s.id, { ...s });
    }

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const rawSkills = window.localStorage.getItem(SKILL_STORAGE_KEY);
        if (rawSkills) {
          const parsed = JSON.parse(rawSkills) as VisualSkill[];
          for (const s of parsed) {
            this.memorySkills.set(s.id, s);
          }
        }
        const rawReviews = window.localStorage.getItem(REVIEWS_STORAGE_KEY);
        if (rawReviews) {
          this.memoryReviews = JSON.parse(rawReviews) as SkillReviewRecord[];
        }
        const rawEvents = window.localStorage.getItem(RENDER_EVENTS_STORAGE_KEY);
        if (rawEvents) {
          this.memoryRenderEvents = JSON.parse(rawEvents) as RenderEvent[];
        }
      } catch {
        // Fallback to memory
      }
    }
  }

  private persist(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const skillsArr = Array.from(this.memorySkills.values());
        window.localStorage.setItem(SKILL_STORAGE_KEY, JSON.stringify(skillsArr));
        window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(this.memoryReviews));
        window.localStorage.setItem(
          RENDER_EVENTS_STORAGE_KEY,
          JSON.stringify(this.memoryRenderEvents.slice(-200)) // Keep recent 200 events
        );
      } catch {
        // Ignored
      }
    }
  }

  async getSkills(filter?: { status?: SkillStatus; search?: string }): Promise<VisualSkill[]> {
    let list = Array.from(this.memorySkills.values());

    if (filter?.status) {
      list = list.filter((s) => s.status === filter.status);
    }
    if (filter?.search) {
      const q = filter.search.toLowerCase().trim();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.titleFa.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.domainTags.some((t) => t.toLowerCase().includes(q))
      );
    }

    return list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async getSkillById(id: string): Promise<VisualSkill | null> {
    return this.memorySkills.get(id) || null;
  }

  async saveSkill(skill: VisualSkill): Promise<void> {
    skill.updatedAt = new Date().toISOString();
    this.memorySkills.set(skill.id, skill);
    this.persist();
  }

  async promoteVersion(
    skillId: string,
    versionNumber: number,
    note = 'تایید و ارتقای نسخه توسط مدیر'
  ): Promise<VisualSkill> {
    const skill = this.memorySkills.get(skillId);
    if (!skill) throw new Error(`مهارت با شناسه ${skillId} یافت نشد.`);

    const targetVer = skill.versions.find((v) => v.version === versionNumber);
    if (!targetVer) throw new Error(`نسخه شماره ${versionNumber} در مهارت یافت نشد.`);

    skill.status = 'approved';
    skill.activeVersion = versionNumber;
    skill.approvedBy = 'Admin';
    skill.updatedAt = new Date().toISOString();

    await this.logReview({
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      skillId,
      version: versionNumber,
      decision: 'approved',
      note,
      timestamp: new Date().toISOString(),
    });

    this.persist();
    return skill;
  }

  async rollbackVersion(
    skillId: string,
    targetVersion: number,
    note = 'بازگشت به نسخه پیشین توسط مدیر'
  ): Promise<VisualSkill> {
    const skill = this.memorySkills.get(skillId);
    if (!skill) throw new Error(`مهارت با شناسه ${skillId} یافت نشد.`);

    const targetVer = skill.versions.find((v) => v.version === targetVersion);
    if (!targetVer) throw new Error(`نسخه شماره ${targetVersion} در مهارت یافت نشد.`);

    skill.activeVersion = targetVersion;
    skill.updatedAt = new Date().toISOString();

    await this.logReview({
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      skillId,
      version: targetVersion,
      decision: 'rolled_back',
      note,
      timestamp: new Date().toISOString(),
    });

    this.persist();
    return skill;
  }

  async setSkillStatus(skillId: string, status: SkillStatus, note = ''): Promise<VisualSkill> {
    const skill = this.memorySkills.get(skillId);
    if (!skill) throw new Error(`مهارت با شناسه ${skillId} یافت نشد.`);

    skill.status = status;
    skill.updatedAt = new Date().toISOString();

    await this.logReview({
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      skillId,
      version: skill.activeVersion,
      decision: status === 'approved' ? 'approved' : status === 'disabled' ? 'disabled' : 'rejected',
      note: note || `تغییر وضعیت به ${status}`,
      timestamp: new Date().toISOString(),
    });

    this.persist();
    return skill;
  }

  async logReview(review: SkillReviewRecord): Promise<void> {
    this.memoryReviews.unshift(review);
    this.persist();
  }

  async getReviews(skillId?: string): Promise<SkillReviewRecord[]> {
    if (skillId) {
      return this.memoryReviews.filter((r) => r.skillId === skillId);
    }
    return [...this.memoryReviews];
  }

  async logRenderEvent(event: RenderEvent): Promise<void> {
    this.memoryRenderEvents.unshift(event);
    if (this.memoryRenderEvents.length > 500) {
      this.memoryRenderEvents.pop();
    }
    // Also increment usage count on the skill
    const skill = this.memorySkills.get(event.skillId);
    if (skill && event.status === 'success') {
      skill.usageCount = (skill.usageCount || 0) + 1;
    }
    this.persist();
  }

  async getRenderEvents(limit = 100): Promise<RenderEvent[]> {
    return this.memoryRenderEvents.slice(0, limit);
  }

  async exportRegistryJson(): Promise<string> {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      skills: Array.from(this.memorySkills.values()),
      reviews: this.memoryReviews,
    };
    return JSON.stringify(payload, null, 2);
  }

  async importRegistryJson(
    jsonStr: string
  ): Promise<{ importedSkills: number; importedReviews: number }> {
    const parsed = JSON.parse(jsonStr) as {
      skills?: VisualSkill[];
      reviews?: SkillReviewRecord[];
    };

    let importedSkills = 0;
    if (Array.isArray(parsed.skills)) {
      for (const s of parsed.skills) {
        if (s.id && s.name && Array.isArray(s.versions)) {
          this.memorySkills.set(s.id, s);
          importedSkills++;
        }
      }
    }

    let importedReviews = 0;
    if (Array.isArray(parsed.reviews)) {
      for (const r of parsed.reviews) {
        if (r.id && r.skillId) {
          this.memoryReviews.push(r);
          importedReviews++;
        }
      }
    }

    this.persist();
    return { importedSkills, importedReviews };
  }
}

export const skillRepository = new LocalSkillRepository();
