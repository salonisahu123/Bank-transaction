import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Landmark,
  LogOut,
  Plus,
  RefreshCw,
  Send,
  Copy,
  Check,
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRightLeft,
  ShieldAlert,
  Loader2,
  KeyRound,
  BookOpen,
  Snowflake,
  Ban,
  RotateCcw,
  Search,
  Settings,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Lock,
} from "lucide-react";
import { api } from "../api/client";
import PassbookModal from "./PassbookModal";
import SettingsModal from "./SettingsModal";
import AnalyticsSection from "./AnalyticsSection";

function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function generateIdempotencyKey() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const STATUS_BADGE_LIGHT = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  FROZEN: "bg-amber-50 text-amber-700 border-amber-200",
  CLOSED: "bg-rose-50 text-rose-700 border-rose-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
  REVERSED: "bg-slate-100 text-slate-700 border-slate-300",
};

const STATUS_BADGE_DARK = {
  ACTIVE: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  FROZEN: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  CLOSED: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  COMPLETED: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  PENDING: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  FAILED: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  REVERSED: "bg-slate-700/40 text-slate-300 border-slate-600",
};

export default function Dashboard({ user, onUserUpdate, onLogout, notify }) {
  const [dark, setDark] = useState(() => localStorage.getItem("ledger_theme") === "dark");
  const [accounts, setAccounts] = useState([]);
  const [balances, setBalances] = useState({});
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({ totalSent: 0, totalReceived: 0, monthly: [] });
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 8, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");
  const [statusBusyId, setStatusBusyId] = useState("");
  const [reversingId, setReversingId] = useState("");

  // Filters
  const [txFilter, setTxFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);

  // Modals
  const [passbookAccount, setPassbookAccount] = useState(null);
  const [showSettings, setShowSettings] = useState(false);

  // Transfer form state
  const [transferTab, setTransferTab] = useState("standard");
  const [fromAccount, setFromAccount] = useState("");
  const [toAccount, setToAccount] = useState("");
  const [amount, setAmount] = useState("");
  const [pin, setPin] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(generateIdempotencyKey);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    localStorage.setItem("ledger_theme", dark ? "dark" : "light");
  }, [dark]);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [accountsRes, txRes] = await Promise.all([
        api.accounts.list(),
        api.transactions.list({
          type: txFilter === "ALL" ? "" : txFilter,
          search: searchQuery.trim(),
          fromDate,
          toDate,
          page,
          limit: 8,
        }),
      ]);

      const fetchedAccounts = accountsRes.accounts || [];
      setAccounts(fetchedAccounts);
      setTransactions(txRes.transactions || []);
      if (txRes.pagination) setPagination(txRes.pagination);
      if (txRes.summary) setSummary(txRes.summary);

      if (fetchedAccounts.length > 0) {
        setFromAccount((prev) => {
          const exists = fetchedAccounts.some(
            (acc) => acc._id === prev && acc.status === "ACTIVE"
          );
          if (exists) return prev;
          const firstActive = fetchedAccounts.find((acc) => acc.status === "ACTIVE");
          return (firstActive || fetchedAccounts[0])._id;
        });

        const balanceResults = await Promise.allSettled(
          fetchedAccounts.map((acc) => api.accounts.getBalance(acc._id))
        );
        const nextBalances = {};
        balanceResults.forEach((result, idx) => {
          const id = fetchedAccounts[idx]._id;
          nextBalances[id] = result.status === "fulfilled" ? result.value.balance : 0;
        });
        setBalances(nextBalances);
      } else {
        setBalances({});
        setFromAccount("");
      }
    } catch (err) {
      notify("error", err.message || "Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  }, [notify, txFilter, searchQuery, fromDate, toDate, page]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const userAccountIds = useMemo(
    () => new Set(accounts.map((acc) => acc._id)),
    [accounts]
  );

  const totalBalance = useMemo(
    () =>
      accounts.reduce((sum, acc) => sum + (Number(balances[acc._id]) || 0), 0),
    [accounts, balances]
  );

  const activeAccounts = useMemo(
    () => accounts.filter((acc) => acc.status === "ACTIVE"),
    [accounts]
  );

  async function handleCreateAccount() {
    setCreatingAccount(true);
    try {
      await api.accounts.create();
      notify("success", "New bank account created successfully");
      await loadDashboardData();
    } catch (err) {
      notify("error", err.message || "Could not create account");
    } finally {
      setCreatingAccount(false);
    }
  }

  async function handleToggleAccountStatus(account, nextStatus) {
    if (
      nextStatus === "CLOSED" &&
      !window.confirm("Close this account permanently? Balance must be ₹0.00.")
    ) {
      return;
    }

    setStatusBusyId(account._id);
    try {
      await api.accounts.updateStatus(account._id, nextStatus);
      notify("success", `Account marked as ${nextStatus}`);
      await loadDashboardData();
    } catch (err) {
      notify("error", err.message || "Could not update account status");
    } finally {
      setStatusBusyId("");
    }
  }

  async function handleReverseTransaction(txId) {
    if (!window.confirm("Refund and reverse this completed transaction?")) {
      return;
    }

    setReversingId(txId);
    try {
      await api.transactions.reverse(txId);
      notify("success", "Transaction reversed and funds refunded");
      await loadDashboardData();
    } catch (err) {
      notify("error", err.message || "Could not reverse transaction");
    } finally {
      setReversingId("");
    }
  }

  async function handleCopy(value, key) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1500);
    } catch {
      notify("error", "Clipboard permission blocked");
    }
  }

  async function handleTransferSubmit(e) {
    e.preventDefault();
    const numericAmount = Number(amount);

    if (!toAccount.trim()) {
      notify("error", "Destination email, account number, or ID is required");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      notify("error", "Enter a valid positive amount");
      return;
    }
    if (!idempotencyKey.trim()) {
      notify("error", "Idempotency key is required");
      return;
    }
    if (transferTab === "standard" && user.hasTransactionPin && !/^\d{4}$/.test(pin)) {
      notify("error", "Enter your 4-digit Transaction PIN");
      return;
    }

    setSending(true);
    try {
      if (transferTab === "system") {
        await api.transactions.createInitialFunds({
          toAccount: toAccount.trim(),
          amount: numericAmount,
          idempotencyKey: idempotencyKey.trim(),
        });
        notify("success", `Initial funds of ${formatINR(numericAmount)} credited`);
      } else {
        if (!fromAccount) {
          notify("error", "Select a source account first");
          setSending(false);
          return;
        }
        await api.transactions.create({
          fromAccount,
          toAccount: toAccount.trim(),
          amount: numericAmount,
          idempotencyKey: idempotencyKey.trim(),
          ...(user.hasTransactionPin ? { pin } : {}),
        });
        notify("success", `Transferred ${formatINR(numericAmount)} successfully`);
      }

      setAmount("");
      setToAccount("");
      setPin("");
      setIdempotencyKey(generateIdempotencyKey());
      setPage(1);
      await loadDashboardData();
    } catch (err) {
      notify("error", err.message || "Transaction failed");
    } finally {
      setSending(false);
    }
  }

  const badgeStyles = dark ? STATUS_BADGE_DARK : STATUS_BADGE_LIGHT;
  const cardBg = dark
    ? "bg-slate-900/75 border-slate-800 text-slate-100"
    : "bg-white border-slate-200 text-slate-900 shadow-xs";
  const inputBg = dark
    ? "bg-slate-950 border-slate-700 text-slate-100 placeholder-slate-500"
    : "bg-white border-slate-300 text-slate-900 placeholder-slate-400";

  return (
    <div
      className={`min-h-screen transition-colors ${
        dark ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"
      }`}
    >
      {/* Top Navbar */}
      <header
        className={`sticky top-0 z-20 backdrop-blur-md border-b ${
          dark
            ? "bg-slate-950/90 border-slate-800"
            : "bg-white/90 border-slate-200"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-xs">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold tracking-tight">LedgerBank</span>
              <span
                className={`hidden sm:inline-block ml-2 text-xs ${
                  dark ? "text-slate-400" : "text-slate-500"
                }`}
              >
                ACID Ledger Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div
              className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border ${
                dark
                  ? "bg-slate-900 border-slate-800"
                  : "bg-slate-100 border-slate-200"
              }`}
            >
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold">{user.name}</span>
              {user.systemUser && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 border border-purple-200">
                  SYSTEM
                </span>
              )}
              {user.hasTransactionPin && (
                <span title="4-digit MPIN enabled" className="text-emerald-600">
                  <Lock className="w-3 h-3" />
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className={`p-2 rounded-xl border transition cursor-pointer ${
                dark
                  ? "bg-slate-900 hover:bg-slate-800 border-slate-800 text-amber-300"
                  : "bg-white hover:bg-slate-100 border-slate-200 text-slate-600"
              }`}
              title={dark ? "Switch to White Theme" : "Switch to Dark Theme"}
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className={`p-2 rounded-xl border transition cursor-pointer ${
                dark
                  ? "bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300"
                  : "bg-white hover:bg-slate-100 border-slate-200 text-slate-600"
              }`}
              title="Profile, Password & MPIN Settings"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={loadDashboardData}
              disabled={loading}
              className={`p-2 rounded-xl border transition cursor-pointer ${
                dark
                  ? "bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300"
                  : "bg-white hover:bg-slate-100 border-slate-200 text-slate-600"
              }`}
              title="Refresh balances and transactions"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={onLogout}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                dark
                  ? "bg-slate-900 hover:bg-rose-500/15 border-slate-800 text-slate-300 hover:text-rose-300"
                  : "bg-white hover:bg-rose-50 border-slate-200 hover:border-rose-200 text-slate-700 hover:text-rose-700"
              }`}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Summary Metrics */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            className={`p-5 rounded-2xl border ${
              dark
                ? "bg-gradient-to-br from-emerald-950/60 via-slate-900 to-slate-900 border-emerald-500/20"
                : "bg-gradient-to-br from-emerald-50 via-white to-white border-emerald-200 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-600">
              <span>Total Balance</span>
              <Wallet className="w-4 h-4" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">
              {formatINR(totalBalance)}
            </p>
            <p className={`mt-1 text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>
              Aggregated from immutable ledger entries
            </p>
          </div>

          <div className={`p-5 rounded-2xl border ${cardBg}`}>
            <div
              className={`flex items-center justify-between text-xs font-semibold ${
                dark ? "text-slate-400" : "text-slate-500"
              }`}
            >
              <span>Accounts</span>
              <Landmark className="w-4 h-4 opacity-70" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold">{accounts.length}</p>
            <p className={`mt-1 text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>
              {activeAccounts.length} active account{activeAccounts.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className={`p-5 rounded-2xl border ${cardBg}`}>
            <div
              className={`flex items-center justify-between text-xs font-semibold ${
                dark ? "text-slate-400" : "text-slate-500"
              }`}
            >
              <span>Matching Transfers</span>
              <ArrowRightLeft className="w-4 h-4 opacity-70" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold">{pagination.total}</p>
            <p className={`mt-1 text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>
              Page {pagination.page} of {pagination.totalPages}
            </p>
          </div>
        </section>

        {/* Accounts + Transfer Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Accounts Column */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">Your Accounts</h2>
                <p className={`text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>
                  Manage account status, open passbook, or copy Account # for transfers
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreateAccount}
                disabled={creatingAccount}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-xs shadow-xs transition cursor-pointer"
              >
                {creatingAccount ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                New Account
              </button>
            </div>

            {loading && accounts.length === 0 ? (
              <div
                className={`p-8 rounded-2xl border flex items-center justify-center text-sm gap-2 ${cardBg}`}
              >
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                Loading accounts...
              </div>
            ) : accounts.length === 0 ? (
              <div
                className={`p-8 rounded-2xl border border-dashed text-center ${
                  dark ? "border-slate-700 bg-slate-900/40" : "border-slate-300 bg-white"
                }`}
              >
                <Landmark className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold">No bank accounts yet</p>
                <p className={`text-xs mt-1 mb-4 ${dark ? "text-slate-400" : "text-slate-500"}`}>
                  Create your first INR ledger account to start transacting.
                </p>
                <button
                  type="button"
                  onClick={handleCreateAccount}
                  disabled={creatingAccount}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create First Account
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {accounts.map((account) => {
                  const isBusy = statusBusyId === account._id;
                  const accBalance = balances[account._id] ?? 0;
                  return (
                    <div
                      key={account._id}
                      className={`p-5 rounded-2xl border transition flex flex-col justify-between gap-4 ${cardBg}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                                badgeStyles[account.status] || badgeStyles.ACTIVE
                              }`}
                            >
                              {account.status}
                            </span>
                            {account.accountNumber && (
                              <span
                                className={`text-[11px] font-mono font-semibold ${
                                  dark ? "text-slate-300" : "text-slate-700"
                                }`}
                              >
                                {account.accountNumber}
                              </span>
                            )}
                          </div>
                          <p className="mt-3 text-2xl font-bold">{formatINR(accBalance)}</p>
                        </div>
                        <span
                          className={`text-xs font-semibold px-2 py-1 rounded-lg border ${
                            dark
                              ? "bg-slate-950 border-slate-800 text-slate-300"
                              : "bg-slate-100 border-slate-200 text-slate-700"
                          }`}
                        >
                          {account.currency || "INR"}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        <div
                          className={`pt-3 border-t flex items-center justify-between gap-2 ${
                            dark ? "border-slate-800" : "border-slate-100"
                          }`}
                        >
                          <code
                            className={`text-[11px] truncate ${
                              dark ? "text-slate-400" : "text-slate-500"
                            }`}
                          >
                            {account._id}
                          </code>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                account.accountNumber || account._id,
                                `acc-${account._id}`
                              )
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium shrink-0 transition cursor-pointer ${
                              dark
                                ? "bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300"
                                : "bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700"
                            }`}
                          >
                            {copiedKey === `acc-${account._id}` ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                Copy {account.accountNumber ? "#" : "ID"}
                              </>
                            )}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPassbookAccount(account)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                              dark
                                ? "bg-slate-950 hover:bg-slate-800 border-slate-700 text-emerald-300"
                                : "bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700"
                            }`}
                          >
                            <BookOpen className="w-3 h-3" />
                            Passbook
                          </button>

                          {account.status !== "CLOSED" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleToggleAccountStatus(
                                  account,
                                  account.status === "ACTIVE" ? "FROZEN" : "ACTIVE"
                                )
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                                dark
                                  ? "bg-slate-950 hover:bg-slate-800 border-slate-700 text-amber-300"
                                  : "bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-700"
                              }`}
                            >
                              <Snowflake className="w-3 h-3" />
                              {account.status === "ACTIVE" ? "Freeze" : "Unfreeze"}
                            </button>
                          )}

                          {account.status !== "CLOSED" && accBalance === 0 && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleAccountStatus(account, "CLOSED")}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                                dark
                                  ? "bg-slate-950 hover:bg-slate-800 border-slate-700 text-rose-300"
                                  : "bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700"
                              }`}
                            >
                              <Ban className="w-3 h-3" />
                              Close
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Transfer Column */}
          <div className="lg:col-span-5">
            <div className={`p-6 rounded-2xl border ${cardBg}`}>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold">Transfer Funds</h2>
                  <p className={`text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>
                    Send by Email, Account # (LB...), or MongoDB ID
                  </p>
                </div>
                <Send className="w-5 h-5 text-emerald-600" />
              </div>

              {user.systemUser && (
                <div
                  className={`flex p-1 rounded-xl border mb-4 ${
                    dark
                      ? "bg-slate-950 border-slate-800"
                      : "bg-slate-100 border-slate-200"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setTransferTab("standard")}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                      transferTab === "standard"
                        ? dark
                          ? "bg-slate-800 text-white"
                          : "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    User Transfer
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransferTab("system")}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                      transferTab === "system"
                        ? "bg-purple-600 text-white shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    System Initial Funds
                  </button>
                </div>
              )}

              <form onSubmit={handleTransferSubmit} className="space-y-4">
                {transferTab === "standard" ? (
                  <div>
                    <label className="block text-xs font-semibold mb-1.5 opacity-80">
                      From Account
                    </label>
                    <select
                      value={fromAccount}
                      onChange={(e) => setFromAccount(e.target.value)}
                      disabled={activeAccounts.length === 0}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-emerald-600 ${inputBg}`}
                    >
                      {activeAccounts.length === 0 ? (
                        <option value="">No active accounts available</option>
                      ) : (
                        activeAccounts.map((acc) => (
                          <option key={acc._id} value={acc._id}>
                            {acc.accountNumber || `••${acc._id.slice(-6)}`} (
                            {formatINR(balances[acc._id] ?? 0)})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 flex items-start gap-2.5 text-xs text-purple-900">
                    <ShieldAlert className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>
                      System Initial Funds mints balance from your system account into any
                      active destination account.
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold mb-1.5 opacity-80">
                    Recipient (Email, Account # or ID)
                  </label>
                  <input
                    type="text"
                    value={toAccount}
                    onChange={(e) => setToAccount(e.target.value)}
                    placeholder="rahul@gmail.com or LB12345678"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-emerald-600 ${inputBg}`}
                  />
                  {accounts.length > 1 && transferTab === "standard" && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {accounts
                        .filter((acc) => acc._id !== fromAccount && acc.status === "ACTIVE")
                        .map((acc) => (
                          <button
                            key={acc._id}
                            type="button"
                            onClick={() => setToAccount(acc.accountNumber || acc._id)}
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md border transition cursor-pointer ${
                              dark
                                ? "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200"
                                : "bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700"
                            }`}
                          >
                            My {acc.accountNumber || `••${acc._id.slice(-4)}`}
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className={transferTab === "standard" && user.hasTransactionPin ? "" : "sm:col-span-2"}>
                    <label className="block text-xs font-semibold mb-1.5 opacity-80">
                      Amount (INR)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="500"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-emerald-600 ${inputBg}`}
                    />
                  </div>

                  {transferTab === "standard" && user.hasTransactionPin && (
                    <div>
                      <label className="block text-xs font-semibold mb-1.5 opacity-80">
                        4-Digit MPIN
                      </label>
                      <input
                        type="password"
                        maxLength={4}
                        inputMode="numeric"
                        value={pin}
                        onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                        placeholder="••••"
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-emerald-600 ${inputBg}`}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="inline-flex items-center gap-1 text-xs font-semibold opacity-80">
                      <KeyRound className="w-3 h-3 opacity-60" />
                      Idempotency Key
                    </label>
                    <button
                      type="button"
                      onClick={() => setIdempotencyKey(generateIdempotencyKey())}
                      className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                    >
                      Regenerate
                    </button>
                  </div>
                  <input
                    type="text"
                    value={idempotencyKey}
                    onChange={(e) => setIdempotencyKey(e.target.value)}
                    className={`w-full px-3.5 py-2 rounded-xl border text-xs font-mono focus:outline-none focus:border-emerald-600 ${inputBg}`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={sending || (transferTab === "standard" && activeAccounts.length === 0)}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  {sending ? "Processing..." : "Execute Transfer"}
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* Cashflow Analytics */}
        <AnalyticsSection summary={summary} dark={dark} />

        {/* Transaction History */}
        <section className={`p-6 rounded-2xl border ${cardBg}`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-lg font-bold">Transaction History</h2>
              <p className={`text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>
                Search, filter by date, or issue refunds on completed transfers
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search acc # / amount..."
                  className={`pl-8 pr-3 py-1.5 rounded-xl border text-xs w-44 focus:outline-none focus:border-emerald-600 ${inputBg}`}
                />
              </div>

              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-xs focus:outline-none focus:border-emerald-600 ${inputBg}`}
                title="From date"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-xs focus:outline-none focus:border-emerald-600 ${inputBg}`}
                title="To date"
              />

              <div
                className={`inline-flex p-1 rounded-xl border ${
                  dark
                    ? "bg-slate-950 border-slate-800"
                    : "bg-slate-100 border-slate-200"
                }`}
              >
                {["ALL", "SENT", "RECEIVED"].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setTxFilter(tab);
                      setPage(1);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      txFilter === tab
                        ? dark
                          ? "bg-slate-800 text-white"
                          : "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    {tab === "ALL" ? "All" : tab === "SENT" ? "Sent" : "Received"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {transactions.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No transactions found for the selected filters.
            </div>
          ) : (
            <>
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
                      <th className="py-3 pr-4 font-semibold">Type</th>
                      <th className="py-3 pr-4 font-semibold">From</th>
                      <th className="py-3 pr-4 font-semibold">To</th>
                      <th className="py-3 pr-4 font-semibold">Amount</th>
                      <th className="py-3 pr-4 font-semibold">Status</th>
                      <th className="py-3 pr-4 font-semibold">Date</th>
                      <th className="py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody
                    className={`divide-y text-sm ${
                      dark ? "divide-slate-800" : "divide-slate-100"
                    }`}
                  >
                    {transactions.map((tx) => {
                      const isOutgoing = userAccountIds.has(tx.fromAccount);
                      const isIncoming = userAccountIds.has(tx.toAccount);
                      const isSelf = isOutgoing && isIncoming;
                      const canReverse =
                        tx.status === "COMPLETED" &&
                        !String(tx.idempotencyKey || "").startsWith("reverse-") &&
                        (isIncoming || user.systemUser);

                      return (
                        <tr
                          key={tx._id}
                          className={dark ? "hover:bg-slate-800/30" : "hover:bg-slate-50"}
                        >
                          <td className="py-3.5 pr-4">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                              {isSelf ? (
                                <>
                                  <ArrowRightLeft className="w-3.5 h-3.5 text-sky-600" />
                                  <span className="text-sky-600">Self</span>
                                </>
                              ) : isOutgoing ? (
                                <>
                                  <ArrowUpRight className="w-3.5 h-3.5 text-rose-600" />
                                  <span className="text-rose-600">Sent</span>
                                </>
                              ) : (
                                <>
                                  <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                                  <span className="text-emerald-600">Received</span>
                                </>
                              )}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4 font-mono text-xs opacity-80">
                            {tx.fromAccountNumber || `••${String(tx.fromAccount).slice(-8)}`}
                          </td>
                          <td className="py-3.5 pr-4 font-mono text-xs opacity-80">
                            {tx.toAccountNumber || `••${String(tx.toAccount).slice(-8)}`}
                          </td>
                          <td
                            className={`py-3.5 pr-4 font-semibold ${
                              isSelf
                                ? "text-sky-600"
                                : isOutgoing
                                ? "text-rose-600"
                                : "text-emerald-600"
                            }`}
                          >
                            {isSelf ? "" : isOutgoing ? "-" : "+"}
                            {formatINR(tx.amount)}
                          </td>
                          <td className="py-3.5 pr-4">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                                badgeStyles[tx.status] || badgeStyles.PENDING
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4 text-xs opacity-70 whitespace-nowrap">
                            {tx.createdAt
                              ? new Date(tx.createdAt).toLocaleString("en-IN")
                              : "—"}
                          </td>
                          <td className="py-3.5 text-right">
                            {canReverse ? (
                              <button
                                type="button"
                                disabled={reversingId === tx._id}
                                onClick={() => handleReverseTransaction(tx._id)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                                  dark
                                    ? "bg-slate-950 hover:bg-slate-800 border-slate-700 text-amber-300"
                                    : "bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-700"
                                }`}
                              >
                                {reversingId === tx._id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <RotateCcw className="w-3 h-3" />
                                )}
                                Refund
                              </button>
                            ) : (
                              <span className="text-xs opacity-40">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="mt-4 pt-4 border-t border-slate-200/40 flex items-center justify-between text-xs">
                  <span className="opacity-70">
                    Showing page {pagination.page} of {pagination.totalPages} ({pagination.total}{" "}
                    total)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border font-semibold disabled:opacity-40 cursor-pointer ${
                        dark
                          ? "border-slate-700 hover:bg-slate-800"
                          : "border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={page >= pagination.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border font-semibold disabled:opacity-40 cursor-pointer ${
                        dark
                          ? "border-slate-700 hover:bg-slate-800"
                          : "border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {passbookAccount && (
        <PassbookModal
          account={passbookAccount}
          onClose={() => setPassbookAccount(null)}
          notify={notify}
          dark={dark}
        />
      )}

      {showSettings && (
        <SettingsModal
          user={user}
          onUserUpdate={onUserUpdate}
          onClose={() => setShowSettings(false)}
          notify={notify}
          dark={dark}
        />
      )}
    </div>
  );
}
