import * as migration_20260718_152236 from './20260718_152236';
import * as migration_20260729_181721_check_aanvragen from './20260729_181721_check_aanvragen';
import * as migration_20260730_165530_check_runs from './20260730_165530_check_runs';
import * as migration_20260803_201709_partner_aanvragen from './20260803_201709_partner_aanvragen';
import * as migration_20260805_203609 from './20260805_203609';
import * as migration_20260805_211835 from './20260805_211835';
import * as migration_20260815_154536 from './20260815_154536';
import * as migration_20261013_162150_site_core_0_22 from './20261013_162150_site_core_0_22';
import * as migration_20261103_013000_drop_figma_seat from './20261103_013000_drop_figma_seat';
import * as migration_20261126_140500_email_consent from './20261126_140500_email_consent';
import * as migration_20261126_160500_b2b_kvk from './20261126_160500_b2b_kvk';
import * as migration_20261126_232114_content_endpoint from './20261126_232114_content_endpoint';
import * as migration_20261127_170000_content_refactor from './20261127_170000_content_refactor';
import * as migration_20261127_190000_partner_v33_rungs from './20261127_190000_partner_v33_rungs';
import * as migration_20261127_200000_redesign_v5_blocks from './20261127_200000_redesign_v5_blocks';
import * as migration_20261127_200500_redesign_v5_content from './20261127_200500_redesign_v5_content';
import * as migration_20261127_225200_redesign_v8_frame_labels from './20261127_225200_redesign_v8_frame_labels';
import * as migration_20261127_225300_redesign_v8_content from './20261127_225300_redesign_v8_content';
import * as migration_20261201_174500_home_drop_exit_faq from './20261201_174500_home_drop_exit_faq';
import * as migration_20261201_190000_marketing_optouts from './20261201_190000_marketing_optouts';
import * as migration_20261202_150447_contest_woerden from './20261202_150447_contest_woerden';
import * as migration_20261207_180000_editor_users_site_claims from './20261207_180000_editor_users_site_claims';
import * as migration_20261207_190000_editor_drafts from './20261207_190000_editor_drafts';
import * as migration_20261209_130000_contest_prize_care from './20261209_130000_contest_prize_care';
import * as migration_20261209_140000_pricelist_v2_content from './20261209_140000_pricelist_v2_content';
import * as migration_20261209_150000_contest_c1_v3 from './20261209_150000_contest_c1_v3';
import * as migration_20261209_173000_contest_c1v3_je from './20261209_173000_contest_c1v3_je';
import * as migration_20261212_190000_pricelist_v2_redraft from './20261212_190000_pricelist_v2_redraft';
import * as migration_20261212_235000_prijzen_managed_faq from './20261212_235000_prijzen_managed_faq';
import * as migration_20261213_001000_niche_landing_pages from './20261213_001000_niche_landing_pages';
import * as migration_20261213_010000_contest_form_v1213 from './20261213_010000_contest_form_v1213';
import * as migration_20261213_010050_contest_bar from './20261213_010050_contest_bar';
import * as migration_20261213_010060_contest_bar_detail from './20261213_010060_contest_bar_detail';
import * as migration_20261213_010100_contest_form_v1213_copy from './20261213_010100_contest_form_v1213_copy';
import * as migration_20261213_020000_remove_eyebrows from './20261213_020000_remove_eyebrows';
import * as migration_20261215_170000_contest_golive_copy from './20261215_170000_contest_golive_copy';
import * as migration_20261224_120000_phase1_legal_g5_and_contact_phone from './20261224_120000_phase1_legal_g5_and_contact_phone';
import * as migration_20261224_130000_restore_en_voor_ontwerpstudios from './20261224_130000_restore_en_voor_ontwerpstudios';
import * as migration_20261229_170000_copy_faq_rows_and_op_maat_bullet from './20261229_170000_copy_faq_rows_and_op_maat_bullet';
import * as migration_20261229_220000_legal_and_copy_cms from './20261229_220000_legal_and_copy_cms';

export const migrations = [
  {
    up: migration_20260718_152236.up,
    down: migration_20260718_152236.down,
    name: '20260718_152236',
  },
  {
    up: migration_20260729_181721_check_aanvragen.up,
    down: migration_20260729_181721_check_aanvragen.down,
    name: '20260729_181721_check_aanvragen',
  },
  {
    up: migration_20260730_165530_check_runs.up,
    down: migration_20260730_165530_check_runs.down,
    name: '20260730_165530_check_runs',
  },
  {
    up: migration_20260803_201709_partner_aanvragen.up,
    down: migration_20260803_201709_partner_aanvragen.down,
    name: '20260803_201709_partner_aanvragen',
  },
  {
    up: migration_20260805_203609.up,
    down: migration_20260805_203609.down,
    name: '20260805_203609',
  },
  {
    up: migration_20260805_211835.up,
    down: migration_20260805_211835.down,
    name: '20260805_211835',
  },
  {
    up: migration_20260815_154536.up,
    down: migration_20260815_154536.down,
    name: '20260815_154536',
  },
  {
    up: migration_20261013_162150_site_core_0_22.up,
    down: migration_20261013_162150_site_core_0_22.down,
    name: '20261013_162150_site_core_0_22',
  },
  {
    up: migration_20261103_013000_drop_figma_seat.up,
    down: migration_20261103_013000_drop_figma_seat.down,
    name: '20261103_013000_drop_figma_seat',
  },
  {
    up: migration_20261126_140500_email_consent.up,
    down: migration_20261126_140500_email_consent.down,
    name: '20261126_140500_email_consent',
  },
  {
    up: migration_20261126_160500_b2b_kvk.up,
    down: migration_20261126_160500_b2b_kvk.down,
    name: '20261126_160500_b2b_kvk',
  },
  {
    up: migration_20261126_232114_content_endpoint.up,
    down: migration_20261126_232114_content_endpoint.down,
    name: '20261126_232114_content_endpoint',
  },
  {
    up: migration_20261127_170000_content_refactor.up,
    down: migration_20261127_170000_content_refactor.down,
    name: '20261127_170000_content_refactor',
  },
  {
    up: migration_20261127_190000_partner_v33_rungs.up,
    down: migration_20261127_190000_partner_v33_rungs.down,
    name: '20261127_190000_partner_v33_rungs',
  },
  {
    up: migration_20261127_200000_redesign_v5_blocks.up,
    down: migration_20261127_200000_redesign_v5_blocks.down,
    name: '20261127_200000_redesign_v5_blocks',
  },
  {
    up: migration_20261127_200500_redesign_v5_content.up,
    down: migration_20261127_200500_redesign_v5_content.down,
    name: '20261127_200500_redesign_v5_content',
  },
  {
    up: migration_20261127_225200_redesign_v8_frame_labels.up,
    down: migration_20261127_225200_redesign_v8_frame_labels.down,
    name: '20261127_225200_redesign_v8_frame_labels',
  },
  {
    up: migration_20261127_225300_redesign_v8_content.up,
    down: migration_20261127_225300_redesign_v8_content.down,
    name: '20261127_225300_redesign_v8_content',
  },
  {
    up: migration_20261201_174500_home_drop_exit_faq.up,
    down: migration_20261201_174500_home_drop_exit_faq.down,
    name: '20261201_174500_home_drop_exit_faq',
  },
  {
    up: migration_20261201_190000_marketing_optouts.up,
    down: migration_20261201_190000_marketing_optouts.down,
    name: '20261201_190000_marketing_optouts',
  },
  {
    up: migration_20261202_150447_contest_woerden.up,
    down: migration_20261202_150447_contest_woerden.down,
    name: '20261202_150447_contest_woerden',
  },
  {
    up: migration_20261207_180000_editor_users_site_claims.up,
    down: migration_20261207_180000_editor_users_site_claims.down,
    name: '20261207_180000_editor_users_site_claims',
  },
  {
    up: migration_20261207_190000_editor_drafts.up,
    down: migration_20261207_190000_editor_drafts.down,
    name: '20261207_190000_editor_drafts',
  },
  {
    up: migration_20261209_130000_contest_prize_care.up,
    down: migration_20261209_130000_contest_prize_care.down,
    name: '20261209_130000_contest_prize_care',
  },
  {
    up: migration_20261209_140000_pricelist_v2_content.up,
    down: migration_20261209_140000_pricelist_v2_content.down,
    name: '20261209_140000_pricelist_v2_content',
  },
  {
    up: migration_20261209_150000_contest_c1_v3.up,
    down: migration_20261209_150000_contest_c1_v3.down,
    name: '20261209_150000_contest_c1_v3',
  },
  {
    up: migration_20261209_173000_contest_c1v3_je.up,
    down: migration_20261209_173000_contest_c1v3_je.down,
    name: '20261209_173000_contest_c1v3_je',
  },
  {
    up: migration_20261212_190000_pricelist_v2_redraft.up,
    down: migration_20261212_190000_pricelist_v2_redraft.down,
    name: '20261212_190000_pricelist_v2_redraft',
  },
  {
    up: migration_20261212_235000_prijzen_managed_faq.up,
    down: migration_20261212_235000_prijzen_managed_faq.down,
    name: '20261212_235000_prijzen_managed_faq',
  },
  {
    up: migration_20261213_001000_niche_landing_pages.up,
    down: migration_20261213_001000_niche_landing_pages.down,
    name: '20261213_001000_niche_landing_pages',
  },
  {
    up: migration_20261213_010000_contest_form_v1213.up,
    down: migration_20261213_010000_contest_form_v1213.down,
    name: '20261213_010000_contest_form_v1213',
  },
  {
    up: migration_20261213_010050_contest_bar.up,
    down: migration_20261213_010050_contest_bar.down,
    name: '20261213_010050_contest_bar',
  },
  {
    up: migration_20261213_010060_contest_bar_detail.up,
    down: migration_20261213_010060_contest_bar_detail.down,
    name: '20261213_010060_contest_bar_detail',
  },
  {
    up: migration_20261213_010100_contest_form_v1213_copy.up,
    down: migration_20261213_010100_contest_form_v1213_copy.down,
    name: '20261213_010100_contest_form_v1213_copy',
  },
  {
    up: migration_20261213_020000_remove_eyebrows.up,
    down: migration_20261213_020000_remove_eyebrows.down,
    name: '20261213_020000_remove_eyebrows',
  },
  {
    up: migration_20261215_170000_contest_golive_copy.up,
    down: migration_20261215_170000_contest_golive_copy.down,
    name: '20261215_170000_contest_golive_copy',
  },
  {
    up: migration_20261224_120000_phase1_legal_g5_and_contact_phone.up,
    down: migration_20261224_120000_phase1_legal_g5_and_contact_phone.down,
    name: '20261224_120000_phase1_legal_g5_and_contact_phone',
  },
  {
    up: migration_20261224_130000_restore_en_voor_ontwerpstudios.up,
    down: migration_20261224_130000_restore_en_voor_ontwerpstudios.down,
    name: '20261224_130000_restore_en_voor_ontwerpstudios',
  },
  {
    up: migration_20261229_170000_copy_faq_rows_and_op_maat_bullet.up,
    down: migration_20261229_170000_copy_faq_rows_and_op_maat_bullet.down,
    name: '20261229_170000_copy_faq_rows_and_op_maat_bullet',
  },
  {
    up: migration_20261229_220000_legal_and_copy_cms.up,
    down: migration_20261229_220000_legal_and_copy_cms.down,
    name: '20261229_220000_legal_and_copy_cms',
  },
];
