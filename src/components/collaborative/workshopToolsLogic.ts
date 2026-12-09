import type { WorkshopDrawerTab } from './WorkshopToolsDrawer';

export type WorkshopToolGroupId =
  | 'reference_decoder'
  | 'calculators_math'
  | 'safety_triage';

export interface WorkshopToolOption {
  id: WorkshopDrawerTab;
  groupId: WorkshopToolGroupId;
  labelFa: string;
  shortLabelFa: string;
  testId: string;
  isDangerAccent?: boolean;
}

export interface WorkshopToolGroup {
  id: WorkshopToolGroupId;
  titleFa: string;
  shortTitleFa: string;
  tools: WorkshopToolOption[];
}

export const WORKSHOP_TOOL_GROUPS: readonly WorkshopToolGroup[] = [
  {
    id: 'reference_decoder',
    titleFa: '۱. برگه تقلب و کدخوان',
    shortTitleFa: '۱. تقلب و کدخوان',
    tools: [
      {
        id: 'cheatsheet',
        groupId: 'reference_decoder',
        labelFa: 'برگه تقلب هگز',
        shortLabelFa: 'برگه تقلب هگز',
        testId: 'workshop-tab-cheatsheet',
      },
      {
        id: 'decoder',
        groupId: 'reference_decoder',
        labelFa: 'کدخوان زیمنس و چک‌لیست ضدبریک',
        shortLabelFa: 'کدخوان زیمنس و ضدبریک',
        testId: 'workshop-tab-decoder',
      },
    ],
  },
  {
    id: 'calculators_math',
    titleFa: '۲. ماشین‌حساب و بافر/Bilinear',
    shortTitleFa: '۲. محاسبات و بافر',
    tools: [
      {
        id: 'calculator',
        groupId: 'calculators_math',
        labelFa: 'ماشین‌حساب کالیبراسیون',
        shortLabelFa: 'ماشین‌حساب (۱۰ فرمول)',
        testId: 'workshop-tab-calculator',
      },
      {
        id: 'buffer_endian',
        groupId: 'calculators_math',
        labelFa: 'بافر/اندیان، Base Map و شمع',
        shortLabelFa: 'بافر/اندیان و Base Map',
        testId: 'workshop-tab-buffer-endian',
      },
      {
        id: 'diag_reverse',
        groupId: 'calculators_math',
        labelFa: 'معکوس دیاگ + Bilinear 2D',
        shortLabelFa: 'معکوس دیاگ + Bilinear',
        testId: 'workshop-tab-diag-reverse',
      },
    ],
  },
  {
    id: 'safety_triage',
    titleFa: '۳. چک‌لیست ایمنی و تریاژ بحران',
    shortTitleFa: '۳. ایمنی و بحران',
    tools: [
      {
        id: 'preremap',
        groupId: 'safety_triage',
        labelFa: 'چک‌لیست ۱۱گانه و Live Data',
        shortLabelFa: 'چک‌لیست پیش از ریمپ',
        testId: 'workshop-tab-preremap',
      },
      {
        id: 'post_remap_crisis',
        groupId: 'safety_triage',
        labelFa: 'بحران ریمپ، Idle 2×2 و شمع',
        shortLabelFa: 'بحران ریمپ و Idle 2×2',
        testId: 'workshop-tab-post-remap-crisis',
        isDangerAccent: true,
      },
    ],
  },
];

export function resolveWorkshopGroupForTab(tab: WorkshopDrawerTab): WorkshopToolGroupId {
  for (const group of WORKSHOP_TOOL_GROUPS) {
    if (group.tools.some((t) => t.id === tab)) {
      return group.id;
    }
  }
  return 'reference_decoder';
}

export function getWorkshopToolOption(tab: WorkshopDrawerTab): WorkshopToolOption {
  for (const group of WORKSHOP_TOOL_GROUPS) {
    const found = group.tools.find((t) => t.id === tab);
    if (found) return found;
  }
  return WORKSHOP_TOOL_GROUPS[0].tools[0];
}
