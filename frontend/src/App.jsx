import { useCallback, useEffect, useState } from "react";
import { Loader2, CheckCircle2, AlertCircle, X } from "lucide-react";
import { api, getStoredToken, setStoredToken } from "./api/client";
import LandingPage from "./components/LandingPage";
import AuthScreen from "./components/AuthScreen";
import Dashboard from "./components/Dashboard";

export default function App() {
  const [user, setUser] = useState(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [authView, setAuthView] = useState(null); // null -> landing page, "login" | "register" -> AuthScreen
  const [toast, setToast] = useState(null);

  const notify = useCallback((type, message) => {
    setToast({ type, message, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!getStoredToken()) {
        if (active) setBootstrapping(false);
        return;
      }

      try {
        const res = await api.auth.me();
        if (active) setUser(res.user);
      } catch {
        setStoredToken(null);
        if (active) setUser(null);
      } finally {
        if (active) setBootstrapping(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  async function handleAuthenticate(mode, payload) {
    const res =
      mode === "register"
        ? await api.auth.register(payload)
        : await api.auth.login({ email: payload.email, password: payload.password });

    if (res.token) {
      setStoredToken(res.token);
    }

    try {
      const me = await api.auth.me();
      setUser(me.user);
    } catch {
      setUser(res.user);
    }

    setAuthView(null);
    notify(
      "success",
      mode === "register" ? "Account registered! Welcome to LedgerBank." : "Signed in successfully."
    );
  }

  async function handleLogout() {
    try {
      await api.auth.logout();
    } catch {
      // Clear local session even if token already expired
    }
    setStoredToken(null);
    setUser(null);
    setAuthView(null);
    notify("success", "Signed out successfully.");
  }

  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-white text-slate-600 flex items-center justify-center gap-2.5 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        Loading LedgerBank...
      </div>
    );
  }

  return (
    <>
      {user ? (
        <Dashboard
          user={user}
          onUserUpdate={setUser}
          onLogout={handleLogout}
          notify={notify}
        />
      ) : authView ? (
        <AuthScreen
          initialMode={authView}
          onBack={() => setAuthView(null)}
          onAuthenticate={handleAuthenticate}
        />
      ) : (
        <LandingPage
          onGetStarted={() => setAuthView("register")}
          onSignIn={() => setAuthView("login")}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full px-4">
          <div
            className={`flex items-start gap-2.5 p-3.5 rounded-2xl border shadow-lg backdrop-blur-md text-sm ${
              toast.type === "error"
                ? "bg-rose-50 border-rose-200 text-rose-900"
                : "bg-emerald-50 border-emerald-200 text-emerald-900"
            }`}
          >
            {toast.type === "error" ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <span className="flex-1 text-xs sm:text-sm font-medium">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
