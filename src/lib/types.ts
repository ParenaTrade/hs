// Heraklesbet Backoffice — veri modeli tipleri (0001_init.sql ile eşleşir)

export type OperatorRole = "admin" | "finance" | "support" | "marketing" | "viewer";
export type MemberStatus = "active" | "suspended" | "deleted";
export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";
export type TxnType = "deposit" | "withdrawal" | "balance_correction" | "bonus_grant" | "bet_settlement";
export type TxnStatus = "pending" | "approved" | "rejected";
export type KycStatus = "pending" | "approved" | "rejected";
export type BetStatus = "pending" | "won" | "lost" | "cashout" | "cancelled";
export type PromoType = "welcome" | "deposit" | "threshold" | "loss" | "manual" | "trial";
export type ReferralStatus = "requested" | "paid" | "reset";

export interface Operator {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: OperatorRole;
  team: string;
  totp_enabled: boolean;
  active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface Member {
  id: string;
  username: string;
  email: string | null;
  phone: string | null;
  tckn: string | null;
  first_name: string | null;
  last_name: string | null;
  status: MemberStatus;
  verification: VerificationStatus;
  balance: number;
  vip_code: string | null;
  tags: string[];
  restrictions: Record<string, boolean>;
  is_online: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  member_id: string;
  username?: string;
  type: TxnType;
  status: TxnStatus;
  asset: string;
  amount: number;
  try_amount: number | null;
  provider: string | null;
  provider_ref: string | null;
  meta: Record<string, unknown>;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface PaymentMethod {
  id: string;
  label: string;
  slug: string;
  kind: string;
  direction: "deposit" | "withdrawal" | "both";
  provider: string | null;
  min_amount: number | null;
  max_amount: number | null;
  is_anonymous: boolean;
  active: boolean;
  sort_order: number;
}

export interface IbanAccount {
  id: string;
  label: string;
  holder: string;
  iban: string;
  bank: string;
  min_amount: number | null;
  max_amount: number | null;
  active: boolean;
}

export interface KycDocument {
  id: string;
  member_id: string;
  username?: string;
  doc_type: string;
  file_path: string;
  status: KycStatus;
  reject_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface VerificationCode {
  id: string;
  member_id: string | null;
  contact: string;
  code: string;
  purpose: string;
  used: boolean;
  expires_at: string;
  ip: string | null;
  created_at: string;
}

export interface GameProvider {
  id: string;
  name: string;
  slug: string;
  categories: string[];
  active: boolean;
  last_sync_at: string | null;
}

export interface Game {
  id: string;
  name: string;
  code: string;
  provider_id: string | null;
  provider?: string;
  aggregator: string | null;
  category: string;
  active: boolean;
  priority: number;
  added_at: string;
  last_sync_at: string | null;
}

export interface Bet {
  id: string;
  member_id: string;
  username?: string;
  kind: "sports" | "casino";
  provider: string | null;
  game_name: string | null;
  game_code: string | null;
  market: string | null;
  selection: string | null;
  stake: number;
  odds: number | null;
  payout: number;
  status: BetStatus;
  created_at: string;
}

export interface Promotion {
  id: string;
  code: string;
  name: string;
  type: PromoType;
  description: string | null;
  image_url: string | null;
  bonus_rule: string;
  casino_turnover: string | null;
  sports_turnover: string | null;
  min_deposit: number | null;
  max_bonus: number | null;
  active: boolean;
  created_at: string;
}

export interface BonusCode {
  id: string;
  code: string;
  name: string;
  promotion_id: string | null;
  bonus_amount: number;
  casino_turnover: string | null;
  sports_turnover: string | null;
  conditions: string[];
  active: boolean;
  created_at: string;
}

export interface BonusGrant {
  id: string;
  member_id: string;
  username?: string;
  promotion_id: string | null;
  bonus_code_id: string | null;
  source: string;
  granted_amount: number;
  balance: number;
  turns_used: number;
  status: string;
  granted_at: string;
}

export interface VipLevel {
  id: string;
  code: string;
  name_tr: string;
  name_en: string | null;
  name_he: string | null;
  turnover_threshold: number;
  sort_order: number;
}

export interface ReferralClaim {
  id: string;
  member_id: string;
  username?: string;
  period: string;
  amount: number;
  status: ReferralStatus;
  requested_at: string;
  paid_at: string | null;
}

export interface ScratchPrize {
  id: string;
  prize_key: string;
  label: string;
  amount: number;
  win_weight: number;
  display_weight: number;
  color: string;
  is_grand: boolean;
  active: boolean;
  sort_order: number;
}

export interface ScratchTicket {
  id: string;
  serial: string;
  member_id: string;
  username?: string;
  prize_id: string | null;
  status: "pending" | "scratched" | "expired";
  source: string;
  created_at: string;
  scratched_at: string | null;
}

export interface ActivityLog {
  id: string;
  team: string;
  operator_id: string | null;
  operator: string;
  action: string;
  summary: string;
  target: string | null;
  created_at: string;
}

export interface OperatorSession {
  id: string;
  operator_id: string;
  device: string | null;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
  last_seen_at: string;
  revoked_at: string | null;
}

export interface MemberDevice {
  id: string;
  member_id: string;
  username?: string;
  ip: string | null;
  fingerprint: string | null;
  last_seen_at: string;
}
