import { BarChart3, ArrowDownLeft, ArrowUpRight } from "lucide-react";

function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export default function AnalyticsSection({ summary, dark }) {
  const totalIn = summary?.totalReceived || 0;
  const totalOut = summary?.totalSent || 0;
  const monthly = summary?.monthly || [];

  const maxVal = Math.max(
    1,
    ...monthly.map((m) => Math.max(m.received || 0, m.sent || 0))
  );

  return (
    <section
      className={`p-6 rounded-2xl border shadow-xs ${
        dark
          ? "bg-slate-900/70 border-slate-800 text-slate-100"
          : "bg-white border-slate-200 text-slate-900"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-600/15 text-emerald-600 flex items-center justify-center">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold">Cashflow Analytics</h2>
            <p className={`text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>
              Money In vs Money Out across completed transfers
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-emerald-600">
            <ArrowDownLeft className="w-4 h-4" />
            Money In: {formatINR(totalIn)}
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-600">
            <ArrowUpRight className="w-4 h-4" />
            Money Out: {formatINR(totalOut)}
          </span>
        </div>
      </div>

      {monthly.length === 0 ? (
        <div
          className={`py-8 text-center text-xs rounded-xl border border-dashed ${
            dark
              ? "border-slate-800 text-slate-400"
              : "border-slate-200 text-slate-500"
          }`}
        >
          Complete user-to-user transfers to visualize monthly inflow &amp; outflow.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 items-end pt-2">
          {monthly.map((item) => {
            const inHeight = Math.max(8, Math.round(((item.received || 0) / maxVal) * 110));
            const outHeight = Math.max(8, Math.round(((item.sent || 0) / maxVal) * 110));
            return (
              <div
                key={item.key}
                className={`p-3 rounded-xl border flex flex-col items-center gap-2 ${
                  dark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200/80"
                }`}
              >
                <div className="h-28 flex items-end gap-2">
                  <div className="flex flex-col items-center gap-1">
                    <div
                      title={`Received: ${formatINR(item.received)}`}
                      style={{ height: `${inHeight}px` }}
                      className="w-5 rounded-t-md bg-emerald-500 transition-all"
                    />
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <div
                      title={`Sent: ${formatINR(item.sent)}`}
                      style={{ height: `${outHeight}px` }}
                      className="w-5 rounded-t-md bg-rose-500 transition-all"
                    />
                  </div>
                </div>
                <span className="text-[11px] font-semibold">{item.label}</span>
                <span className={`text-[10px] ${dark ? "text-slate-400" : "text-slate-500"}`}>
                  +{formatINR(item.received)} / -{formatINR(item.sent)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
