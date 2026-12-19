import {
  Landmark,
  ArrowRight,
  ShieldCheck,
  ArrowRightLeft,
  Lock,
  Database,
  KeyRound,
  MailCheck,
  CheckCircle2,
  Layers,
  Wallet,
} from "lucide-react";

const FEATURES = [
  {
    icon: ArrowRightLeft,
    title: "Atomic Double-Entry Transfers",
    description:
      "Every transfer writes paired DEBIT and CREDIT entries inside a MongoDB ACID transaction — either both succeed or both roll back.",
  },
  {
    icon: KeyRound,
    title: "Idempotency Protection",
    description:
      "Unique idempotency keys stop duplicate deductions if a user clicks twice or retries during a slow network request.",
  },
  {
    icon: Database,
    title: "Immutable Ledger Book",
    description:
      "Ledger records are append-only and protected by Mongoose hooks so historical financial entries can never be edited or deleted.",
  },
  {
    icon: Wallet,
    title: "Live Aggregated Balances",
    description:
      "Account balances are computed directly from verified CREDIT minus DEBIT ledger entries instead of mutable balance fields.",
  },
  {
    icon: Lock,
    title: "JWT + Blacklist Logout",
    description:
      "Authenticated routes verify signed JWT cookies/headers against a TTL-indexed token blacklist for instant session revocation.",
  },
  {
    icon: MailCheck,
    title: "Automated Email Alerts",
    description:
      "Supports Gmail OAuth2 notifications for new user registrations and completed or failed transaction updates.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Register & Open Accounts",
    description:
      "Create your secure user profile and spin up one or more ACTIVE INR ledger accounts in seconds.",
  },
  {
    step: "02",
    title: "Initialize or Receive Funds",
    description:
      "Receive transfers from another user or mint initial funds from an authorized System Treasury account.",
  },
  {
    step: "03",
    title: "Execute Idempotent Transfer",
    description:
      "Select your source account, paste a destination Account ID, attach an idempotency key, and transfer atomically.",
  },
  {
    step: "04",
    title: "Audit Live History",
    description:
      "Track Sent, Received, and Self transfers in real time with instant balance recalculation across accounts.",
  },
];

export default function LandingPage({ onGetStarted, onSignIn }) {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-sm shadow-emerald-600/20">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-slate-900 tracking-tight text-lg">
                LedgerBank
              </span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 transition">
              How It Works
            </a>
            <a href="#architecture" className="hover:text-slate-900 transition">
              Architecture
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm shadow-emerald-600/20 transition cursor-pointer"
            >
              Open Account
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-slate-50/70 via-white to-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              ACID-Compliant Double-Entry Core
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              Modern banking ledger built for{" "}
              <span className="text-emerald-600">zero-error</span> transfers.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              LedgerBank powers multi-account INR wallets, immutable double-entry
              bookkeeping, and idempotent money transfers backed by MongoDB
              transactions.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 transition cursor-pointer"
              >
                Get Started Free
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-semibold text-sm transition cursor-pointer"
              >
                Sign In to Dashboard
              </button>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                MongoDB ACID Sessions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Immutable Ledger Hooks
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Idempotent Retries
              </span>
            </div>
          </div>

          {/* Live Product Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl bg-white border border-slate-200 shadow-xl shadow-slate-200/60 p-6 sm:p-7 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Primary INR Account
                  </p>
                  <p className="text-3xl font-bold text-slate-900 mt-1">
                    ₹12,234.00
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ACTIVE • INR
                </span>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Double-Entry Transaction Flow
                </p>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 text-xs font-bold">
                      DR
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Sender Ledger Entry
                      </p>
                      <p className="text-xs text-slate-500 font-mono">
                        Account ••cfac
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-rose-600">-₹500.00</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 text-xs font-bold">
                      CR
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Receiver Ledger Entry
                      </p>
                      <p className="text-xs text-slate-500 font-mono">
                        Account ••ef63
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-emerald-600">
                    +₹500.00
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono">key: d5b34fda-5365-4536...</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  COMPLETED
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Bar */}
      <section className="border-b border-slate-200/70 bg-slate-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div>
            <p className="text-2xl font-bold text-slate-900">ACID</p>
            <p className="text-xs text-slate-500 mt-1">MongoDB Session Commits</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900">2x Entry</p>
            <p className="text-xs text-slate-500 mt-1">Paired DEBIT &amp; CREDIT</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900">0 Dupes</p>
            <p className="text-xs text-slate-500 mt-1">Unique Idempotency Keys</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900">3-Day TTL</p>
            <p className="text-xs text-slate-500 mt-1">Blacklisted Token Expiry</p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
            Core Capabilities
          </p>
          <h2 className="mt-2 text-3xl font-bold text-slate-900 tracking-tight">
            Built like a real banking backend
          </h2>
          <p className="mt-3 text-slate-600 text-sm sm:text-base">
            Every layer from authentication to ledger aggregation is engineered to
            protect consistency and prevent race conditions.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 hover:shadow-lg hover:shadow-slate-200/50 transition"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-y border-slate-200/70 bg-slate-50/70 py-16 sm:py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Transaction Lifecycle
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900 tracking-tight">
              From signup to verified settlement
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="p-6 rounded-2xl bg-white border border-slate-200"
              >
                <span className="inline-flex px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold font-mono">
                  STEP {item.step}
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture Highlight */}
      <section id="architecture" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="rounded-3xl bg-slate-900 text-white p-8 sm:p-12 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Layers className="w-4 h-4" />
              Ready to test live transfers?
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Start creating accounts and executing atomic transfers right now.
            </h2>
            <p className="text-slate-300 text-sm sm:text-base max-w-2xl">
              Open your dashboard to create INR accounts, inspect live ledger
              balances, and transfer funds between users in real time.
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition cursor-pointer"
            >
              Open Account
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm transition cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Landmark className="w-4 h-4 text-emerald-600" />
            <span className="font-semibold text-slate-700">LedgerBank</span>
            <span>— Double-Entry Transaction System</span>
          </div>
          <p>Powered by Express 5, MongoDB Transactions &amp; React</p>
        </div>
      </footer>
    </div>
  );
}
