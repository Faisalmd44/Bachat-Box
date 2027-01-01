import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { toMessage } from '../lib/errors';
import { supabase } from '../lib/supabase';
import { isUserRole, type Profile, type ProfileInsert, type Store, type UserRole } from '../types/database';

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type ActionResult = { error: string | null };

export type SignUpInput = {
  email: string;
  password: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
};

export type SignUpResult = ActionResult & {
  /** True when Supabase email confirmation is on and the user must confirm before logging in. */
  needsEmailConfirmation: boolean;
};

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  /** The merchant's store. Always null for customers, and null for merchants who have not set one up yet. */
  store: Store | null;
  /** True until Supabase reports the initial session. */
  initializing: boolean;
  /** True while the signed-in user's profile (and store) are being fetched or created. */
  accountLoading: boolean;
  accountError: string | null;
  signUp: (input: SignUpInput) => Promise<SignUpResult>;
  signIn: (email: string, password: string) => Promise<ActionResult>;
  signOut: () => Promise<ActionResult>;
  /** MVP testing only: flips profiles.role between customer and merchant. */
  switchRole: () => Promise<ActionResult>;
  refreshAccount: () => void;
  /** Re-reads the merchant's store row (after store setup, wallet changes, etc.). */
  refreshStore: () => Promise<ActionResult>;
};

// ---------------------------------------------------------------------------
// Data helpers
// ---------------------------------------------------------------------------

const UNIQUE_VIOLATION = '23505';
const NO_ROWS = 'PGRST116';

function metadataString(metadata: Record<string, unknown>, key: string): string | null {
  const value = metadata[key];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * Returns the user's profile, creating it from the sign-up metadata on first login.
 * Creating on login (instead of right after signUp) works whether or not email
 * confirmation is enabled, because a session is guaranteed to exist here.
 */
async function loadOrCreateProfile(user: User): Promise<Profile> {
  const existing = await fetchProfile(user.id);
  if (existing) return existing;

  const metadata: Record<string, unknown> = user.user_metadata ?? {};
  const newProfile: ProfileInsert = {
    id: user.id,
    role: isUserRole(metadata.role) ? metadata.role : 'customer',
    full_name: metadataString(metadata, 'full_name'),
    phone: metadataString(metadata, 'phone'),
  };

  const { data, error } = await supabase.from('profiles').insert(newProfile).select().single();
  if (!error) return data;

  // Another tab (or React StrictMode's double effect) created it first.
  if (error.code === UNIQUE_VIOLATION) {
    const created = await fetchProfile(user.id);
    if (created) return created;
  }
  throw error;
}

async function fetchOwnedStore(userId: string): Promise<Store | null> {
  const { data, error } = await supabase
    .from('stores')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [store, setStore] = useState<Store | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const user = session?.user ?? null;
  const userId = user?.id ?? null;

  // Session tracking. Supabase emits INITIAL_SESSION first, then SIGNED_IN,
  // SIGNED_OUT, TOKEN_REFRESHED, etc. Do not await Supabase calls inside this
  // callback (it can deadlock the auth client); profile loading happens below.
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setInitializing(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Load profile + store whenever the signed-in user changes. Keyed on the user
  // id, not the session object, so token refreshes do not trigger a refetch.
  useEffect(() => {
    setAccountError(null);
    if (!user) {
      setProfile(null);
      setStore(null);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const nextProfile = await loadOrCreateProfile(user);
        const nextStore = nextProfile.role === 'merchant' ? await fetchOwnedStore(user.id) : null;
        if (cancelled) return;
        setProfile(nextProfile);
        setStore(nextStore);
      } catch (error) {
        if (cancelled) return;
        setProfile(null);
        setStore(null);
        setAccountError(toMessage(error));
      }
    })();

    return () => {
      cancelled = true;
    };
    // `user` is intentionally read from this render; re-running on every new
    // session object would refetch on each token refresh.
  }, [userId, reloadKey]);

  // Loading until we hold a profile for the *current* user (guards against
  // showing a previous user's profile for one render after switching accounts).
  const accountLoading = userId !== null && profile?.id !== userId && accountError === null;

  const signUp = useCallback(async ({ email, password, fullName, phone, role }: SignUpInput): Promise<SignUpResult> => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim(), phone, role } },
    });
    if (error) return { error: error.message, needsEmailConfirmation: false };

    // With email confirmation on, Supabase hides "already registered" by returning
    // a user with no identities instead of an error.
    if (data.user && data.user.identities?.length === 0) {
      return { error: 'An account with this email already exists. Please log in.', needsEmailConfirmation: false };
    }
    return { error: null, needsEmailConfirmation: data.session === null };
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<ActionResult> => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return { error: error?.message ?? null };
  }, []);

  const signOut = useCallback(async (): Promise<ActionResult> => {
    const { error } = await supabase.auth.signOut();
    return { error: error?.message ?? null };
  }, []);

  const switchRole = useCallback(async (): Promise<ActionResult> => {
    if (!profile) return { error: 'You are not signed in.' };
    const nextRole: UserRole = profile.role === 'customer' ? 'merchant' : 'customer';

    const { data, error } = await supabase
      .from('profiles')
      .update({ role: nextRole })
      .eq('id', profile.id)
      .select()
      .single();

    if (error) {
      return {
        error:
          error.code === NO_ROWS
            ? 'Could not change your role. Check that the profiles UPDATE policy allows users to edit their own row.'
            : error.message,
      };
    }

    try {
      const nextStore = data.role === 'merchant' ? await fetchOwnedStore(data.id) : null;
      setProfile(data);
      setStore(nextStore);
      return { error: null };
    } catch (storeError) {
      // Role changed in the DB; reflect it even if the store lookup failed.
      setProfile(data);
      setStore(null);
      return { error: toMessage(storeError) };
    }
  }, [profile]);

  const refreshAccount = useCallback(() => setReloadKey((key) => key + 1), []);

  const profileRole = profile?.role ?? null;
  const refreshStore = useCallback(async (): Promise<ActionResult> => {
    if (!userId || profileRole !== 'merchant') {
      setStore(null);
      return { error: null };
    }
    try {
      setStore(await fetchOwnedStore(userId));
      return { error: null };
    } catch (error) {
      return { error: toMessage(error) };
    }
  }, [userId, profileRole]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      store,
      initializing,
      accountLoading,
      accountError,
      signUp,
      signIn,
      signOut,
      switchRole,
      refreshAccount,
      refreshStore,
    }),
    [
      session,
      user,
      profile,
      store,
      initializing,
      accountLoading,
      accountError,
      signUp,
      signIn,
      signOut,
      switchRole,
      refreshAccount,
      refreshStore,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
