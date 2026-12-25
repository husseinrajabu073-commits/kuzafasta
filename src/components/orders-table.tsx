import { ExternalLink } from "lucide-react";
import { Bi } from "@/components/bi";
import { StatusBadge } from "@/components/status-badge";
import { PlatformIcon } from "@/components/platform-icon";
import { formatDate, formatNumber, formatTZS } from "@/lib/format";
import type { Order } from "@/lib/types";

export function OrdersTable({
  orders,
  showUser,
  emptyMessage,
  actions,
}: {
  orders: (Order & {
    profiles?: { email: string | null; full_name?: string | null; phone?: string | null } | null;
  })[];
  showUser?: boolean;
  emptyMessage?: string;
  actions?: (order: Order) => React.ReactNode;
}) {
  if (orders.length === 0) {
    return (
      <div className="card py-12 text-center text-sm text-slate-500">
        {emptyMessage ?? <Bi sw="Hakuna oda bado." en="No orders yet." />}
      </div>
    );
  }

  return (
    <div className="card overflow-hidden !p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-3">ID</th>
              {showUser && <th className="px-4 py-3"><Bi sw="Mtumiaji" en="User" /></th>}
              <th className="px-4 py-3"><Bi sw="Huduma" en="Service" /></th>
              <th className="px-4 py-3"><Bi sw="Link" en="Link" /></th>
              <th className="px-4 py-3"><Bi sw="Idadi" en="Quantity" /></th>
              <th className="px-4 py-3"><Bi sw="Gharama" en="Cost" /></th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"><Bi sw="Tarehe" en="Date" /></th>
              {actions && <th className="px-4 py-3"><Bi sw="Hatua" en="Actions" /></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70">
            {orders.map((o) => (
              <tr key={o.id} className="align-middle hover:bg-white/40">
                <td className="px-4 py-3 font-mono text-xs text-slate-500">#{o.id}</td>
                {showUser && (
                  <td className="px-4 py-3 text-xs text-slate-700">
                    <div className="font-semibold text-slate-900">
                      {o.profiles?.full_name || o.profiles?.email || "-"}
                    </div>
                    {(o.profiles?.phone || o.profiles?.email) && (
                      <div className="text-[11px] text-slate-500">
                        {o.profiles?.phone || o.profiles?.email}
                      </div>
                    )}
                  </td>
                )}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <PlatformIcon platform={o.platform} className="h-7 w-7 rounded-lg" />
                    <span className="font-semibold text-slate-900">{o.service_name}</span>
                  </div>
                </td>
                <td className="max-w-[180px] px-4 py-3">
                  <a href={o.link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 truncate text-xs font-medium text-emerald-700 hover:underline">
                    <span className="truncate">{o.link.replace(/^https?:\/\//, "")}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </td>
                <td className="px-4 py-3 text-slate-700">{formatNumber(o.quantity)}</td>
                <td className="px-4 py-3 font-semibold text-slate-950">{formatTZS(o.cost)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={o.status} />
                  {o.refunded && (
                    <div className="mt-1 text-[10px] font-medium text-emerald-700">
                      <Bi sw="Imerejeshwa" en="Refunded" />
                    </div>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{formatDate(o.created_at)}</td>
                {actions && <td className="px-4 py-3">{actions(o)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
