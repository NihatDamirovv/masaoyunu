import type { CampaignData } from "./campaigns";
export type TestAward = {
  id: string;
  code: string;
  game_id?: string;
  rule_kind?: string;
  gift_name: string;
  description: string;
  target: number;
  issued_at: string;
  expires_at: string;
  redeemed_at: string | null;
  is_test: true;
};
export type RewardSession = {
  id: string;
  board: number[];
  score: number;
  version: number;
  state: "playing" | "finished" | "abandoned";
  reward_status: "pending" | "issued" | "limit" | "campaign_changed" | "closed";
  snapshot: CampaignData;
  expires_at: string;
  award: TestAward | null;
};
export type RewardOverview = {
  offer: CampaignData | null;
  session: RewardSession | null;
  awards: TestAward[];
  is_test: true;
};
export function browserRequestId() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
