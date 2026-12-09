import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formalizeDyno2LessonMarkdown,
  scrubRemainingLazyAndChattyLosslessly,
  verifyAndStripBakhshChatLedgers,
} from './trilogyFormalizer.ts';
import { runTenVolumeGrandIntegrityAudit } from './tenVolumeGrandAudit.ts';

describe('Prompt 6 Trilogy Formalizer & 10-Volume Grand Integrity Audit', () => {
  it('verifyAndStripBakhshChatLedgers preserves 100% of hex/numeric ledger anchors while removing chat boilerplate', () => {
    const sample = [
      '## Pre-Flight Data Ledger (دفترکل داده‌های استخراج‌شده پیش از نگارش)',
      '- آدرس پایه: `0x14000` و `14FDA` و مقدار `58982` و کد `FCE6`',
      '---',
      '## بخش اول: ساختار حافظه زیمنس',
      'جدول اصلی در آدرس `0x14000` با کد `FCE6` و مقدار `58982` شروع می‌شود. پارت ۱ از ۳',
      '',
      '## Post-Flight Coverage Audit (ممیزی پوشش کامل)',
      '| شاخص | مقدار |',
      '| --- | --- |',
      '| آدرس شروع | 0x14000 |',
      '',
      '- **وضعیت فعلی:** تکمیل درس اول',
      '- **فرمان آماده ارسال برای ادامه:**',
      'ادامه بده: تولید درس ۲',
    ].join('\n');

    const res = verifyAndStripBakhshChatLedgers(sample, 'ch-test');
    assert.equal(res.ledgerCoveragePercent, 100);
    assert.equal(res.preFlightBlocksRemoved, 1);
    assert.equal(res.postFlightHeadersNormalized, 1);
    assert.ok(res.handoffFootersRemoved >= 1);
    assert.equal(res.partLabelsStripped, 1);
    assert.ok(res.cleanedMarkdown.includes('0x14000'));
    assert.ok(res.cleanedMarkdown.includes('14FDA'), 'Ledger-only anchor 14FDA must be preserved losslessly');
    assert.ok(res.cleanedMarkdown.includes('58982'));
    assert.ok(res.cleanedMarkdown.includes('FCE6'));
    assert.ok(!/Pre-Flight\s*Data\s*Ledger/i.test(res.cleanedMarkdown));
    assert.ok(!/Post-Flight\s*Coverage\s*Audit/i.test(res.cleanedMarkdown));
    assert.ok(!/ادامه\s*بده\s*:\s*تولید\s*درس/.test(res.cleanedMarkdown));
    assert.ok(!/پارت\s*۱\s*از\s*۳/.test(res.cleanedMarkdown));
  });

  it('formalizeDyno2LessonMarkdown rewrites conversational tone and prepends tailored [پیش‌نیاز و زبان ساده] box while preserving equations', () => {
    const raw = [
      'خوش آمدی شاگرد من! امروز درباره Transport Delay و معادله ۵۲۵۲ و Draper Formula یاد می‌گیریم.',
      '«استاد! چرا عدد روی داینو دیر تغییر می‌کند؟»',
      'دوست من، تاخیر انتقال گاز حدود 180 ms است و ضریب تبدیل 5252 یا 7024 ثابت می‌ماند.',
      'شاگرد من! آماده شدی بگو درس بعدی!',
      '## فاز سوم: ادامه مبحث',
    ].join('\n\n');

    const { formalizedBody: cleaned } = formalizeDyno2LessonMarkdown(raw, 9);
    assert.ok(cleaned.includes('[پیش‌نیاز و زبان ساده]'));
    assert.ok(cleaned.includes('Transport Delay'));
    assert.ok(cleaned.includes('5252'));
    assert.ok(cleaned.includes('7024'));
    assert.ok(cleaned.includes('180 ms'));
    assert.ok(!/شاگرد\s*من/.test(cleaned));
    assert.ok(!/بگو\s*درس\s*بعدی/.test(cleaned));
    assert.ok(!/«\s*استاد!/.test(cleaned));
    assert.ok(!/##\s*فاز\s*سوم/.test(cleaned));
  });

  it('scrubRemainingLazyAndChattyLosslessly removes lazy elisions without altering numeric/hex tokens', () => {
    const raw = 'در آدرس 0x68000 پارامترهای سوخت، جرقه، بوست و غیره تنظیم می‌شوند و الی آخر (etc.). به همین ترتیب، 55706 ثابت است.';
    const { cleaned } = scrubRemainingLazyAndChattyLosslessly(raw);
    assert.ok(cleaned.includes('0x68000'));
    assert.ok(cleaned.includes('55706'));
    assert.ok(!/و\s*غیره/.test(cleaned));
    assert.ok(!/الی\s*آخر/.test(cleaned));
    assert.ok(!/\betc\./i.test(cleaned));
    assert.ok(!/به\s*همین\s*ترتیب/.test(cleaned));
  });

  it('passes the complete 10-volume Grand Integrity Audit including compiled .docx media verification', async () => {
    const report = await runTenVolumeGrandIntegrityAudit({ verifyDocxMedia: true });

    assert.equal(report.summary.totalVolumes, 10);
    assert.equal(report.summary.sourceSpanCoveragePercent, 100);
    assert.equal(report.summary.uncoveredSourceSpans, 0);
    assert.equal(report.summary.brokenCrossRefsCount, 0);
    assert.equal(report.summary.asymmetricCrossRefsCount, 0);
    assert.equal(report.summary.missingDiskAssetsCount, 0);
    assert.equal(report.summary.missingPreviewAssetsCount, 0);
    assert.equal(report.summary.docxVolumesVerifiedCount, 10);
    assert.equal(report.summary.docxMediaErrorsCount, 0);
    assert.equal(report.summary.numericHexUnitErrorsCount, 0);
    assert.equal(report.summary.lazyPhrasesCount, 0, `Lazy phrases found: ${JSON.stringify(report.hygieneFindings.filter((f) => f.category === 'lazy_phrase'))}`);
    assert.equal(report.summary.chattyToneRemnantsCount, 0, `Chatty tone found: ${JSON.stringify(report.hygieneFindings.filter((f) => f.category === 'chatty_tone'))}`);
    assert.equal(report.summary.chatLedgerRemnantsCount, 0, `Chat ledgers found: ${JSON.stringify(report.hygieneFindings.filter((f) => f.category === 'chat_ledger'))}`);
    assert.equal(report.summary.vol10ValeoJ34ImagesLinked, 10);
    assert.equal(report.summary.vol10ValeoJ34VlmBlocks, 10);
    assert.equal(report.summary.bakhshLedgerAnchorsCoveragePercent, 100);

    for (const check of report.trilogyChecks) {
      assert.equal(check.passed, true, `Trilogy check failed: ${check.key} -> ${check.detail}`);
    }
    assert.equal(report.passed, true);
  });
});
