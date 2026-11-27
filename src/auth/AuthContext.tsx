import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export type Role = "admin" | "teacher" | "student";
type Profile = { role: Role; full_name: string | null };
type AuthContextValue = {
  user: User | null;
  profile: Profile | null;
  profileError: string | null;
  loading: boolean;
  signIn: (phone: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session);
        // If we have a session, fetch the profile
        if (data.session?.user) {
          setLoading(true);
          setProfileError(null);
          supabase.from("profiles").select("role, full_name").eq("id", data.session.user.id).single().then(({ data: profileData, error }) => {
            if (active) {
              if (error) { setProfile(null); setProfileError(error.message); setLoading(false); return; }
              const role = profileData?.role;
              setProfile(role === "admin" || role === "teacher" || role === "student"
                ? { role, full_name: profileData.full_name ?? null }
                : null);
              setLoading(false);
            }
          });
        } else {
          // No session, set loading to false
          setProfile(null);
          setProfileError(null);
          setLoading(false);
        }
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession?.user) {
        setProfile(null);
        setProfileError(null);
        setLoading(false);
      } else if (nextSession.user.user_metadata?.must_change_password === true) {
        setProfile(null);
        setProfileError(null);
        setLoading(false);
      } else {
        // Fetch profile for authenticated user
        setLoading(true);
        setProfileError(null);
        supabase.from("profiles").select("role, full_name").eq("id", nextSession.user.id).single().then(({ data: profileData, error }) => {
          if (active) {
            if (error) { setProfile(null); setProfileError(error.message); setLoading(false); return; }
            const role = profileData?.role;
            setProfile(role === "admin" || role === "teacher" || role === "student"
              ? { role, full_name: profileData.full_name ?? null }
              : null);
            setLoading(false);
          }
        });
      }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const signIn = async (phone: string, password: string) => {
    let normalizedPhone = phone.replace(/[\s-]/g, "");
    if (normalizedPhone.startsWith("+8801")) normalizedPhone = `0${normalizedPhone.slice(4)}`;
    else if (normalizedPhone.startsWith("8801")) normalizedPhone = `0${normalizedPhone.slice(3)}`;
    if (!/^01\d{9}$/.test(normalizedPhone)) return "Phone number or password is incorrect";
    const { error } = await supabase.auth.signInWithPassword({ email: `${normalizedPhone}@binaryacademy.app`, password });
    return error ? "Phone number or password is incorrect" : null;
  };

  const signOut = async () => { await supabase.auth.signOut(); };
  return <AuthContext.Provider value={{ user: session?.user ?? null, profile, profileError, loading, signIn, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
