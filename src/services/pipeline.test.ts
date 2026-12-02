import test from 'node:test';
import assert from 'node:assert/strict';
import { executeAdaptiveVisualPipeline } from './adaptivePipelineOrchestrator';
import { skillRepository } from './skillRepository';

test('executeAdaptiveVisualPipeline processes Persian automotive text with Dyno, WinOLS, and Diag segments', async () => {
  const sampleDoc = `
# راهنمای جامع تیونینگ و کالیبراسیون ایسیو ME7.4.4 پژو 206 TU5

## فصل ۱: نتایج آزمون تست داینامومتر و ریمپ استیج ۱
پس از ریمپ استیج ۱، پیک توان خودرو از ۱۰۵ اسب بخار فابریک به ۱۲۸.۴ اسب بخار در دور موتور ۵۸۰۰ RPM افزایش یافت.
همچنین اوج گشتاور خروجی از ۱۴۲ نیوتن‌متر به ۱۷۲.۵ نیوتن‌متر در ۴۰۰۰ دور در دقیقه رسید.

## فصل ۲: جداول کالیبراسیون جرقه در WinOLS
جدول زاویه جرقه KFZW در آدرس هگز 0x68000 با ابعاد 12x16 شامل مقادیر آوانس جرقه است.
کالیبراسیون دقیق برای بنزین با اکتان ۹۵ اعمال شده است.

## فصل ۳: عیب‌یابی و کدهای خطای DTC و مدار دیاگ
در صورت ثبت کد خطای DTC P0300 (میس‌فایر تصادفی)، الگوریتم عیب‌یابی با بررسی کوئل دوبل و شمع‌ها آغاز می‌شود.
  `;

  const output = await executeAdaptiveVisualPipeline({
    documentText: sampleDoc,
    filename: 'peugeot-206-me744-tuning.md',
    topicTitle: 'ریمپ و کالیبراسیون ME7.4.4',
  });

  assert.ok(output.uploadHash.startsWith('sha256-'), 'Upload hash should be computed');
  assert.ok(output.sectionsProcessed >= 2, 'Should process at least 2 automotive visual sections');
  assert.equal(output.results.length, output.sectionsProcessed);

  // Check Dyno result
  const dynoSec = output.results.find((r) => r.skillId === 'dyno-graph-analyzer');
  assert.ok(dynoSec, 'Dyno section should be extracted');
  assert.equal(dynoSec.routeType, 'A_QUANTITATIVE');
  assert.equal(dynoSec.renderPayload.rendererType, 'native-dyno');

  // Check WinOLS result
  const winolsSec = output.results.find((r) => r.skillId === 'winols-calibration-map');
  assert.ok(winolsSec, 'WinOLS section should be extracted');
  assert.equal(winolsSec.routeType, 'A_QUANTITATIVE');
  assert.equal(winolsSec.renderPayload.rendererType, 'native-winols');

  // Check Diag result
  const diagSec = output.results.find((r) => r.skillId === 'ecu-diagnostic-flow');
  assert.ok(diagSec, 'Diagnostic flowchart section should be extracted');
  assert.equal(diagSec.routeType, 'B_DIAGRAM');
  assert.equal(diagSec.renderPayload.rendererType, 'native-mermaid');

  // Check provenance events logged in repository
  const events = await skillRepository.getRenderEvents();
  assert.ok(events.length > 0, 'Render events should be logged for provenance audit');
  const loggedUpload = events.find((e) => e.uploadHash === output.uploadHash);
  assert.ok(loggedUpload, 'Render event matching this uploadHash should exist');
});

test('executeAdaptiveVisualPipeline triggers Staging Skill synthesis when encountering novel oscilloscope waveform', async () => {
  const oscilloscopeDoc = `
# تحلیل شکل‌موج اسیلوسکوپ سوزن انژکتور پیزو الکتریک
بررسی سیگنال ولتاژ باز شدن و تخلیه انرژی سوزن انژکتور با اسیلوسکوپ دیجیتال ۲ کاناله.
شکل‌موج نشان‌دهنده پیک ولتاژ بازشدن ۷۰ ولت و زمان پاسخ‌دهی ۰.۲ میلی‌ثانیه است.
  `;

  const output = await executeAdaptiveVisualPipeline({
    documentText: oscilloscopeDoc,
    filename: 'piezo-injector-oscilloscope.md',
  });

  const oscSec = output.results.find((r) => r.skillId.includes('oscilloscope'));
  assert.ok(oscSec, 'Oscilloscope section should be detected');
  assert.ok(oscSec.isStagingSkill, 'Novel skill should be routed to staging');
  assert.equal(oscSec.routeType, 'A_QUANTITATIVE');

  // Verify that the staging skill was saved to the registry in staging status
  const stagingSkills = await skillRepository.getSkills({ status: 'staging' });
  const inRegistry = stagingSkills.find((s) => s.id === oscSec.skillId);
  assert.ok(inRegistry, 'Staging skill should be persisted in registry for admin approval');
  assert.equal(inRegistry.status, 'staging');
});
