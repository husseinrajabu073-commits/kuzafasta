import type { NextRequest } from "next/server";
import { handleGatewayStatusCheck } from "@/lib/gateway-status";
import { getPresssoPaymentStatus, isPresssoConfigured } from "@/lib/pressopay";

export async function GET(request: NextRequest) {
  return handleGatewayStatusCheck(request, {
    method: "pressopay",
    label: "Njia hii ya malipo",
    isConfigured: isPresssoConfigured,
    fetchRemoteStatus: async (ref) => (await getPresssoPaymentStatus(ref)).status,
  });
}
