/**
 * Browser-safe shared types, constants, interactive widget datasets, and quick-search chips
 * for Session 4: 6-Chat Specialized Automotive Archive (1405/09/10).
 *
 * Strictly zero Node.js built-ins so both server ingestors and React UI components can import it.
 */

export const SESSION4_OWNER_EMAIL = 'hossein.roosta.90@gmail.com';
export const SESSION4_OWNER_DISPLAY_NAME = 'حسین روستا (Hossein Roosta)';
export const SESSION4_AGGREGATION_DATE_FA = '۱۴۰۵/۹/۱۰';
export const SESSION4_SOURCE_REL_PATH = 'public/assets/aistudio/4_d05e9f60.md';

// Canonical existing Volume IDs (strictly 0 duplicate volumes)
export const VOL_02_ELECTRICAL_MULTIPLEX_ID = 'vol-ref-02-electrical-multiplex';
export const VOL_04_ECU_FUNDAMENTALS_ID = 'vol-ref-04-ecu-fundamentals';
export const VOL_05_ADVANCED_REMAP_WINOLS_ID = 'vol-ref-05-advanced-remap-winols';

// Canonical Chapter IDs for Session 4 (confirmed routing: Ch1&3 -> Vol2, Ch2&4 -> Vol4, Ch5 -> Vol5)
export const CH_S4_VISUAL_DIAGNOSIS_ID = 'ch-s4-visual-diagnosis-underhood';
export const CH_S4_SAGEM_VALEO_FAMILY_ID = 'ch-s4-sagem-valeo-sl96-v46';
export const CH_S4_GEN1_CNG_MASTER_SLAVE_ID = 'ch-s4-gen1-cng-master-slave';
export const CH_S4_EVOLUTION_4PHASES_ID = 'ch-s4-iran-china-4phase-timeline';
export const CH_S4_WORKSHOP_WINOLS_REMAP_ID = 'ch-s4-workshop-winols-10lessons';

export type Session4RemovedArtifactCategory =
  | 'chat_test_chatter'
  | 'external_toc'
  | 'deep_research_preplan'
  | 'ai_meta_prompt_wait'
  | 'image_prompt_english'
  | 'word_copy_guide'
  | 'internal_duplicate_section';

export interface Session4RemovedArtifactEntry {
  id: string;
  chatIndex: number;
  chatTitleFa: string;
  lineNumber: number;
  endLineNumber?: number;
  byteLength: number;
  rawLine: string;
  category: Session4RemovedArtifactCategory;
  reasonFa: string;
}

export type Session4SensorName =
  | 'Session4ContentConservationSensor'
  | 'VisualDiagnosisAndCorrectionSensor'
  | 'SagemValeoCngArchitectureSensor'
  | 'Session4CrossRefSymmetrySensor';

export interface Session4SensorResult {
  name: Session4SensorName;
  titleFa: string;
  status: 'PASS' | 'FAIL';
  summaryFa: string;
  metrics: Record<string, string | number | boolean>;
}

export interface Session4ChatProvenanceItem {
  chatIndex: number;
  titleFa: string;
  sectionsCount: number;
  claimedWordCount: number;
  startLine: number;
  endLine: number;
  exportDateFa: string;
  chatUrl: string;
  routedChapterId: string | null;
}

export interface Session4SourceProvenance {
  ownerEmail: string;
  ownerDisplayName: string;
  submittedByRole: 'owner';
  aggregationDateFa: string;
  sourceFilePath: string;
  totalChats: number;
  totalSections: number;
  claimedTotalWords: number;
  chats: Session4ChatProvenanceItem[];
}

export interface Session4CrossSourceDedupSummary {
  session1OverlapMergedCount: number;
  session2OverlapMergedCount: number;
  session3OverlapMergedCount: number;
  internalDraftDuplicatesMergedCount: number;
  exclusiveTechnicalTopicsPreserved: number;
}

export interface Session4DiffScorecard {
  inputSha256: string;
  outputSha256: string;
  zeroLossVerified: boolean;
  contentDropPercent: number;
  chatsParsed: number;
  sectionsParsed: number;
  inputWordCount: number;
  outputWordCount: number;
  inputByteLength: number;
  quarantinedArtifactsCount: number;
  quarantinedBytesTotal: number;
  crossSourceDedup: Session4CrossSourceDedupSummary;
  canonicalAnchorsCount: number;
  crossRefPairsCount: number;
  crossRefLinksCount: number;
  allSensorsPassed: boolean;
  sensors: Session4SensorResult[];
  sourceProvenance: Session4SourceProvenance;
  removedArtifactsLedger: Session4RemovedArtifactEntry[];
}

// ============================================================================
// SESSION 4 QUICK SEARCH CHIPS
// ============================================================================

export const SESSION4_QUICK_SEARCH_CHIPS: readonly string[] = [
  'SL96',
  'S2000-10',
  'PL4',
  'J34',
  'J35',
  'V46.11',
  'OMVL',
  'SAX500',
  'EM1002',
  'AECS FC34',
  'Ezam SP16',
  'SAGA',
  'MT92',
  'Sim2K-240',
  'M1D4-M1A3',
];

// ============================================================================
// WIDGET 1 DATASET: VISUAL DIAGNOSIS MATRIX (UNDER-HOOD INDICATORS)
// ============================================================================

export type VisualCoilFilter = 'all' | 'square_cross' | 'linear_parallel' | 'integrated_pencil_4boot' | 'individual_pencil';
export type VisualThrottleFilter = 'all' | 'cable' | 'electric_plastic' | 'electric_metal';
export type VisualSocketFilter = 'all' | 'single_socket' | 'dual_with_blind' | 'triple_socket';
export type VisualNetworkFilter = 'all' | 'analog' | 'van' | 'can' | 'ecomax';

export interface VisualDiagnosisMatrixRow {
  id: string;
  ecuPlatform: string;
  vehiclesFa: string;
  coilType: Exclude<VisualCoilFilter, 'all'>;
  coilLabelFa: string;
  throttleType: Exclude<VisualThrottleFilter, 'all'>;
  throttleLabelFa: string;
  socketPattern: Exclude<VisualSocketFilter, 'all'>;
  socketLabelFa: string;
  networkType: Exclude<VisualNetworkFilter, 'all'>;
  networkLabelFa: string;
  o2SocketNoteFa: string;
  confirmedIndicatorFa: string;
  mythCorrectionFa?: string;
  targetChapterId: string;
  targetVolumeId: string;
  anchorId: string;
}

export const VISUAL_DIAGNOSIS_MATRIX_ROWS: readonly VisualDiagnosisMatrixRow[] = [
  {
    id: 'vis-me749',
    ecuPlatform: 'Bosch ME7.4.9 (تک‌سوز و دوگانه NG)',
    vehiclesFa: 'سمند، دنا و سورن با موتور EF7',
    coilType: 'individual_pencil',
    coilLabelFa: '۴ کوئل مدادی منفصل و مجزا',
    throttleType: 'electric_metal',
    throttleLabelFa: 'برقی تمام فلزی آلومینیومی',
    socketPattern: 'dual_with_blind',
    socketLabelFa: 'دو سوکت (تفاوت تک و دوگانه فقط نرم‌افزاری)',
    networkType: 'can',
    networkLabelFa: 'شبکه CAN (ارتباط با BCM)',
    o2SocketNoteFa: 'مبتنی بر خار راهنما و الگوریتم بوش',
    confirmedIndicatorFa: 'برد PCB، میکرو ST40F275 و ایپرام 95320 در نسخه تک‌سوز و دوگانه‌سوز ۱۰۰٪ یکسان است.',
    targetVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
    targetChapterId: CH_S4_VISUAL_DIAGNOSIS_ID,
    anchorId: 's4:visual:me749-hardware',
  },
  {
    id: 'vis-ssat',
    ecuPlatform: 'SSAT (سازه‌پویش / عظام / کسنس)',
    vehiclesFa: 'پژو ۴۰۵، پارس (XU7/TU5)، پراید و تیبا',
    coilType: 'linear_parallel',
    coilLabelFa: 'کوئل دوبل خطی با وایرهای موازی',
    throttleType: 'cable',
    throttleLabelFa: 'سیمی (در XU7 و پراید)',
    socketPattern: 'dual_with_blind',
    socketLabelFa: 'دو سوکت: یک سوکت ۸۱ پایه فعال + یک سوکت کاملاً مسدود و کور',
    networkType: 'can',
    networkLabelFa: 'شبکه CAN با ایموبلایزر فعال (نسخه‌های مدرن)',
    o2SocketNoteFa: 'معمولاً مشکی زیمنسی با بررسی خار راهنما',
    confirmedIndicatorFa: 'نشانه قطعی ۱۰۰٪: قاب مشابه زیمنس اما یکی از دو کانکتور کاملاً خالی، مسدود و فاقد پین فلزی است.',
    targetVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
    targetChapterId: CH_S4_VISUAL_DIAGNOSIS_ID,
    anchorId: 's4:visual:blind-connector',
  },
  {
    id: 'vis-m797',
    ecuPlatform: 'Bosch M7.9.7 / M7.9.7.1',
    vehiclesFa: 'پراید HP+ (مدل ۹۰ و ۹۱) و نیسان زامیاد Z24 (۸۸ تا ۹۱)',
    coilType: 'square_cross',
    coilLabelFa: 'کوئل دوبل مربعی با وایرهای متقاطع',
    throttleType: 'cable',
    throttleLabelFa: 'دریچه گاز سیمی با استپر',
    socketPattern: 'dual_with_blind',
    socketLabelFa: 'یک سوکت ۸۱ پایه فعال + یک سوکت کاملاً خالی و مسدود',
    networkType: 'analog',
    networkLabelFa: 'آنالوگ / K-Line (ثبت کیلومتر داخل ECU)',
    o2SocketNoteFa: 'بررسی مقاومت هیتر و خار راهنما الزامی است',
    confirmedIndicatorFa: 'الگوی کانکتور مسدود مشابه SSAT؛ کارکرد واقعی کیلومتر مستقیماً داخل حافظه این ایسیو ثبت می‌شود.',
    targetVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
    targetChapterId: CH_S4_VISUAL_DIAGNOSIS_ID,
    anchorId: 's4:visual:blind-connector',
  },
  {
    id: 'vis-s2000-35',
    ecuPlatform: 'Sagem S2000-35 / 2A–2F / 3E–3F',
    vehiclesFa: 'پژو ۲۰۶ تیپ ۱ و ۲ اولیه (TU3)',
    coilType: 'square_cross',
    coilLabelFa: 'کوئل دوبل مربعی (Dwell Time طولانی)',
    throttleType: 'cable',
    throttleLabelFa: 'دریچه گاز سیمی با استپر موتور',
    socketPattern: 'triple_socket',
    socketLabelFa: 'سه سوکت رنگی ۱۱۲ پین (M1 مشکی، CP قهوه‌ای، M2 خاکستری)',
    networkType: 'van',
    networkLabelFa: 'فاقد شبکه CAN (پروتکل VAN در تیپ ۱/۲ اولیه و آنالوگ در 2A–2F)',
    o2SocketNoteFa: 'معمولاً سبز (در نسخه‌های جایگزین NTK ممکن است مشکی باشد)',
    confirmedIndicatorFa: 'S2000-35 فاقد شبکه CAN برای ایموبلایزر است و بر پایه VAN/نقطه‌به‌نقطه کار می‌کند.',
    mythCorrectionFa: 'تصحیح: نبود شبکه CAN به معنای فقدان شبکه نیست؛ نسل اول PSA بر بستر VAN با BSI ارتباط داشت.',
    targetVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
    targetChapterId: CH_S4_VISUAL_DIAGNOSIS_ID,
    anchorId: 's4:visual:s2000-van',
  },
  {
    id: 'vis-maw-tu3',
    ecuPlatform: 'غرب استیل MAW (EM1001 / EM1002)',
    vehiclesFa: 'پژو ۲۰۶ تیپ ۲ (TU3) و TU5 (مدل ۱۳۹۵ به بعد)',
    coilType: 'integrated_pencil_4boot',
    coilLabelFa: 'کوئل یکپارچه (بسته به TU3/TU5)',
    throttleType: 'electric_plastic',
    throttleLabelFa: 'تمام برقی پلیمری مایفو (MAIFU) — بدون کابل و استپر',
    socketPattern: 'single_socket',
    socketLabelFa: 'سوکت جانبی جمع‌وجور (برد مشکی بلند EM1001 یا سبز کوتاه EM1002)',
    networkType: 'ecomax',
    networkLabelFa: 'شبکه اکوماکس کروز (هماهنگ با CBM / SBCM)',
    o2SocketNoteFa: 'کنترل یورو ۴ و یورو ۵ (چک خارها و هیتر)',
    confirmedIndicatorFa: 'شناسه قطعی در موتور TU3: وجود دریچه گاز تمام برقی پلیمری MAIFU و حذف کامل سیم گاز و استپر.',
    mythCorrectionFa: 'تصحیح خطای بازار: MAW موتور TU3 هرگز دریچه گاز سیمی نیست! فرمان PWM از آی‌سی پل H روی برد به دریچه برقی مایفو ارسال می‌شود.',
    targetVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
    targetChapterId: CH_S4_VISUAL_DIAGNOSIS_ID,
    anchorId: 's4:visual:maw-tu3-correction',
  },
  {
    id: 'vis-tu5p-kesens',
    ecuPlatform: 'Kesens / AECS FC34 / SSAT (TU5P)',
    vehiclesFa: 'تارا دنده‌ای و اتوماتیک، پژو ۲۰۷ ارتقایافته (موتور TU5P)',
    coilType: 'integrated_pencil_4boot',
    coilLabelFa: 'مجموعه کوئل یکپارچه با ۴ رابط مدادی (بلوک واحد قالب‌گیری‌شده)',
    throttleType: 'electric_metal',
    throttleLabelFa: 'دریچه گاز برقی فلزی',
    socketPattern: 'dual_with_blind',
    socketLabelFa: 'سوکت چندپین متراکم (یا تک‌سوکت بزرگ در برخی نسخه‌ها)',
    networkType: 'can',
    networkLabelFa: 'شبکه پرسرعت CAN با TCU گیربکس اتوماتیک',
    o2SocketNoteFa: 'دو سنسور بالا و پایین با کلیدگذاری (Keyway) مجزا',
    confirmedIndicatorFa: 'بلوک مستطیلی واحد با ۴ بوت لاستیکی روی شمع‌ها و یک سوکت ۶ پایه برای جرقه‌زنی ترتیبی.',
    mythCorrectionFa: 'تصحیح خطای بازار: موتور TU5P دارای ۴ کوئل مدادی تکی مجزا نیست (آن ساختار مختص EF7 و K4M است)؛ کوئل TU5P یکپارچه است.',
    targetVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
    targetChapterId: CH_S4_VISUAL_DIAGNOSIS_ID,
    anchorId: 's4:visual:tu5p-coil-correction',
  },
  {
    id: 'vis-me17',
    ecuPlatform: 'Bosch ME17.9.71 (تریکور ۳۲ بیتی)',
    vehiclesFa: 'پژو ۲۰۶ و ۲۰۷ (۱۳۹۵–۱۳۹۷+)، دنا و رانا (TU5 و EF7)',
    coilType: 'individual_pencil',
    coilLabelFa: 'کوئل یکپارچه در TU5 / ۴ مدادی تکی در EF7',
    throttleType: 'electric_metal',
    throttleLabelFa: 'دریچه گاز برقی تمام فلزی آلومینیومی (ثبات حرارتی یورو ۵)',
    socketPattern: 'dual_with_blind',
    socketLabelFa: 'دو سوکت متراکم با قاب فلزی پلمپ‌شده',
    networkType: 'can',
    networkLabelFa: 'شبکه CAN کامل با قفل Tuning Protection / RSA',
    o2SocketNoteFa: 'سوکت مشکی برای سنسور بالایی (Upstream) و طوسی برای پایینی (Downstream)',
    confirmedIndicatorFa: 'دریچه گاز تمام فلزی آلومینیومی بوش؛ سنسور اکسیژن بالایی مشکی و پایینی طوسی است.',
    mythCorrectionFa: 'تصحیح دو خطای رایج: ۱) دریچه گاز ME17 پلاستیکی نیست (پلاستیکی مال ME7.4.4 قدیمی است). ۲) سوکت مشکی انحصار زیمنس نیست؛ سنسور بالایی ME17 نیز مشکی است!',
    targetVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
    targetChapterId: CH_S4_VISUAL_DIAGNOSIS_ID,
    anchorId: 's4:visual:me17-throttle-o2',
  },
  {
    id: 'vis-sl96',
    ecuPlatform: 'Sagem SL96 (نسل صفر / پدربزرگ ساژم)',
    vehiclesFa: 'پیکان انژکتوری اولیه، پژو ۴۰۵ (XU7)، آردی و سمند مدل پایین (۱۳۷۸–۱۳۸۲)',
    coilType: 'square_cross',
    coilLabelFa: 'کوئل دوبل مربعی (پاشش جفت‌جفت ۱-۴ و ۲-۳)',
    throttleType: 'cable',
    throttleLabelFa: 'دریچه گاز سیمی با استپر موتور آسیب‌پذیر',
    socketPattern: 'single_socket',
    socketLabelFa: 'تک‌سوکت یکپارچه بزرگ ۵۵ پین با قاب فلزی (بدون رزین ضخیم)',
    networkType: 'analog',
    networkLabelFa: 'کاملاً آنالوگ (فاقد ایموبلایزر، سنسور ناک و سنسور اکسیژن در بسیاری نسخه‌ها)',
    o2SocketNoteFa: 'در نسخه‌های اولیه بدون سنسور اکسیژن و سنسور ناک',
    confirmedIndicatorFa: 'قاب فلزی و یک سوکت ۵۵ پایه؛ میکرو TMS374 و پاکسازی EPROM فقط با اشعه ماوراءبنفش (UV).',
    targetVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
    targetChapterId: CH_S4_SAGEM_VALEO_FAMILY_ID,
    anchorId: 's4:sagem:sl96',
  },
];

// ============================================================================
// WIDGET 2 DATASET: GEN-1 ADD-ON CNG MASTER-SLAVE TOPOLOGIES
// ============================================================================

export interface CngGen1TopologySpec {
  id: 'omvl' | 'landirenzo' | 'sax500' | 'siemens_blind';
  nameFa: string;
  yearsFa: string;
  vehiclesFa: string;
  masterEcuFa: string;
  slaveEcuFa: string;
  pinsCountFa: string;
  busProtocol: 'Point-to-Point (سیمی)' | 'CAN Network (شبکه استاندارد)';
  emulatorStatusFa: string;
  advancerStatusFa: string;
  casingAndIngressRiskFa: string;
  signalFlowStepsFa: string[];
  voltageDropHotspotsFa: string[];
  remapPrioritiesFa: string[];
}

export const CNG_GEN1_TOPOLOGIES: readonly CngGen1TopologySpec[] = [
  {
    id: 'omvl',
    nameFa: 'OMVL (مدل‌های SLC، ILC و SAM04)',
    yearsFa: '۱۳۸۴ تا ۱۳۸۷',
    vehiclesFa: 'پژو ۴۰۵، پارس و روآ (موتورهای XU7 و OHV)',
    masterEcuFa: 'Sagem / Valeo S2000-10 (XU7) و S2000-11 (OHV/روآ)',
    slaveEcuFa: 'ایسیو گاز OMVL (نصب در محفظه موتور کنار باتری)',
    pinsCountFa: '۵۶ پایه کنترلی · مستقل از مالتی‌پلکس و بدون ایموبلایزر',
    busProtocol: 'Point-to-Point (سیمی)',
    emulatorStatusFa: 'قطعه فیزیکی مجزا در مسیر سیم‌کشی (شبیه‌ساز انژکتور بنزین برای فریب Master)',
    advancerStatusFa: 'قطعه فیزیکی مجزا (اصلاح‌کننده زاویه آوانس جرقه روی حالت CNG)',
    casingAndIngressRiskFa: 'نصب کنار باتری باعث سولفاته‌شدن کانکتورها و آسیب اسیدی به دسته‌سیم رابط می‌شود.',
    signalFlowStepsFa: [
      'سنسور دور موتور (CKP)، دمای آب (CTS) و MAP توسط ایسیو بنزین Master خوانده می‌شوند.',
      'فرمان جرقه‌زنی از طریق ادوانسر فیزیکی اصلاح شده و به کویل ارسال می‌گردد.',
      'امولاتور خارجی پالس انژکتورهای بنزین را قطع و بار مقاومتی شبیه‌سازی‌شده به Master برمی‌گرداند.',
      'ایسیو OMVL (Slave) فشار و دمای ریل گاز را خوانده و پالس انژکتورهای CNG را صادر می‌کند.',
    ],
    voltageDropHotspotsFa: [
      'اتصالات تپ‌خورده دسته‌سیم رابط بین S2000 و امولاتور کنار باتری',
      'سوکت ۵۶ پایه OMVL در معرض رطوبت و بخار اسید باتری',
      'افت ولتاژ خط تغذیه رله قطع‌کن و سنسور اکسیژن (عامل ۹۰٪ خطاهای کاذب)',
    ],
    remapPrioritiesFa: [
      'اصلاح جداول آوانس جرقه در ایسیو بنزین Master برای رفع کپ اولیه روی CNG',
      'کاهش دمای روشن شدن فن (از ۹۷ به ۹۰ درجه) برای محافظت از واشر سرسیلندر XU7',
    ],
  },
  {
    id: 'landirenzo',
    nameFa: 'لندی‌رنزو (Landi Renzo LC02 / Omegas)',
    yearsFa: '۱۳۸۴ تا ۱۳۸۷',
    vehiclesFa: 'پژو ۴۰۵ و سمند (موتور XU7)',
    masterEcuFa: 'Valeo S2000 (ILC / SLC) و در موارد خاص سمند Bosch M7.4.4',
    slaveEcuFa: 'لندی‌رنزو Omegas (ایتالیایی آلومینیومی) یا LC02 (ایرانی پلاستیکی)',
    pinsCountFa: 'ارتباط رله‌ای و آنالوگ نقطه‌به‌نقطه بدون شبکه CAN/VAN',
    busProtocol: 'Point-to-Point (سیمی)',
    emulatorStatusFa: 'مدیریت قطع انژکتور رله‌ای/سیم‌کشی رابط مستقل',
    advancerStatusFa: 'بدون شبکه CAN؛ وابسته به سیگنال آنالوگ و تنظیم جداول جرقه Master',
    casingAndIngressRiskFa: 'نسخه ایرانی LC02 دارای قاب پلاستیکی با عایق‌بندی ضعیف و بدون رزین مقاوم است ← آب‌خوردگی بسیار شایع!',
    signalFlowStepsFa: [
      'ارتباط کاملاً Point-to-Point (رشته‌سیم حجیم) بین Master بنزین و Slave لندی‌رنزو.',
      'انتقال سیگنال‌های آنالوگ دور موتور، سنسور اکسیژن و زمان پاشش بنزین به LC02/Omegas.',
      'رله‌های قطع‌کن داخلی/خارجی مدار سوزن بنزین را هنگام سوئیچ به CNG قطع می‌کنند.',
      'پاشش انژکتور گاز بر اساس نقشه فشار رگولاتور و دمای ریل گاز انجام می‌شود.',
    ],
    voltageDropHotspotsFa: [
      'نفوذ آب به برد دو روی SMD داخل قاب پلاستیکی LC02',
      'فرسودگی و شل‌شدن پین‌های دسته‌سیم حجیم رابط بین دو ایسیو',
      'نوسان نسبت سوخت و هوا (AFR) و خطای کاذب سنسور اکسیژن روی گاز',
    ],
    remapPrioritiesFa: [
      'غیرفعال‌سازی خطاهای کاذب سنسور اکسیژن در حالت گاز',
      'بهینه‌سازی زمان‌بندی سوئیچینگ بنزین به گاز برای جلوگیری از خاموشی در دور آرام',
    ],
  },
  {
    id: 'sax500',
    nameFa: 'والئو ساکس ۵۰۰ (Valeo SAX500)',
    yearsFa: '۱۳۸۵ تا ۱۳۸۹',
    vehiclesFa: 'پژو ۴۰۵ دوگانه و تندر ۹۰ (L90) دوگانه‌سوز',
    masterEcuFa: 'Valeo S2000 / PL4 (پژو ۴۰۵) و Siemens EMS3132 / Sirius 32 (تندر ۹۰)',
    slaveEcuFa: 'ایسیو گاز پیشرفته Valeo SAX500',
    pinsCountFa: '۳۲ پایه فشرده · پیشرفته‌ترین معماری دوگانه مجزا',
    busProtocol: 'CAN Network (شبکه استاندارد)',
    emulatorStatusFa: 'مجتمع (Integrated) درون خود یونیت SAX500 — حذف امولاتور فیزیکی خارجی',
    advancerStatusFa: 'مجتمع (Integrated) با هماهنگی دیجیتال آوانس از طریق شبکه CAN',
    casingAndIngressRiskFa: 'پایداری بسیار بالاتر نسبت به OMVL و LC02 به‌دلیل حذف دسته‌سیم‌های حجیم و یونیت‌های جانبی.',
    signalFlowStepsFa: [
      'تبادل دیجیتال لحظه‌ای وضعیت موتور، بار و دور موتور بین Master و SAX500 بر بستر CAN.',
      'مدار مجتمع داخلی SAX500 به‌صورت هماهنگ پاشش بنزین را شبیه‌سازی و قطع می‌کند.',
      'درخواست تغییر آوانس جرقه به صورت استاندارد با ایسیو بنزین هماهنگ می‌شود.',
      'کاهش شدید سیم‌کشی، خطاهای ارتباطی و افت ولتاژ نسبت به معماری‌های رشته‌سیمی.',
    ],
    voltageDropHotspotsFa: [
      'تضعیف مقاومت‌های پایانی یا سولفاتگی دو رشته سیم شبکه CAN بین Master و SAX500',
      'اتصال بدنه ضعیف یونیت ۳۲ پایه باعث خطای ارتباطی و پرش خودکار به بنزین',
    ],
    remapPrioritiesFa: [
      'تنظیم یکپارچه آوانس جرقه در Master (PL4 یا EMS3132) هماهنگ با درخواست CAN',
      'بهبود گشتاور دورهای میانی بدون برهم زدن پروتکل سوئیچینگ شبکه',
    ],
  },
  {
    id: 'siemens_blind',
    nameFa: 'زیمنس ۳ سوکت (ایسیو گاز کور)',
    yearsFa: '۱۳۸۶ تا ۱۳۸۹',
    vehiclesFa: 'پژو پارس، سمند و روآ',
    masterEcuFa: 'ایسیو بنزین زیمنس CI4 (الزاماً با دامپ اختصاصی CI4+CNG)',
    slaveEcuFa: 'ایسیو گاز زیمنس ۳ سوکت که یک سوکت آن مسدود (کور) است',
    pinsCountFa: '۳ سوکت (۲ سوکت فعال + ۱ سوکت مسدود کور)',
    busProtocol: 'Point-to-Point (سیمی)',
    emulatorStatusFa: 'هماهنگی مستقیم سیم‌کشی با دامپ اختصاصی CI4+CNG در ایسیو بنزین',
    advancerStatusFa: 'جداول جرقه هماهنگ‌شده داخل دامپ CI4+CNG (پیش‌زمینه زیمنس بایفیول)',
    casingAndIngressRiskFa: 'ساختار مهندسی بسیار پایدار؛ پیش‌زمینه ادغام هر دو برد در یک قاب فلزی (Siemens Bifuel).',
    signalFlowStepsFa: [
      'ایسیو بنزین زیمنس CI4 با نرم‌افزار اختصاصی CI4+CNG فرمان‌های پایه موتور را مدیریت می‌کند.',
      'ارتباط نقطه‌به‌نقطه اختصاصی بین دو ایسیو زیمنس بدون نیاز به امولاتور متفرقه.',
      'سوئیچینگ بسیار نرم‌تر بین بنزین و گاز در مقایسه با OMVL و لندی‌رنزو.',
      'اگر دامپ معمولی CI4 (بدون پسوند CNG) روی ایسیو بنزین ریخته شود، سیستم گاز از کار می‌افتد.',
    ],
    voltageDropHotspotsFa: [
      'استفاده اشتباه از دامپ CI4 بنزینی به جای CI4+CNG روی ایسیو Master',
      'افت ولتاژ در کانکتورهای رابط دسته‌سیم گاز و بنزین (عامل بدکارکردن روی بنزین)',
    ],
    remapPrioritiesFa: [
      'حفظ شناسه و ساختار کالیبراسیون CI4+CNG هنگام ریمپ ایسیو بنزین',
      'کاهش دمای فن و اصلاح جداول آوانس برای کاهش استهلاک حرارتی موتور XU7',
    ],
  },
];

// ============================================================================
// WIDGET 3 DATASET: -40°C CTS JUMPER BLUEPRINT (M1D4 -> M1A3)
// ============================================================================

export interface M1SocketPinCell {
  code: string;
  row: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
  col: 1 | 2 | 3 | 4;
  roleFa: string;
  highlight?: 'cts_ground_open' | 'chassis_ref_ground' | 'cts_signal';
}

export const M1_SOCKET_HIGHLIGHT_PINS: readonly M1SocketPinCell[] = [
  { code: 'M1A1', row: 'A', col: 1, roleFa: 'ورودی تغذیه / فرمان کمکی' },
  { code: 'M1A2', row: 'A', col: 2, roleFa: 'خط ارتباطی / سنسور' },
  {
    code: 'M1A3',
    row: 'A',
    col: 3,
    roleFa: 'منفی مرجع سالم برد (Reference Ground — نقطه اتصال جامپر)',
    highlight: 'chassis_ref_ground',
  },
  { code: 'M1A4', row: 'A', col: 4, roleFa: 'پین رزرو / سیگنال' },
  { code: 'M1B1', row: 'B', col: 1, roleFa: 'سیگنال سنسور فشار مانیفولد (MAP)' },
  { code: 'M1B2', row: 'B', col: 2, roleFa: 'تغذیه ۵ ولت سنسورها' },
  { code: 'M1B3', row: 'B', col: 3, roleFa: 'سیگنال دمای هوای ورودی (IAT)' },
  { code: 'M1B4', row: 'B', col: 4, roleFa: 'خط فرمان کمکی' },
  { code: 'M1C1', row: 'C', col: 1, roleFa: 'ورودی موقعیت دریچه / پدال' },
  { code: 'M1C2', row: 'C', col: 2, roleFa: 'سیگنال سنسور دمای آب (CTS Signal 5V Pull-up)', highlight: 'cts_signal' },
  { code: 'M1C3', row: 'C', col: 3, roleFa: 'سیگنال دور موتور (CKP+)' },
  { code: 'M1C4', row: 'C', col: 4, roleFa: 'سیگنال دور موتور (CKP-)' },
  { code: 'M1D1', row: 'D', col: 1, roleFa: 'خط سیگنال اکسیژن (O2+)' },
  { code: 'M1D2', row: 'D', col: 2, roleFa: 'خط سیگنال اکسیژن (O2-)' },
  { code: 'M1D3', row: 'D', col: 3, roleFa: 'خط ارتباطی شبکه VAN / تشخیص' },
  {
    code: 'M1D4',
    row: 'D',
    col: 4,
    roleFa: 'منفی سنسور دمای آب CTS (مبتلا به قطعی مسیر داخلی لایه PCB)',
    highlight: 'cts_ground_open',
  },
];

// ============================================================================
// WIDGET 4 DATASET: 4-PHASE IRAN + CHINA + IMPORTED EVOLUTION TIMELINE
// ============================================================================

export type EvolutionPhaseFilter =
  | 'all'
  | 'phase1_70s'
  | 'phase2_80s'
  | 'phase3_90s'
  | 'phase4_1400s'
  | 'china_delphi'
  | 'imported';

export interface EvolutionTimelineNode {
  id: string;
  phase: Exclude<EvolutionPhaseFilter, 'all'>;
  phaseBadgeFa: string;
  yearsFa: string;
  ecuName: string;
  vehiclesFa: string;
  hwSpecFa: string;
  remapNotesFa: string;
  anchorId: string;
}

export const EVOLUTION_4PHASE_TIMELINE_NODES: readonly EvolutionTimelineNode[] = [
  // Phase 1 (70s - early 80s)
  {
    id: 'tl-siemens-kia',
    phase: 'phase1_70s',
    phaseBadgeFa: 'فاز ۱ · دهه ۷۰',
    yearsFa: '۱۳۷۲ تا ۱۳۸۳',
    ecuName: 'Siemens Kia (زیمنس کیا قدیم)',
    vehiclesFa: 'پرایدهای انژکتوری کره‌ای و اولیه تولید داخل (نیمه‌انژکتور)',
    hwSpecFa: 'نصب زیر داشبورد سمت راننده، قاب فلزی، بردهای هیبریدی/سرامیکی قدیمی و K-Line پایه.',
    remapNotesFa: 'ارزش کالیبراسیون نرم‌افزاری مدرن ندارد؛ قطعات یدکی کمیاب و آسیب‌پذیری حرارتی بالا.',
    anchorId: 's4:timeline:phase1',
  },
  {
    id: 'tl-mm8p',
    phase: 'phase1_70s',
    phaseBadgeFa: 'فاز ۱ · دهه ۷۰',
    yearsFa: '۱۳۷۸ تا ۱۳۸۰',
    ecuName: 'Magneti Marelli MM8P',
    vehiclesFa: 'پژو پارس (پرشیا) اولیه و مدل‌های محدود پژو ۴۰۵ (XU7)',
    hwSpecFa: 'تک‌سوکت، پاشش همزمان ۴ انژکتور (Full Group / Batch Firing)، فشارشکن روی ریل و یونیت فن مجزا.',
    remapNotesFa: 'مصرف سوخت بالا و خام‌سوزی در دور پایین؛ امروزه نادر و فاقد توجیه ریمپ.',
    anchorId: 's4:timeline:phase1',
  },
  {
    id: 'tl-sl96',
    phase: 'phase1_70s',
    phaseBadgeFa: 'فاز ۱ · دهه ۷۰–۸۰',
    yearsFa: '۱۳۷۸ تا ۱۳۸۲',
    ecuName: 'Sagem SL96',
    vehiclesFa: 'پیکان انژکتوری اولیه، پژو ۴۰۵، آردی و سمند اولیه (XU7 / OHV)',
    hwSpecFa: 'قاب فلزی ۵۵ پین یکپارچه، میکرو TMS374، پاشش جفت‌جفت (۱-۴ و ۲-۳)، فاقد ایموبلایزر و سنسور ناک.',
    remapNotesFa: 'پاکسازی EPROM فقط با اشعه UV پس از دمونتاژ؛ نبود سنسور ناک مستلزم احتیاط شدید در آوانس جرقه.',
    anchorId: 's4:timeline:phase1',
  },
  {
    id: 'tl-mp52-mp73',
    phase: 'phase1_70s',
    phaseBadgeFa: 'فاز ۱ · دهه ۸۰',
    yearsFa: '۱۳۸۰ تا ۱۳۸۹',
    ecuName: 'Bosch MP5.2 & MP7.3',
    vehiclesFa: 'MP5.2 روی زانتیا ۲۰۰۰ · MP7.3 روی زانتیا ۱۸۰۰ و پارس ELX',
    hwSpecFa: 'پایداری مداری بی‌نظیر بوش؛ فاقد دانلود OBD/JTAG و نیازمند دمونتاژ آی‌سی فلش برای برنامه‌ریزی.',
    remapNotesFa: 'پتانسیل بالا برای افزایش کات‌آف و اصلاح AFR؛ جداول درهم‌تنیده در MP7.3 (احتیاط در دور درجا).',
    anchorId: 's4:timeline:phase1',
  },
  // Phase 2 (mid 80s - early 90s)
  {
    id: 'tl-s2000-pl4',
    phase: 'phase2_80s',
    phaseBadgeFa: 'فاز ۲ · دهه ۸۰',
    yearsFa: '۱۳۸۲ تا ۱۳۸۹',
    ecuName: 'Sagem S2000 & Valeo PL4',
    vehiclesFa: '۴۰۵، پارس، سمند، پیکان/آردی/پی‌کی، ۲۰۶ تیپ ۱–۳ و پراید (M13)',
    hwSpecFa: '۳ سوکت ۱۱۲ پین، پوشش رزین سخت، میکرو SAK-C167 / ST10F، فلش AM29F200BB، ایپرام 95080/95160.',
    remapNotesFa: 'کاهش دمای فن XU7 از ۹۷ به ۹۰ درجه، رفع نوسان استپر TLE 4208G و افزایش گشتاور دور میانی.',
    anchorId: 's4:timeline:phase2',
  },
  {
    id: 'tl-me744-me745',
    phase: 'phase2_80s',
    phaseBadgeFa: 'فاز ۲ · دهه ۸۰',
    yearsFa: '۱۳۸۲ تا ۱۳۹۱',
    ecuName: 'Bosch ME7.4.4 / M7.4.4 / ME7.4.5',
    vehiclesFa: '۲۰۶ تیپ ۵ و ۶، ۲۰۶ SD، ۲۰۷ فرانسوی (TU5) و ۴۰۵/پارس/سمند XU7',
    hwSpecFa: 'معماری گشتاورمحور؛ تفاوت سخت‌افزاری پدال ۴سیم و ۶سیم در ME7.4.4؛ کدهای کالیبره 9679018180 و 9664660080.',
    remapNotesFa: 'رفع کامل کپ اولیه پدال گاز برقی و بازدهی عالی در اصلاح جداول آوانس و سوخت موتور TU5.',
    anchorId: 's4:timeline:phase2',
  },
  {
    id: 'tl-j34-j35-s3000',
    phase: 'phase2_80s',
    phaseBadgeFa: 'فاز ۲ · دهه ۸۰–۹۰',
    yearsFa: '۱۳۸۵ تا ۱۳۹۱',
    ecuName: 'Valeo J34/J35 · Marelli 6LPB · Sagem S3000',
    vehiclesFa: '۲۰۶ تیپ ۲ (J34)، تیپ ۵/۶ و دوگانه SD V2 (J35)، پژو ۴۰۷ (6LPB) و مگان ۱۶۰۰/۲۰۰۰ (S3000)',
    hwSpecFa: 'J35 هماهنگ با گیربکس AL4؛ S3000 بدون فلش خارجی با سخت‌افزار غیرقابل تعویض دستی/اتوماتیک.',
    remapNotesFa: 'رفع کپ اولیه، خطاهای سنسور اکسیژن و نرم‌تر کردن تعویض دنده گیربکس AL4 از طریق جداول گشتاور.',
    anchorId: 's4:timeline:phase2',
  },
  // Phase 3 (90s)
  {
    id: 'tl-me749-siemens-crouse',
    phase: 'phase3_90s',
    phaseBadgeFa: 'فاز ۳ · دهه ۹۰',
    yearsFa: '۱۳۸۹ تا ۱۳۹۹',
    ecuName: 'Bosch ME7.4.9 / NG & Siemens Crouse (CGE/CCX/CBM/CBR/CR3)',
    vehiclesFa: 'سمند، دنا، سورن توربو (EF7)، ۴۰۵، پارس، رانا، تیبا، ساینا و زامیاد',
    hwSpecFa: 'مدیریت VVT و توربو در ME7.4.9 (ST40F275+95320)؛ ظهور شبکه‌های CAN اکوماکس و بردهای CGE NoFlash.',
    remapNotesFa: 'اصلاح AFR و رفع ناک EF7، تنظیم Wastegate سورن توربو؛ الزام محاسبه دقیق Checksum در شبکه CAN.',
    anchorId: 's4:timeline:phase3',
  },
  {
    id: 'tl-ssat-maw-easyu',
    phase: 'phase3_90s',
    phaseBadgeFa: 'فاز ۳ · دهه ۹۰',
    yearsFa: '۱۳۹۵ تا ۱۴۰۰',
    ecuName: 'SSAT (NoFlash) · EasyU 2.5 · West Steel MAW (EM1001/EM1002)',
    vehiclesFa: '۴۰۵، پارس، ۲۰۶، ۲۰۷، رانا، دنا، پراید و تیبا',
    hwSpecFa: 'SSAT (میکرو ST10F273، پارت‌نامبرهای ۱۳۱۴/۱۳۱۶ فلش‌دار و ۱۳۵۴/۱۳۲۶ NoFlash)؛ MAW EM1002 برد سبز کوتاه با تبدیل OBD بین TU3 و TU5.',
    remapNotesFa: 'کاهش دمای فن MAW (۹۷→۹۲ کارخانه)؛ لحیم‌کاری آی‌سی فلش یا JTAG در نسخه‌های SSAT NoFlash.',
    anchorId: 's4:timeline:phase3',
  },
  {
    id: 'tl-me17',
    phase: 'phase3_90s',
    phaseBadgeFa: 'فاز ۳ · دهه ۹۰+',
    yearsFa: '۱۳۹۶ به بعد',
    ecuName: 'Bosch ME17.9.71 (Tricore)',
    vehiclesFa: 'دنا، پژو ۲۰۶، ۲۰۷ و رانا (موتورهای TU5 و EF7 یورو ۵)',
    hwSpecFa: 'میکرو چند هسته‌ای ۳۲ بیتی Tricore با قفل امنیتی TPROT/RSA و دریچه گاز تمام فلزی آلومینیومی.',
    remapNotesFa: 'دقت فوق‌العاده در کنترل دریچه برقی و مصرف سوخت؛ نیازمند دستگاه اورجینال Bench/GPT برای دور زدن قفل.',
    anchorId: 's4:timeline:phase3',
  },
  // Phase 4 (late 90s - 1403+)
  {
    id: 'tl-kesens-aecs',
    phase: 'phase4_1400s',
    phaseBadgeFa: 'فاز ۴ · دهه ۱۴۰۰',
    yearsFa: '۱۴۰۰ به بعد',
    ecuName: 'KESENS (تریکور) & AECS / FC34 (MA / ME / XU7P)',
    vehiclesFa: 'شاهین توربو (M15 TC)، تارا، دنا پلاس توربو اتوماتیک، ۲۰۷ اتوماتیک و پارس XU7P',
    hwSpecFa: 'تریکور یورو ۵؛ AECS FC34 در سه نسخه اتمسفریک MA، توربو ME (MT / With Vacuum / Without Vacuum) و XU7P.',
    remapNotesFa: 'در AECS به علت نبود مپ‌لیست آماده، ریمپ با WinOLS ضروری است؛ هماهنگی جداول Torque Optimum با TCU حیاتی است.',
    anchorId: 's4:timeline:phase4',
  },
  {
    id: 'tl-ezam-saga-ezu-s2',
    phase: 'phase4_1400s',
    phaseBadgeFa: 'فاز ۴ · دهه ۱۴۰۰',
    yearsFa: '۱۳۹۸ تا ۱۴۰۳+',
    ecuName: 'Ezam (SP16/SP13) · SAGA (Ipco_I16) · Crouse EZU · S2/ES2',
    vehiclesFa: 'پارس XU7P (SP16 سیمی)، زامیاد جدید (SP13 برقی)، دنا/سمند EF7 (SAGA/S2/EZU) و کوییک اتوماتیک',
    hwSpecFa: 'SAGA 16بیتی شبیه ME7.4.9؛ EZU کروز یورو ۵ با TCU مجزا؛ S2 قاب پلاستیکی مشکی تک‌سوکت.',
    remapNotesFa: 'در SP16 فقط Auto-Detect مجاز است؛ در SAGA قوانین ریمپ مشابه ME7.4.9 تک‌سوز؛ رفع خطای مخلوط سوخت S2 با آپدیت.',
    anchorId: 's4:timeline:phase4',
  },
  // China & Delphi Appendix
  {
    id: 'tl-china-bosch',
    phase: 'china_delphi',
    phaseBadgeFa: 'ضمیمه چینی · بوش',
    yearsFa: 'دهه ۹۰ تا ۱۴۰۳',
    ecuName: 'Bosch ME7.8 / ME7.8.8 (F01R00DC3J) / ME17 چینی',
    vehiclesFa: 'MVM 315، جک J3/S5 اتوماتیک، H30 Cross، لیفان X50، چانگان، چری تیگو ۵ و ۷',
    hwSpecFa: 'ME7.8.8 با میکرو ST10F275CFG و ایپرام 95080 (کد F01R00DC3J)؛ ME17 در دو نسخه قاب فلزی و پلاستیکی.',
    remapNotesFa: 'بحران ناک یورو ۵ در بنزین ایران و افت کشش دنده‌های ۳ و ۴؛ ریمپ AFR و جرقه برای سلامت پیستون ضروری است.',
    anchorId: 's4:timeline:china-delphi',
  },
  {
    id: 'tl-china-delphi',
    phase: 'china_delphi',
    phaseBadgeFa: 'ضمیمه چینی · دلفی',
    yearsFa: 'اواخر دهه ۸۰ تا ۱۴۰۳',
    ecuName: 'Delphi MT20U2 / MT22U / MT22.1 / MT22.3 / MT62 / MT80 / MT92',
    vehiclesFa: 'کاپرا، وینگل، لیفان X60/620/820، جک S5 دستی/GDI، KMC T8، دیگنیتی و آزرا (MT86)',
    hwSpecFa: 'الگوریتم Speed Density؛ MT92 دارای پردازنده ۶۴ بیتی Renesas؛ MT62 با ۸۰ پین و حافظه ۲۵۶KB؛ MT80 غیرقابل تعویض با بوش.',
    remapNotesFa: 'بکاپ کامل پیش از ریمپ (نبود فایل خام MT22.1)؛ در MT92 تنظیم دقیق Wastegate و رفع لگ توربو با حفظ AFR.',
    anchorId: 's4:timeline:china-delphi',
  },
  // Imported Appendix
  {
    id: 'tl-imported-korea-japan',
    phase: 'imported',
    phaseBadgeFa: 'ضمیمه وارداتی · کره و ژاپن',
    yearsFa: 'اواسط دهه ۸۰ تا اکنون',
    ecuName: 'Sim2K (141/241/341/240) · Kefico MEG 17.9.12 · Denso ژاپن',
    vehiclesFa: 'هیوندای سوناتا/سانتافه/اکسنت، کیا اپتیما/اسپورتیج/ریو و سوزوکی گراند ویتارا ۲۰۰۰/۲۴۰۰',
    hwSpecFa: 'Sim2K دو سوکت سنگین با فین خنک‌کننده (240 برای توربو 2.0T)؛ کفیکو مقاوم در برابر نوسان دینام؛ دنسو مدیریت دقیق VVT.',
    remapNotesFa: 'بکاپ اجباری در Sim2K و هماهنگ‌سازی جداول تعویض دنده گیربکس اتوماتیک؛ حساسیت بالای AFR در Sim2K.',
    anchorId: 's4:timeline:imported',
  },
];
