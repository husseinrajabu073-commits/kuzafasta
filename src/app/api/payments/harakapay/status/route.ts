import type { NextRequest } from "next/server";
import { handleGatewayStatusCheck } from "@/lib/gateway-status";
import {
  getHarakaPaymentStatus,
  isHarakaConfigured,
  normalizeHarakaStatus,
} from "@/lib/harakapay";

export async function GET(request: NextRequest) {
  return handleGatewayStatusCheck(request, {
    method: "harakapay",
    label: "Njia hii ya malipo",
    isConfigured: isHarakaConfigured,
    fetchRemoteStatus: async (ref) =>
      normalizeHarakaStatus((await getHarakaPaymentStatus(ref)).payment?.status),
  });
}
