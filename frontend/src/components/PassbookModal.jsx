import { useEffect, useState } from "react";
import { X, Download, Loader2, BookOpen, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { api } from "../api/client";

function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

export default function PassbookModal({ account, onClose, notify, dark }) {
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState([]);
  const [balance, setBalance] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadLedger() {
      setLoading(true);
      try {
        const res = await api.accounts.getLedger(account._id);
        if (active) {
          setEntries(res.entries || []);
          setBalance(res.balance ?? 0);
        }
      } catch (err) {
        notify("error", err.message || "Failed to load passbook");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadLedger();
    return () => {
      active = false;
    };
  }, [account._id, notify]);

  function handleDownloadCsv() {
    const headers = [
      "Date",
      "Entry ID",
      "Type",
      "Amount (INR)",
      "Running Balance (INR)",
      "Transaction ID",
      "Transaction Status",
    ];
    const rows = entries.map((e) => [
      e.createdAt ? new Date(e.createdAt).toISOString() : "",
      e._id,
      e.type,
      e.amount,
      e.runningBalance,
      e.transactionId || "",
      e.transactionStatus || "",
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `passbook-${account.accountNumber || account._id.slice(-8)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className={`w-full max-w-3xl max-h-[85vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden ${
          dark
            ? "bg-slate-900 border-slate-800 text-slate-100"
            : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div
          className={`px-6 py-4 border-b flex items-center justify-between gap-4 ${
            dark ? "border-slate-800" : "border-slate-200"
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/15 text-emerald-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">
                Account Passbook — {account.accountNumber || `••${account._id.slice(-6)}`}
              </h3>
              <p className={`text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>
                Current Ledger Balance: <strong className="text-emerald-600">{formatINR(balance)}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={loading || entries.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-xl border transition cursor-pointer ${
                dark
                  ? "border-slate-700 hover:bg-slate-800 text-slate-300"
                  : "border-slate-200 hover:bg-slate-100 text-slate-600"
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              Loading immutable ledger entries...
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No ledger entries yet for this account.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr
                    className={`border-b text-[11px] uppercase tracking-wider ${
                      dark
                        ? "border-slate-800 text-slate-400"
                        : "border-slate-200 text-slate-500"
                    }`}
                  >
                    <th className="py-2.5 pr-4 font-semibold">Entry</th>
                    <th className="py-2.5 pr-4 font-semibold">Amount</th>
                    <th className="py-2.5 pr-4 font-semibold">Running Balance</th>
                    <th className="py-2.5 pr-4 font-semibold">Tx Ref</th>
                    <th className="py-2.5 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y text-sm ${
                    dark ? "divide-slate-800" : "divide-slate-100"
                  }`}
                >
                  {entries.map((entry) => {
                    const isCredit = entry.type === "CREDIT";
                    return (
                      <tr key={entry._id}>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              isCredit ? "text-emerald-600" : "text-rose-600"
                            }`}
                          >
                            {isCredit ? (
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            )}
                            {entry.type}
                          </span>
                        </td>
                        <td
                          className={`py-3 pr-4 font-semibold ${
                            isCredit ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {isCredit ? "+" : "-"}
                          {formatINR(entry.amount)}
                        </td>
                        <td className="py-3 pr-4 font-semibold">
                          {formatINR(entry.runningBalance)}
                        </td>
                        <td
                          className={`py-3 pr-4 font-mono text-xs ${
                            dark ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          ••{String(entry.transactionId || "").slice(-8)}
                        </td>
                        <td
                          className={`py-3 text-xs whitespace-nowrap ${
                            dark ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          {entry.createdAt
                            ? new Date(entry.createdAt).toLocaleString("en-IN")
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
