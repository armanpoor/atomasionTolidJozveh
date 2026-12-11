import type { AutomotiveDomainId } from '../masterEncyclopedia/automotiveDomainEngine.ts';
import type {
  CanonicalDriveBucketKey,
  DriveOrganizationSyncResult,
  DriveTidyingMovePlan,
} from '../googleWorkspace.ts';

export type AccessLevel = 'open_all' | 'email_only' | 'owner_only';

export type DriveDocxSyncJobStatus =
  | 'queued'
  | 'running'
  | 'paused_needs_reauth'
  | 'completed'
  | 'failed';

export type DriveDocxSyncJobPhase =
  | 'queued'
  | 'verifying_drive'
  | 'creating_folders'
  | 'tidying_files'
  | 'syncing_volumes'
  | 'completed'
  | 'paused_needs_reauth'
  | 'failed';

export type DriveDocxSyncVolumeStepStatus =
  | 'pending'
  | 'building_docx'
  | 'uploading_drive'
  | 'completed'
  | 'failed';

export interface DriveDocxSyncVolumeItemState {
  volumeId: string;
  volumeNumber: number;
  title: string;
  docxFileName: string;
  googleDocId: string | null;
  status: DriveDocxSyncVolumeStepStatus;
  fileId?: string;
  webViewLink?: string;
  sizeBytes?: number;
  updated?: boolean;
  error?: string;
  completedAt?: string;
}

export interface DriveDocxSyncJobRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  isOwnerJob: boolean;
  status: DriveDocxSyncJobStatus;
  phase: DriveDocxSyncJobPhase;
  messageFa: string;
  step: number;
  totalSteps: number;
  rootFolderId: string | null;
  rootFolderName: string;
  foldersReady: Record<CanonicalDriveBucketKey, { id: string; name: string }> | null;
  folderPrepDone: boolean;
  filesMovedCount: number;
  movedFiles: DriveTidyingMovePlan[];
  googleDocsMovedCount: number;
  duplicatesFound: Array<{ name: string; count: number; fileIds: string[] }>;
  totalFilesScannedBeforeSync: number;
  existingDocxByName: Record<
    string,
    { id: string; name: string; webViewLink: string; parentId: string }
  >;
  volumes: DriveDocxSyncVolumeItemState[];
  result: DriveOrganizationSyncResult | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
}

export type ContributionStatus = 'added' | 'partial_merge' | 'duplicate' | 'rejected';

export type UploaderType = 'email' | 'guest';

export type ContributionFileCategory =
  | 'text'
  | 'pdf'
  | 'word'
  | 'audio'
  | 'ols'
  | 'kp'
  | 'ecu_definition'
  | 'ecu_binary';

export interface VolumeGoogleDocLink {
  volumeId: string;
  googleDocId: string;
  googleDocUrl: string;
  lastSyncedAt: string;
  syncedByEmail: string;
}

export interface AiTokenUsageLedger {
  personalOutputTokens: number;
  zeroTokenBlockedPersonalCalls: number;
  audioTranscribeTokens: number;
  referenceRefineTokens: number;
  zeroTokenDuplicateSaves: number;
  zeroTokenGatekeeperRejects: number;
  totalAiCalls: number;
  lastUpdatedAt: string;
}

export interface PlatformSettingsRecord {
  id: string;
  enableUserPersonalOutput: boolean;
  accessLibrary: AccessLevel;
  accessDrive: AccessLevel;
  accessDocs: AccessLevel;
  accessSheets: AccessLevel;
  driveRootFolderId: string | null;
  driveRootFolderName: string;
  sheetsSpreadsheetId: string | null;
  sheetsSpreadsheetUrl: string | null;
  sheetsTabName: string;
  volumeDocs: Record<string, VolumeGoogleDocLink>;
  tokenLedger: AiTokenUsageLedger;
  updatedAt: string;
}

export interface TeamContributionRecord {
  id: string;
  ingestBatchId: string | null;
  sourceUploadHash: string;
  uploaderUid: string;
  uploaderEmail: string;
  uploaderDisplayName: string;
  uploaderType: UploaderType;
  fileName: string;
  fileExtension: string;
  fileCategory: ContributionFileCategory;
  vehicleModel: string | null;
  ecuModel: string | null;
  mapList: string | null;
  detectedVolumeId: string | null;
  detectedVolumeTitle: string;
  detectedDomain: string;
  newPercent: number;
  duplicatePercent: number;
  newUnitsCount: number;
  mergedUnitsCount: number;
  duplicateUnitsCount: number;
  status: ContributionStatus;
  statusLabelFa: string;
  reasonFa: string;
  score: number;
  scoreBreakdown: {
    baseNoveltyScore: number;
    winolsBonus: number;
    bountyBonus: number;
  };
  bountyId: string | null;
  driveFileId: string | null;
  driveWebViewLink: string | null;
  driveFolderPath: string | null;
  sheetSynced: boolean;
  tokensUsed: number;
  assetId: string | null;
  createdAt: string;
}

export interface KnowledgeWishlistItem {
  id: string;
  title: string;
  description: string;
  domainId: string;
  vehicleModel: string | null;
  ecuModel: string | null;
  wantedFormat: string; // 'ols' | 'kp' | 'pdf' | 'audio' | 'any'
  bonusScore: number;
  status: 'open' | 'fulfilled';
  fulfilledByEmail: string | null;
  fulfilledContributionId: string | null;
  createdByEmail: string;
  createdAt: string;
}

export interface ChapterCommentItem {
  id: string;
  volumeId: string;
  chapterId: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  authorType: UploaderType;
  commentType: 'comment' | 'correction';
  body: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface TeamUploadedAssetRecord {
  id: string;
  contributionId: string | null;
  fileName: string;
  fileExtension: string;
  fileCategory: ContributionFileCategory;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  vehicleModel: string | null;
  ecuModel: string | null;
  mapList: string | null;
  domainId: string;
  volumeId: string | null;
  uploaderEmail: string;
  uploaderDisplayName: string;
  driveFileId: string | null;
  driveWebViewLink: string | null;
  driveFolderPath: string | null;
  hasLocalPdfPreview: boolean;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  uploaderKey: string;
  displayName: string;
  email: string;
  uploaderType: UploaderType;
  totalScore: number;
  contributionsCount: number;
  acceptedCount: number;
  winolsCount: number;
  avgNewPercent: number;
  specialtyBadgeFa: string;
  topDomain: string;
}

export interface StarterReferenceVolumeSpec {
  id: string;
  volumeNumber: number;
  title: string;
  automotiveDomain: AutomotiveDomainId;
  mappedDomains: AutomotiveDomainId[];
  description: string;
  starterChapters: Array<{
    title: string;
    shortSummary: string;
    pedagogicalRank: number;
  }>;
}

/**
 * The 8 foundational automotive reference books (Volumes 1–8; Volumes 9–10 hold Dyno & WinOLS/Remap masters)
 * created from scratch and grown incrementally via Delta-Merge as team members contribute technical files.
 */
export const STARTER_REFERENCE_VOLUMES: StarterReferenceVolumeSpec[] = [
  {
    id: 'vol-ref-01-engine-mechanics',
    volumeNumber: 1,
    title: 'جلد ۱: مکانیک، ساختار موتور، سوخت‌رسانی و مدیریت حرارتی (PFI / GDI / توربو)',
    automotiveDomain: 'engine_mechanics',
    mappedDomains: ['engine_mechanics'],
    description:
      'ساختار مکانیکی موتورها، تایمینگ و مشخصات پیشرانه‌های ایران (EF7/XU7P/M15/TGDI)، مدارهای سوخت Returnless و فرمول دبی فشار، کمپرس، ناک و مدیریت حرارتی تحت فشار.',
    starterChapters: [
      {
        title: 'اصول مکانیک موتور، تایمینگ، مشخصات پیشرانه‌ها (EF7/XU7P/M15/TGDI) و تست کمپرس',
        shortSummary: 'ساختار سرسیلندر، تایمینگ سوپاپ‌ها، فیلرگیری، جدول مشخصات پیشرانه‌های ایران و آزمون کمپرس خشک و تر.',
        pedagogicalRank: 1,
      },
      {
        title: 'سیستم سوخت‌رسانی (Return / Returnless)، فرمول جذر فشار، دینامیک AFR و لاندا',
        shortSummary: 'مدارهای سوخت برگشت‌دار و بدون برگشت، رابطه دبی انژکتور با جذر اختلاف فشار، PFI در برابر GDI و رژیم‌های پاشش.',
        pedagogicalRank: 2,
      },
      {
        title: 'مدیریت حرارتی موتور، مدار خنک‌کاری تحت فشار، اینترکولر و روغن موتورهای توربوشارژ',
        shortSummary: 'درب رادیاتور تحت فشار، ترموستات، کنترل فن PWM، اینترکولر هوا-به-هوا/آب-به-هوا، گرانروی روغن API SP و احتراق MBT/ناک.',
        pedagogicalRank: 3,
      },
    ],
  },
  {
    id: 'vol-ref-02-electrical-multiplex',
    volumeNumber: 2,
    title: 'جلد ۲: مبانی برق خودرو، سنسورها، عملگرها و شبکه‌های پیشرفته (CAN-FD / DoIP)',
    automotiveDomain: 'electrical_networks',
    mappedDomains: ['electrical_networks'],
    description:
      'مبانی برق خودرو از صفر مطلق، افت ولتاژ، مدار Pull-up/down، تست کوئل و Dwell با اسیلوسکوپ، سنسور MAF فرکانسی و شبکه‌های CAN / LIN / CAN-FD / DoIP.',
    starterChapters: [
      {
        title: 'مبانی برق خودرو از صفر، قانون اهم، افت ولتاژ، سنسورها و تست کوئل با اسیلوسکوپ',
        shortSummary: 'ولتاژ، جریان، مقاومت، مدارهای Pull-up/down، سنسورهای VR و هال، Dwell Time کوئل و MAF فرکانسی.',
        pedagogicalRank: 1,
      },
      {
        title: 'معماری شبکه‌های مالتی‌پلکس، خطوط CAN، پروتکل پرسرعت CAN-FD و دیاگ اترنت DoIP',
        shortSummary: 'مقاومت انتهایی ۶۰/۱۲۰ اهم، فیزیک CAN-H/CAN-L، ارتقا به CAN-FD با فریم ۶۴ بایتی و استاندارد اترنت DoIP ISO 13400.',
        pedagogicalRank: 2,
      },
    ],
  },
  {
    id: 'vol-ref-03-diagnostics-dtc',
    volumeNumber: 3,
    title: 'جلد ۳: عیب‌یابی تخصصی، داده‌های زنده، استانداردهای OBD-II / UDS و درخت هرم DTC',
    automotiveDomain: 'diagnostics_obd',
    mappedDomains: ['diagnostics_obd'],
    description:
      'تحلیل داده‌های زنده (Live Data)، تریم سوخت STFT/LTFT، تفاوت OBD-II با UDS ISO 14229، تست عملگرها و درخت تصمیم‌گیری هرم اولویت برای کدهای P061A/P0011/P0420/P2135/U0100.',
    starterChapters: [
      {
        title: 'تحلیل داده‌های زنده (Live Data)، اصلاح سوخت (STFT / LTFT) و مدهای عیب‌یابی',
        shortSummary: 'بررسی پارامترهای موتور در دور آرام و بار، فشار منیفولد، فریز فریم و بازه‌های مجاز در خودروهای داخلی.',
        pedagogicalRank: 1,
      },
      {
        title: 'استانداردهای تشخیصی OBD-II در برابر UDS (ISO 14229) و تست‌های دوطرفه عملگرها',
        shortSummary: 'مقایسه مدهای OBD با سرویس‌های UDS ($10, $22, $27, $31)، تست‌های دوطرفه اکچویتورها و کنترل روتین.',
        pedagogicalRank: 2,
      },
      {
        title: 'درخت تصمیم‌گیری هرم اولویت و راهنمای کدهای خطای پرتکرار ایران (P061A, P0011, P0420, P2135, U0100)',
        shortSummary: 'سلسله‌مراتب تغذیه->شبکه->سنسور مرجع->عملگر و مراحل گام‌به‌گام رفع خطاهای شایع خودروهای ایرانی.',
        pedagogicalRank: 3,
      },
    ],
  },
  {
    id: 'vol-ref-04-ecu-fundamentals',
    volumeNumber: 4,
    title: 'جلد ۴: معماری سخت‌افزار و تبارشناسی جامع ECU (۶ فصل واحد)، پروگرامرها، ایموبلایزر و ریکاوری بریک',
    automotiveDomain: 'ecu_cybersecurity',
    mappedDomains: ['ecu_cybersecurity'],
    description:
      'معماری پردازنده‌های TriCore / ST10 / MPC، حافظه‌های Flash و EEPROM، ۱۷ درس پروگرامرها، ۶ فصل تبارشناسی جامع ایران و چین، مدهای Boot / Bench / OBD، ایموبلایزر/Immo-Off و ریکاوری بریک.',
    starterChapters: [
      {
        title: 'معماری سخت‌افزاری ECU، حافظه‌های Flash/EEPROM و پین‌اوت',
        shortSummary: 'ساختار برد ECUهای Bosch، Siemens/Continental، Magneti Marelli، Sagem و Valeo.',
        pedagogicalRank: 1,
      },
      {
        title: 'مبانی پروگرامرها، چک‌سام، ایموبلایزر و اصول ایمن خواندن/نوشتن دامپ',
        shortSummary: 'بکاپ کامل Bench/Boot، بررسی HW/SW، قفل امنیتی و ریکاوری بریک.',
        pedagogicalRank: 2,
      },
    ],
  },
  {
    id: 'vol-ref-05-advanced-remap-winols',
    volumeNumber: 5,
    title: 'جلد ۵: مبانی مهندسی ریمپ، باینری/هگز، محوریابی، WinOLS / TNM / DAMOS و زنجیرهٔ گشتاورمدار',
    automotiveDomain: 'remap_foundations',
    mappedDomains: ['remap_foundations', 'remap_tuning'],
    description:
      'چک‌لیست ۱۱گانه پیش از ریمپ، حساب باینری/هگز و Endianness، الفبای محوریابی (FCE6 و تشخیص دستی)، ساختار A2L/DAMOS/KP/TNM، زنجیره گشتاورمدار ۸ ناحیه جرقه و کنترل ناک/EGT.',
    starterChapters: [
      {
        title: 'نقشه‌خوانی حرفه‌ای در WinOLS 2.24 و ساختار Damos / A2L / KP / TNM',
        shortSummary: 'تشخیص جداول 2D/3D، محورهای RPM/Load، ضرایب تبدیل (Factor/Offset) و مپ‌پک‌ها.',
        pedagogicalRank: 3,
      },
      {
        title: 'زنجیرهٔ گشتاورمدار، کالیبراسیون جرقه، بوست، محدودکننده‌ها و چک‌سام',
        shortSummary: 'جداول Torque Request، KFZW، LAMFA، کنترل ناک، BTS/EGT و چک‌سام نهایی.',
        pedagogicalRank: 4,
      },
    ],
  },
  {
    id: 'vol-ref-06-transmission-chassis-ev',
    volumeNumber: 6,
    title: 'جلد ۶: هیدرولیک و عیب‌یابی گیربکس (AT/CVT/DCT)، کنترل پایداری ABS/ESP و شاسی',
    automotiveDomain: 'chassis_brakes',
    mappedDomains: ['transmission_drivetrain', 'chassis_brakes'],
    description:
      'هیدرولیک گیربکس اتوماتیک، تورک‌کانورتر، شیربرقی‌های PWM، راهنمای عیب‌یابی تقه در AL4/CVT/DCT، سیستم‌های ترمز ABS/ESP، ترمز پارک EPB و کالیبراسیون زاویه فرمان SAS.',
    starterChapters: [
      {
        title: 'مبانی هیدرولیک گیربکس اتوماتیک، تورک‌کانورتر، کلاچ TCC و عملکرد شیربرقی‌های PWM',
        shortSummary: 'پمپ روغن، مبدل گشتاور، کلاچ قفل‌کننده، رگلاتور فشار خط و لاجیک تحریک شیربرقی‌های شیفت و خطی.',
        pedagogicalRank: 1,
      },
      {
        title: 'راهنمای عیب‌یابی تقه، گاز هرز و افت فشار در گیربکس‌های AL4/DP0، CVT و دوکلاچه DCT',
        shortSummary: 'شیربرقی‌های BorgWarner در AL4، لغزش تسمه و فشار ثانویه در CVT، داغی کلاچ خشک و کالیبراسیون DCT.',
        pedagogicalRank: 2,
      },
      {
        title: 'سیستم‌های ترمز ABS/ESP، ترمز پارک برقی EPB و فرمان برقی EPS با کالیبراسیون نقطه صفر SAS',
        shortSummary: 'بلوک هیدرولیک ABS، موتور روی کالیپر EPB، فرمان الکتریکی EPS و رویه کالیبراسیون نقطه صفر زاویه فرمان.',
        pedagogicalRank: 3,
      },
    ],
  },
  {
    id: 'vol-ref-07-body-hvac-adas',
    volumeNumber: 7,
    title: 'جلد ۷: نودهای بدنه (BCM/LIN)، تهویه مطبوع (HVAC)، ایمنی (SRS) و سامانه‌های ADAS',
    automotiveDomain: 'body_hvac',
    mappedDomains: ['body_hvac'],
    description:
      'الکترونیک بدنه (BSI/BCM/FN)، شبکه تک‌سیمه LIN، سیستم Keyless/PEPS و تست دزدی برق، تهویه مطبوع دیجیتال HVAC و کمپرسور برقی HV، ایمنی غیرفعال SRS Airbag، پاکسازی قانونی Crash Data و کالیبراسیون استاتیک/دینامیک ADAS.',
    starterChapters: [
      {
        title: 'نودهای الکترونیکی بدنه (BSI / BCM / FN)، شبکه تک‌سیمه LIN، Keyless و تست دزدی برق',
        shortSummary: 'معماری مالتی‌پلکس بدنه، پروتکل LIN ISO 17987، ورود بدون کلید PEPS (125 kHz / 433 MHz) و تست جریان خواب.',
        pedagogicalRank: 1,
      },
      {
        title: 'سیستم تهویه مطبوع (HVAC)، مبردهای R134a/R1234yf، سنسور PT و کمپرسور برقی HV',
        shortSummary: 'ترمودینامیک چرخه تبرید، گیج منیفولد، سنسور فشار PT و قطع WOT، به‌همراه پل کمپرسور برقی POE و پمپ حرارتی جلد ۸.',
        pedagogicalRank: 2,
      },
      {
        title: 'ایمنی کیسه هوا (SRS Airbag)، شبیه‌ساز ۲.۲ اهم، پاکسازی قانونی Crash Data و قطع HV',
        shortSummary: 'اسکوئیب، Clock Spring و Shorting Bar، خطوط قرمز ایمنی جان، پروگرام بنچ و فرمان Pyrofuse جلد ۸.',
        pedagogicalRank: 3,
      },
      {
        title: 'سامانه‌های پیشرفته کمک‌راننده (ADAS SAE 0–5) و کالیبراسیون استاتیک و دینامیک',
        shortSummary: 'سطوح SAE، رادار ۷۷/۲۴ گیگاهرتز و دوربین MPC/لیدار، پیوند ESP/EPS و کالیبراسیون لیزری Thrust Line.',
        pedagogicalRank: 4,
      },
    ],
  },
  {
    id: 'vol-ref-08-hybrid-ev',
    volumeNumber: 8,
    title: 'جلد ۸: فناوری خودروهای هیبریدی و تمام‌الکتریکی (HV Safety / BMS / Inverter / Powertrain)',
    automotiveDomain: 'hybrid_ev',
    mappedDomains: ['hybrid_ev'],
    description:
      'استانداردهای ایمنی ولتاژ بالا ECE R100 (عایق 500Ω/V و LOTO)، معماری هیبرید و برقی VCU/HCU/MCU، پک باتری LFP/NMC و BMS، اینورتر IGBT/SiC، شارژر OBC و ترمز احیاکننده.',
    starterChapters: [
      {
        title: 'استانداردهای ایمنی ولتاژ بالا (HV Safety)، ایزولاسیون ۵۰۰ اهم بر ولت، قفل MSD و کنتاکتورها',
        shortSummary: 'مقررات ECE R100، تجهیزات حفاظت فردی، روش ۵ مرحله‌ای بی‌برق‌سازی، کلید سرویس و مدار Pre-charge.',
        pedagogicalRank: 1,
      },
      {
        title: 'معماری سیستم‌های HEV / PHEV / BEV و کنترلرهای شبکه VCU / HCU / MCU در خودروهای رایج ایران',
        shortSummary: 'سیستم‌های سری، موازی، پلاگین هیبرید و تمام‌الکتریکی، توزیع گشتاور، لاماری، تیگو ۸ پرو e+ و تاکسی‌های برقی.',
        pedagogicalRank: 2,
      },
      {
        title: 'مهندسی پک باتری ولتاژ بالا (LFP / NMC)، سیستم مدیریت BMS، تحلیل SOH/SOC و خطای ایزولاسیون P0AA6',
        shortSummary: 'شیمی سلول‌ها، بالانس پسیو و اکتیو، الگوریتم‌های SOC/SOH و درخت عیب‌یابی تخصصی افت مقاومت عایقی P0AA6.',
        pedagogicalRank: 3,
      },
      {
        title: 'سیستم رانش الکتریکی: اینورتر IGBT/SiC، مبدل کاهنده DC-DC، شارژر داخلی OBC و ترمز احیاکننده',
        shortSummary: 'سوییچینگ توان، تبدیل ولتاژ باتری به ۱۲ ولت، پروتکل‌های شارژ Type 2 و CCS2، فیزیک ترمز ژنراتوری و شارژ مجدد.',
        pedagogicalRank: 4,
      },
    ],
  },
];

/**
 * Exact 13 Persian columns for automatic Google Sheets contribution logging.
 */
export const CONTRIBUTION_SHEET_HEADERS = [
  'تاریخ و ساعت',
  'ایمیل / شناسه کاربر',
  'نوع کاربر',
  'نام و نوع فایل',
  'نوع خودرو',
  'نوع ECU',
  'جداول ذکرشده',
  'جلد / حوزه مرجع تشخیص‌داده‌شده',
  'درصد محتوای جدید (% New)',
  'درصد محتوای تکراری (% Duplicate)',
  'وضعیت پردازش',
  'امتیاز مشارکت (Score)',
  'لینک فایل در Google Drive',
] as const;
