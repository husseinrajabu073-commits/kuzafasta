export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  avatar_url?: string | null;
  role: "user" | "admin";
  balance: number;
  created_at: string;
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

export type ActionState = { ok?: boolean; error?: string; message?: string } | null;
