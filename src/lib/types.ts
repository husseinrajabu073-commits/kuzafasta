export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  avatar_url?: string | null;
  role: "user" | "admin";
  balance: number;
  referral_code?: string | null;
  referred_by?: string | null;
  affiliate_balance?: number;
  created_at: string;
};

export type AffiliateCommission = {
  id: number;
  referrer_id: string;
  referred_user_id: string;
  order_id: number;
  order_cost: number;
  rate_pct: number;
  amount: number;
  created_at: string;
};

export type AffiliatePayout = {
  id: number;
  user_id: string;
  type: "transfer" | "withdraw";
  amount: number;
  phone: string | null;
  status: "pending" | "completed" | "rejected";
  note: string | null;
  created_at: string;
  updated_at: string;
};

export type Service = {
  id: number;
  platform: string;
  name: string;
  description: string | null;
  rate_per_1000: number;
  min_quantity: number;
  max_quantity: number;
  provider_service_id: string | null;
  is_active: boolean;
  created_at: string;
};

export type Order = {
  id: number;
  user_id: string;
  service_id: number | null;
  service_name: string;
  platform: string;
  link: string;
  quantity: number;
  cost: number;
  status: "pending" | "in_progress" | "completed" | "partial" | "cancelled";
  remains: number | null;
  provider_order_id: string | null;
  refunded: boolean;
  created_at: string;
};

export type Transaction = {
  id: number;
  user_id: string;
  type: "deposit" | "order" | "refund" | "adjustment";
  amount: number;
  method: string | null;
  reference: string | null;
  phone: string | null;
  status: "pending" | "completed" | "rejected";
  order_id: number | null;
  note: string | null;
  proof_url?: string | null;
  created_at: string;
};

export type SupportReport = {
  id: number;
  user_id: string;
  category: string;
  description: string;
  screenshots: string[];
  contact_phone: string | null;
  status: "pending" | "in_review" | "resolved" | "dismissed";
  admin_reply: string | null;
  created_at: string;
  updated_at: string;
};

export type AiKnowledge = {
  id: number;
  topic: string;
  keywords: string[];
  answer: string;
  image_url: string | null;
  transcript: string | null;
  hit_count: number;
  is_active: boolean;
  source: "admin" | "suggested";
  created_at: string;
  updated_at: string;
};

export type AiChatLog = {
  id: number;
  user_id: string | null;
  question: string;
  reply: string;
  engine: string;
  matched_kb_id: number | null;
  has_image: boolean;
  has_voice: boolean;
  needs_review: boolean;
  reviewed: boolean;
  created_at: string;
};

export type ChildPanel = {
  id: number;
  user_id: string;
  domain: string;
  currency: "TZS" | "USD" | "KES" | "UGX";
  admin_username: string;
  admin_password?: string;
  monthly_price: number;
  status: "pending" | "active" | "suspended" | "cancelled";
  admin_note: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ActionState = { ok?: boolean; error?: string; message?: string } | null;
