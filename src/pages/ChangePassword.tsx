import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button, Card, Input, PageHeader } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

export default function ChangePassword() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const forced = user?.user_metadata?.must_change_password === true;
  const phone = user?.email?.split("@")[0] ?? "";
  const rules = [
    { label: "At least 8 characters", valid: password.length >= 8 },
    { label: "Contains at least one letter", valid: /[a-z]/i.test(password) },
    { label: "Contains at least one number", valid: /\d/.test(password) },
    { label: "Different from your phone number", valid: password !== phone },
    { label: "Not 11 repeated or sequential digits", valid: !/^(\d)\1{10}$/.test(password) && !/^01234567890$|^12345678901$|^98765432101$/.test(password) },
    { label: "Passwords match", valid: password.length > 0 && password === confirmation },
  ];
  const ready = rules.every(rule => rule.valid);

  useEffect(() => {
    if (!forced && profile) navigate(`/${profile.role}`, { replace: true });
  }, [forced, profile, navigate]);

  if (!user) return <Navigate to="/login" replace/>;
  if (!forced && !loading && profile) return <Navigate to={`/${profile.role}`} replace/>;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready) return;
    setBusy(true); setError("");
    const { error: updateError } = await supabase.auth.updateUser({ password, data: { must_change_password: false } });
    if (updateError) {
      setError(/different from the current password|same password/i.test(updateError.message) ? "Choose a password different from your phone number." : updateError.message);
      setBusy(false); return;
    }
    const { error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) { setError("Your password was updated, but we could not refresh your session. Please sign in again."); setBusy(false); return; }
    setBusy(false);
  };

  return <div className="mx-auto max-w-xl space-y-5 px-4 py-8"><PageHeader title="Change password" subtitle={forced ? "Set a new password to continue." : "Choose a new password for your account."}/><Card><form className="space-y-4" onSubmit={submit}>
    <div className="relative"><Input label="New password" type={visible ? "text" : "password"} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)}/><button type="button" onClick={() => setVisible(value => !value)} aria-label={visible ? "Hide password" : "Show password"} className="absolute right-1 top-7 grid min-h-11 min-w-11 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]">{visible ? <EyeOff size={20}/> : <Eye size={20}/>}</button></div>
    <Input label="Confirm new password" type={visible ? "text" : "password"} autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)}/>
    <ul aria-label="Password requirements" className="space-y-1 text-[14px]">{rules.map(rule => <li key={rule.label} className={rule.valid ? "text-[var(--status-success-text)]" : "text-[var(--text-secondary)]"}>{rule.valid ? "✓" : "○"} {rule.label}</li>)}</ul>
    {error && <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] p-3 text-[14px] text-[var(--status-danger-text)]">{error}</p>}
    <Button type="submit" disabled={!ready || busy} loading={busy} className="w-full">Save password</Button>
    {forced && <Button type="button" variant="secondary" onClick={() => void signOut()} className="w-full">Log out</Button>}
  </form></Card></div>;
}
