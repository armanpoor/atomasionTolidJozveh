import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TARGET_VOLUME_SEQUENCE,
  applyDeterministicSurgicalPatch,
  applyHitlGateDecision,
  assembleDeterministicDualLayerChapter,
  canPrepareVolumeStages1To3,
  canRunVolumeStage4,
  createInitialSequentialVolumeState,
  evaluateChapterStage5Full3Layer,
  prepareVolumeStages1To3Deterministic,
  recordChapterRewriteResult,
  renderDualLayerIRToMasterMarkdown,
  syncVolumeStateToNextVolume,
  validateMandatoryDualLayerChapterStructure,
  type SourceChapterInput,
} from './volumePipelineEngine.ts';
import type { SemanticSectionIR } from './types.ts';

function makeSampleChaptersForVolume(volNum: number): SourceChapterInput[] {
  if (volNum === 1) {
    return [
      {
        chapterId: 'ch-v1-1',
        orderIndex: 1,
        title: 'چرخه احتراق، تایمینگ TDC/BDC و نسبت AFR',
        shortSummary: 'مبانی مکانیک موتور و تایمینگ',
        unitIds: ['u-v1-1'],
        rawMarkdown: [
          'سلام به همه شاگرد من در این درس درباره TDC و BDC و AFR صحبت می‌کنیم.',
          'در موتور چهارزمانه، نسبت استوکیومتری AFR دقیقاً 14.7 و فشار پاشش PFI حدود 3.5 bar و در GDI برابر 200 bar است.',
          '',
          '| پارامتر | مقدار استاندارد | واحد |',
          '| --- | --- | --- |',
          '| فشار سوخت PFI | 3.5 | bar |',
          '| نسبت هوا به سوخت AFR | 14.7 | ratio |',
          '',
          'مقدار فشار منیفولد MAP در دور آرام حدود 32 kPa و زاویه IVO برابر 12 deg ثبت می‌شود.',
        ].join('\n'),
        figureAssets: [
          {
            src: '/diagrams/tdc-timing.svg',
            captionFa: 'نمودار زوایای تایمینگ سوپاپ و نقطه مرگ بالا TDC',
          },
        ],
      },
      {
        chapterId: 'ch-v1-2',
        orderIndex: 2,
        title: 'تست کمپرس خشک و تر و سامانه VVT',
        shortSummary: 'عیب‌یابی مکانیکی موتور',
        unitIds: ['u-v1-2'],
        rawMarkdown: [
          'کمپرس استاندارد سیلندر در موتور TU5 حدود 13.5 bar و حداکثر اختلاف مجاز بین سیلندرها 10% است.',
          'در صورت خطای زمان‌بندی VVT، کد خطای P0011 در حافظه ثبت می‌شود و پین 14 شیر OCV بررسی می‌گردد.',
        ].join('\n'),
      },
    ];
  }

  if (volNum === 2) {
    return [
      {
        chapterId: 'ch-v2-1',
        orderIndex: 1,
        title: 'شبکه CAN Bus، سیگنال PWM و ماژول BSI',
        shortSummary: 'معماری برق و مالتی‌پلکس',
        unitIds: ['u-v2-1'],
        rawMarkdown: [
          'در شبکه CAN Bus با تکیه بر دانش TDC و MAP از جلد قبل، مقاومت انتهایی دو سر پایه 6 و پایه 14 کانکتور OBD دقیقاً 60 ohm و ولتاژ CAN-H برابر 2.75 V است.',
          'فرکانس کنترل شیر برقی با PWM در BSI برابر 120 Hz و کد خطای ارتباطی U0100 ثبت می‌شود.',
        ].join('\n'),
      },
    ];
  }

  return [
    {
      chapterId: `ch-v${volNum}-1`,
      orderIndex: 1,
      title: `فصل مرجع جلد ${volNum}: تحلیل DTC، STFT/LTFT و پروتکل UDS`,
      shortSummary: `محتوای فنی جلد ${volNum}`,
      unitIds: [`u-v${volNum}-1`],
      rawMarkdown: [
        'مقادیر STFT و LTFT باید در بازه -5% تا +5% باشند؛ در صورت خروج از بازه کد P0171 و P0172 در سیستم OBD و UDS ثبت می‌گردد.',
        'ولتاژ مرجع سنسور روی پایه 22 برابر 5.0 V و آدرس حافظه 0x1A4F0 در جدول مرجع قفل شده است.',
        '',
        '| کد خطا | شرح فنی | آستانه عددی |',
        '| --- | --- | --- |',
        '| P0171 | مخلوط رقیق | +15% |',
        '| P0172 | مخلوط غنی | -15% |',
      ].join('\n'),
    },
  ];
}

test('1. Strict prerequisite order (1->2->3->4->6->7->8->5->9->10) and wave grouping', () => {
  const state = createInitialSequentialVolumeState();
  assert.deepEqual(
    TARGET_VOLUME_SEQUENCE.map((v) => v.volumeNumber),
    [1, 2, 3, 4, 6, 7, 8, 5, 9, 10]
  );
  assert.deepEqual(state.wave1Report.volumeNumbers, [1, 2, 3]);
  assert.deepEqual(state.wave2Report.volumeNumbers, [4, 6, 7, 8]);
  assert.deepEqual(state.wave3Report.volumeNumbers, [5, 9, 10]);

  // Only Vol 1 is allowed initially
  assert.equal(canPrepareVolumeStages1To3(state, 'vol-ref-01-engine-mechanics').allowed, true);
  assert.equal(canPrepareVolumeStages1To3(state, 'vol-ref-02-electrical-multiplex').allowed, false);
  assert.equal(canPrepareVolumeStages1To3(state, 'vol-ref-04-ecu-fundamentals').allowed, false);
  assert.equal(canPrepareVolumeStages1To3(state, 'vol-ref-08-hybrid-ev').allowed, false);
  assert.equal(canPrepareVolumeStages1To3(state, 'vol-ref-05-advanced-remap-winols').allowed, false);
  assert.equal(canPrepareVolumeStages1To3(state, 'vol-master-09-test-tools-dyno').allowed, false);
  assert.equal(canPrepareVolumeStages1To3(state, 'vol-master-10-remap-tuning-winols').allowed, false);
});

test('2. Mandatory HITL Gate strictly blocks Stage 4 until explicit human approval', () => {
  let state = createInitialSequentialVolumeState();
  const prep = prepareVolumeStages1To3Deterministic({
    state,
    volumeId: 'vol-ref-01-engine-mechanics',
    volumeTitle: 'جلد ۱: مکانیک موتور',
    chapters: makeSampleChaptersForVolume(1),
  });
  state = prep.state;

  assert.equal(prep.entry.status, 'awaiting_hitl_approval');
  assert.equal(prep.entry.hitlApproved, false);
  assert.ok(prep.entry.hitlArtifacts);
  assert.ok(prep.entry.hitlArtifacts.visualDiffs.length > 0, 'Should detect chatty tone / table / fig diffs');
  assert.ok(prep.entry.hitlArtifacts.lockedFigures.length >= 1, 'Should lock figure asset [[FIG_001]]');
  assert.ok(prep.entry.hitlArtifacts.lockedTables.length >= 1, 'Should lock table asset [[TBL_001]]');

  // Stage 4 MUST remain strictly blocked before HITL approval
  const blockedCheck = canRunVolumeStage4(state, 'vol-ref-01-engine-mechanics');
  assert.equal(blockedCheck.allowed, false);
  assert.match(blockedCheck.reasonFa || '', /HITL Gate|تأیید انسانی/);

  // Saving draft HITL edits without approveHitl=true still keeps Stage 4 locked
  const draftEdit = applyHitlGateDecision({
    state,
    volumeId: 'vol-ref-01-engine-mechanics',
    actorName: 'مهندس ناظر',
    approveHitl: false,
  });
  assert.equal(canRunVolumeStage4(draftEdit.state, 'vol-ref-01-engine-mechanics').allowed, false);

  // Explicit approval unlocks Stage 4
  const approved = applyHitlGateDecision({
    state: draftEdit.state,
    volumeId: 'vol-ref-01-engine-mechanics',
    actorName: 'مهندس ناظر',
    approveHitl: true,
  });
  assert.equal(approved.entry.hitlApproved, true);
  assert.equal(approved.entry.status, 'hitl_approved_ready_stage4');
  assert.equal(canRunVolumeStage4(approved.state, 'vol-ref-01-engine-mechanics').allowed, true);
});

test('3. Mandatory Dual-Layer Structure Validator detects missing zones, chatty tone, and contradictory redefinitions', () => {
  const brokenIR: SemanticSectionIR = {
    sectionId: 'ch-broken',
    chapterId: 'ch-broken',
    title: 'فصل ناقص',
    scaffoldingBlocks: [],
    authoritativeCoreBlocks: [],
    blocks: [
      {
        id: 'b-1',
        kind: 'paragraph',
        layer: 'authoritative_core',
        sourceChunkIds: ['chunk-1'],
        text: 'سلام به همه شاگرد من این فقط یک پاراگراف کوتاه است و غیره.',
      },
    ],
    sourceChunkIds: ['chunk-1'],
    coveredKnowledgeUnitIds: [],
    newTaughtConcepts: [],
    newLockedSymbols: [
      {
        symbolOrTerm: 'TDC',
        canonicalDefinitionFa: 'تعریف کاملاً متناقض برای نقطه مرگ بالا در جلد ۲',
      },
    ],
    generatedAt: new Date().toISOString(),
    modelUsed: 'test',
    tierUsed: 'manual',
  };

  const state = createInitialSequentialVolumeState();
  state.termProvenanceByVolume['tdc'] = {
    volumeNumber: 1,
    volumeId: 'vol-ref-01-engine-mechanics',
    chapterId: 'ch-v1-1',
    canonicalDefinitionFa: 'بالاترین نقطه حرکت پیستون در سیلندر',
  };

  const check = validateMandatoryDualLayerChapterStructure({
    sectionIR: brokenIR,
    expectedLockedTokens: ['[[FIG_001]]', '[[TBL_001]]'],
    priorPedagogicalState: state.pedagogicalState,
    priorLivingGlossary: state.livingGlossary,
    termProvenanceByVolume: state.termProvenanceByVolume,
    currentVolumeNumber: 2,
  });

  assert.equal(check.passed, false);
  assert.equal(check.hasScaffoldingTopBox, false);
  assert.equal(check.hasZeroChattyOrTeacherStudentTone, false);
  assert.equal(check.hasAllLockedAssetsDescribed, false);
  assert.equal(check.hasPracticalChecklist, false);
  assert.equal(check.hasIranWorkshopClinicalCase, false);
  assert.equal(check.hasThirtySecondSummary, false);
  assert.equal(check.hasNextChapterLink, false);
  assert.equal(check.hasZeroRedundantOrConflictingRedefinitions, false);
  assert.ok(check.redefinitionConflictsFa.length === 1);
});

test('4. Stage 5 full_3_layer catches failures and Automatic Surgical Patch repairs to 100% pass', () => {
  let state = createInitialSequentialVolumeState();
  state = prepareVolumeStages1To3Deterministic({
    state,
    volumeId: 'vol-ref-01-engine-mechanics',
    volumeTitle: 'جلد ۱: مکانیک موتور',
    chapters: makeSampleChaptersForVolume(1),
  }).state;
  state = applyHitlGateDecision({
    state,
    volumeId: 'vol-ref-01-engine-mechanics',
    actorName: 'آزمون',
    approveHitl: true,
  }).state;

  const vol = state.volumes.find((v) => v.volumeId === 'vol-ref-01-engine-mechanics')!;
  const ch = vol.chapters[0];

  // Deliberately create an incomplete IR missing scaffolding, closing quartet, locked tokens & numeric anchors
  const incompleteIR: SemanticSectionIR = {
    sectionId: ch.chapterId,
    chapterId: ch.chapterId,
    title: ch.title,
    scaffoldingBlocks: [],
    authoritativeCoreBlocks: [],
    blocks: [
      {
        id: 'raw-1',
        kind: 'paragraph',
        layer: 'authoritative_core',
        sourceChunkIds: [`chunk-${ch.chapterId}`],
        text: 'توضیح علمی کوتاه درباره چرخه احتراق موتور چهارزمانه و رفتار سوپاپ‌ها در سرعت‌های مختلف کاری موتور برای آزمون ترمیم جراحی خودکار مرحله پنجم.',
      },
      {
        id: 'raw-2',
        kind: 'paragraph',
        layer: 'authoritative_core',
        sourceChunkIds: [`chunk-${ch.chapterId}`],
        text: 'در ادامه فرآیند مکش و تراکم و تخلیه دود به‌صورت پیوسته با کنترل زمان‌بندی دقیق انجام می‌شود تا پایداری عملکرد موتور حفظ شود.',
      },
    ],
    sourceChunkIds: [`chunk-${ch.chapterId}`],
    coveredKnowledgeUnitIds: [],
    newTaughtConcepts: [],
    newLockedSymbols: [],
    generatedAt: new Date().toISOString(),
    modelUsed: 'test-model',
    tierUsed: 'manual',
  };

  const firstAudit = evaluateChapterStage5Full3Layer({
    sectionIR: incompleteIR,
    chapter: ch,
    finishReason: 'STOP',
    priorPedagogicalState: state.pedagogicalState,
    priorLivingGlossary: state.livingGlossary,
    termProvenanceByVolume: state.termProvenanceByVolume,
    currentVolumeNumber: 1,
  });

  assert.equal(firstAudit.structureCheck.passed, false);
  assert.equal(firstAudit.stage5Report.overallPassed, false);

  // Run Automatic Surgical Patch
  const patch = applyDeterministicSurgicalPatch({
    sectionIR: firstAudit.cleanedIR,
    chapter: ch,
    structureCheck: firstAudit.structureCheck,
    stage5Report: firstAudit.stage5Report,
    lockedFigures: vol.hitlArtifacts!.lockedFigures,
    lockedTables: vol.hitlArtifacts!.lockedTables,
    pedagogicalState: state.pedagogicalState,
    livingGlossary: state.livingGlossary,
    volumeNumber: 1,
    volumeTitle: vol.title,
  });

  assert.ok(patch.patchedBlockIds.length >= 4);

  // Re-evaluate after Surgical Patch
  const secondAudit = evaluateChapterStage5Full3Layer({
    sectionIR: patch.patchedIR,
    chapter: ch,
    finishReason: 'STOP',
    priorPedagogicalState: state.pedagogicalState,
    priorLivingGlossary: state.livingGlossary,
    termProvenanceByVolume: state.termProvenanceByVolume,
    currentVolumeNumber: 1,
  });

  assert.equal(secondAudit.structureCheck.passed, true, secondAudit.structureCheck.missingMandatoryElementsFa.join('; '));
  assert.equal(secondAudit.stage5Report.reverseQa?.passed, true);
  assert.equal(secondAudit.stage5Report.misconceptionAudit?.passed, true);
  assert.equal(secondAudit.stage5Report.overallPassed, true);
});

test('5. End-to-end Wave 1 (Vols 1 -> 2 -> 3) live sync of PedagogicalState & LivingGlossary unlocks Vol 4', () => {
  let state = createInitialSequentialVolumeState();
  const wave1Ids = [
    'vol-ref-01-engine-mechanics',
    'vol-ref-02-electrical-multiplex',
    'vol-ref-03-diagnostics-dtc',
  ];

  for (const volId of wave1Ids) {
    const spec = TARGET_VOLUME_SEQUENCE.find((v) => v.volumeId === volId)!;

    // 1. Prepare Stages 1-3 (HITL Gate)
    const prep = prepareVolumeStages1To3Deterministic({
      state,
      volumeId: volId,
      volumeTitle: spec.shortTitleFa,
      chapters: makeSampleChaptersForVolume(spec.volumeNumber),
    });
    state = prep.state;

    // 2. Approve HITL Gate
    state = applyHitlGateDecision({
      state,
      volumeId: volId,
      actorName: 'سردبیر مرجع',
      approveHitl: true,
    }).state;

    const entry = state.volumes.find((v) => v.volumeId === volId)!;

    // 3. Stage 4 + Immediate Stage 5 full_3_layer on every chapter
    for (const ch of entry.chapters) {
      const enabledBridges = (entry.hitlArtifacts?.bridgeModules || []).filter((b) => b.enabled);
      let ir = assembleDeterministicDualLayerChapter({
        volumeNumber: spec.volumeNumber,
        volumeTitle: entry.title,
        chapter: ch,
        enabledBridgeModules: enabledBridges,
        lockedFigures: entry.hitlArtifacts?.lockedFigures || [],
        lockedTables: entry.hitlArtifacts?.lockedTables || [],
        pedagogicalState: state.pedagogicalState,
        livingGlossary: state.livingGlossary,
      });

      let audit = evaluateChapterStage5Full3Layer({
        sectionIR: ir,
        chapter: ch,
        finishReason: 'STOP',
        priorPedagogicalState: state.pedagogicalState,
        priorLivingGlossary: state.livingGlossary,
        termProvenanceByVolume: state.termProvenanceByVolume,
        currentVolumeNumber: spec.volumeNumber,
      });

      const patchHistory = [];
      if (!audit.stage5Report.overallPassed || !audit.structureCheck.passed) {
        const patch = applyDeterministicSurgicalPatch({
          sectionIR: audit.cleanedIR,
          chapter: ch,
          structureCheck: audit.structureCheck,
          stage5Report: audit.stage5Report,
          lockedFigures: entry.hitlArtifacts?.lockedFigures || [],
          lockedTables: entry.hitlArtifacts?.lockedTables || [],
          pedagogicalState: state.pedagogicalState,
          livingGlossary: state.livingGlossary,
          volumeNumber: spec.volumeNumber,
          volumeTitle: entry.title,
        });
        ir = patch.patchedIR;
        audit = evaluateChapterStage5Full3Layer({
          sectionIR: ir,
          chapter: ch,
          finishReason: 'STOP',
          priorPedagogicalState: state.pedagogicalState,
          priorLivingGlossary: state.livingGlossary,
          termProvenanceByVolume: state.termProvenanceByVolume,
          currentVolumeNumber: spec.volumeNumber,
        });
        patchHistory.push({
          attempt: 1,
          patchedBlockIds: patch.patchedBlockIds,
          reasonSummaryFa: patch.reasonSummaryFa,
          passedAfterPatch: audit.stage5Report.overallPassed,
          patchedAt: new Date().toISOString(),
        });
      }

      assert.equal(audit.structureCheck.passed, true, `Vol ${spec.volumeNumber} ${ch.chapterId}: ${audit.structureCheck.missingMandatoryElementsFa.join('; ')}`);
      assert.equal(audit.stage5Report.overallPassed, true, `Vol ${spec.volumeNumber} ${ch.chapterId} failed Stage 5`);

      // Verify compiled markdown contains mandatory top scaffolding box & zero chatty remnants
      const md = renderDualLayerIRToMasterMarkdown(audit.cleanedIR);
      assert.match(md, /\[پیش‌نیاز و زبان ساده\]/);
      assert.doesNotMatch(md, /شاگرد من|سلام به همه/);

      state = recordChapterRewriteResult({
        state,
        volumeId: volId,
        chapterId: ch.chapterId,
        sectionIR: audit.cleanedIR,
        structureCheck: audit.structureCheck,
        stage5Report: audit.stage5Report,
        surgicalPatchHistory: patchHistory,
        executionModeUsed: 'deterministic_zero_loss',
        modelUsed: 'deterministic-zero-loss-compiler',
      });
    }

    // 4. End-of-Volume Sync to Next Volume
    const synced = syncVolumeStateToNextVolume({
      state,
      volumeId: volId,
      publishedToLibrary: true,
    });
    state = synced.state;
    assert.ok(synced.syncRecord.totalCumulativeConceptsCount > 0);
    assert.ok(synced.syncRecord.totalCumulativeGlossaryTermsCount > 0);
  }

  // Verify Wave 1 (Vols 1-3) is 100% complete & synced
  assert.equal(state.wave1Report.allVolumesPassedAndSynced, true);
  assert.equal(state.wave1Report.completedVolumesCount, 3);
  assert.equal(state.wave1Report.overallCoveragePercent, 100);
  assert.equal(state.wave1Report.avgReverseBlindQaScore, 100);

  // Verify TDC & MAP were locked in Vol 1 and NOT redefined in Vol 2
  assert.equal(state.termProvenanceByVolume['tdc']?.volumeNumber, 1);
  assert.equal(state.termProvenanceByVolume['can']?.volumeNumber, 2);
  assert.equal(state.termProvenanceByVolume['stft']?.volumeNumber, 3);

  // Verify Vol 4 is now unlocked for Wave 2 (Stages 1-3), while Vol 6 remains strictly locked
  assert.equal(canPrepareVolumeStages1To3(state, 'vol-ref-04-ecu-fundamentals').allowed, true);
  assert.equal(canPrepareVolumeStages1To3(state, 'vol-ref-06-transmission-chassis-ev').allowed, false);
});
