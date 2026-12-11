/**
 * Canonical Barrel for Volume 8 (`vol-ref-08-hybrid-ev`) Comprehensive Content:
 *  - Author metadata (`VOL8_AUTHOR_*`)
 *  - 11 Verified Visual Asset definitions (1 preserved + 10 new)
 *  - Chapters 1..4 Deep Zero-Knowledge, Life-Safety Markdown
 *  - Chapter 5 (`ch-ecu14-l14`) Architectural Lead-In & Capstone Bridges + Vol 9/10 Pre-requisite Bridges
 *
 * Authored by: مهندس حسین روستا (Hossein Roosta) <hossein.roosta.90@gmail.com> (owner)
 */

export {
  VOL8_AUTHOR_EMAIL,
  VOL8_AUTHOR_DISPLAY_NAME,
  VOL8_SUBMITTED_BY_ROLE,
  VOL8_AUTHOR_SIGNATURE_FA,
  VOL8_CH1_FIGURE_ASSETS,
  VOL8_CH2_FIGURE_ASSETS,
  VOL8_CH3_FIGURE_ASSETS,
  VOL8_CH4_FIGURE_ASSETS,
  VOL8_CH1_MARKDOWN,
} from './vol8MetaAndCh1.ts';

export { VOL8_CH2_MARKDOWN, VOL8_CH3_MARKDOWN } from './vol8Ch2AndCh3.ts';

export {
  VOL8_CH4_MARKDOWN,
  getVol8Ecu14LeadInMarkdown,
  getVol8Ecu14CapstoneMarkdown,
  getVol8Ecu14Figures,
  getVol8Ecu14Anchors,
} from './vol8Ch4AndBridge.ts';
