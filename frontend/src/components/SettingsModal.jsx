import { useState } from "react";
import { X, User, Lock, KeyRound, Loader2 } from "lucide-react";
import { api } from "../api/client";

export default function SettingsModal({ user, onUserUpdate, onClose, notify, dark }) {
  const [tab, setTab] = useState("profile");
  const [saving, setSaving] = useState(false);

  // Profile
  const [name, setName] = useState(user.name || "");

  // Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Transaction PIN
  const [currentPin, setCurrentPin] = useState("");
  const [pin, setPin] = useState("");

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!name.trim()) {
      notify("error", "Name cannot be empty");
      return;
    }
    setSaving(true);
    try {
      const res = await api.auth.updateProfile({ name: name.trim() });
      onUserUpdate(res.user);
      notify("success", "Profile updated");
    } catch (err) {
      notify("error", err.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 6) {
      notify("error", "Enter current password and new password (min 6 chars)");
      return;
    }
    setSaving(true);
    try {
      await api.auth.changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      notify("success", "Password changed successfully");
    } catch (err) {
      notify("error", err.message || "Could not change password");
    } finally {
      setSaving(false);
    }
  }

  async function handleSetPin(e) {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) {
      notify("error", "PIN must be exactly 4 digits");
      return;
    }
    setSaving(true);
    try {
      await api.auth.setPin({
        pin,
        ...(user.hasTransactionPin ? { currentPin } : {}),
      });
      onUserUpdate({ ...user, hasTransactionPin: true });
      setCurrentPin("");
      setPin("");
      notify("success", "4-digit Transaction PIN saved");
    } catch (err) {
      notify("error", err.message || "Failed to update PIN");
    } finally {
      setSaving(false);
    }
  }

  const inputClass = `w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-emerald-600 ${
    dark
      ? "bg-slate-950 border-slate-700 text-slate-100"
      : "bg-white border-slate-300 text-slate-900"
  }`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className={`w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden ${
          dark
            ? "bg-slate-900 border-slate-800 text-slate-100"
            : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div
          className={`px-6 py-4 border-b flex items-center justify-between ${
            dark ? "border-slate-800" : "border-slate-200"
          }`}
        >
          <h3 className="font-bold text-base">Account &amp; Security Settings</h3>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-xl border cursor-pointer ${
              dark
                ? "border-slate-700 hover:bg-slate-800 text-slate-300"
                : "border-slate-200 hover:bg-slate-100 text-slate-600"
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div
            className={`grid grid-cols-3 p-1 rounded-xl border text-xs font-semibold ${
              dark
                ? "bg-slate-950 border-slate-800"
                : "bg-slate-100 border-slate-200"
            }`}
          >
            <button
              type="button"
              onClick={() => setTab("profile")}
              className={`py-2 rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer ${
                tab === "profile"
                  ? dark
                    ? "bg-slate-800 text-white"
                    : "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Profile
            </button>
            <button
              type="button"
              onClick={() => setTab("password")}
              className={`py-2 rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer ${
                tab === "password"
                  ? dark
                    ? "bg-slate-800 text-white"
                    : "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              Password
            </button>
            <button
              type="button"
              onClick={() => setTab("pin")}
              className={`py-2 rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer ${
                tab === "pin"
                  ? dark
                    ? "bg-slate-800 text-white"
                    : "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              MPIN
            </button>
          </div>

          {tab === "profile" && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5 opacity-80">
                  Email (read-only)
                </label>
                <input
                  type="email"
                  value={user.email}
                  disabled
                  className={`${inputClass} opacity-60 cursor-not-allowed`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5 opacity-80">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Profile
              </button>
            </form>
          )}

          {tab === "password" && (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5 opacity-80">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5 opacity-80">
                  New Password (min 6 characters)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Update Password
              </button>
            </form>
          )}

          {tab === "pin" && (
            <form onSubmit={handleSetPin} className="space-y-4">
              <p className={`text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>
                {user.hasTransactionPin
                  ? "Transaction PIN is active. Every outgoing transfer requires your 4-digit PIN."
                  : "Set a 4-digit MPIN to add an extra verification step before every transfer."}
              </p>

              {user.hasTransactionPin && (
                <div>
                  <label className="block text-xs font-semibold mb-1.5 opacity-80">
                    Current 4-Digit PIN
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    inputMode="numeric"
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ""))}
                    placeholder="••••"
                    className={inputClass}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1.5 opacity-80">
                  New 4-Digit PIN
                </label>
                <input
                  type="password"
                  maxLength={4}
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  placeholder="1234"
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {user.hasTransactionPin ? "Update PIN" : "Enable 4-Digit PIN"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
