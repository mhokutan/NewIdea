// Server answers in the reader's language (translation check 2026-12-22). The API sends a stable code and an English
// sentence; before this file the app showed that sentence in every language. An unknown code gives the plain "try
// again" text, never English in another language. Pure module: tested by tests/error-text.test.mjs.
const KEYS = {
  bad_name: 'err_name', not_editable: 'err_sent', reserved_name: 'err_reserved', bio_links: 'err_bio_links',
  bad_link: 'err_link', bad_links: 'err_link', too_many_links: 'err_link', link_blocked: 'err_link_blocked', bad_label: 'err_link_label',
  handle_unavailable: 'handle_taken', bad_handle: 'handle_format', bad_birth_date: 'err_birth', under_18: 'err_under_18',
  rate_limited: 'err_wait', auth_required: 'err_signed_out', account_inactive: 'err_account',
  no_conditions: 'err_gift_rules', gift_needs_promo: 'err_gift_first',
  already_in_chain: 'err_in_chain', no_free_seat: 'z_no_free', perk_ended: 'gift_none', perk_gone: 'gift_none', in_review: 'err_seats_review',
  upload_limit: 'err_upload_limit', too_many_drafts: 'err_drafts', bad_title: 'err_title', cta_link_missing: 'err_cta_link',
} as const;
export type ErrorKey = (typeof KEYS)[keyof typeof KEYS] | 'err_chain_name' | 'error' | 'net_err_p';

/** The text key for a failed request. `e` is the API's answer, or null when there was no answer at all. */
export function errorKey(e: { status: number; code: string } | null, where?: 'chain'): ErrorKey {
  if (!e || e.status === 0) return 'net_err_p';
  // A chain name has its own rules (length, links, rude words), so it gets its own sentence.
  if (where === 'chain' && (e.code === 'bad_name' || e.code === 'reserved_name')) return 'err_chain_name';
  return Object.prototype.hasOwnProperty.call(KEYS, e.code) ? KEYS[e.code as keyof typeof KEYS] : 'error';
}
