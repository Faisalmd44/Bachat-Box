import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { checkIsAdmin } from '../lib/adminApi';
import { useAuth } from './AuthContext';

type AdminModeValue = {
  /** null while checking (or when signed out). */
  isAdmin: boolean | null;
  /** Show admin-only tools (Admin Mode, Switch Mode). UI only; the server enforces admin rights. */
  showAdminTools: boolean;
  adminOpen: boolean;
  openAdmin: () => void;
  closeAdmin: () => void;
  /** Re-check public.app_admins, e.g. after adding yourself in the SQL editor. */
  recheckAdmin: () => void;
};

/**
 * The platform owner's account. Only used to show admin tools (Admin Mode, Switch Mode) so the
 * owner can reach the setup instructions before being added to public.app_admins.
 * Real admin rights always come from app_admins, checked server-side in every admin RPC.
 */
const OWNER_EMAIL = 'faisalmd44@gmail.com';

const AdminModeContext = createContext<AdminModeValue | null>(null);

/** Temporary MVP admin access. The server enforces admin rights; this only drives the UI. */
export function AdminModeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [checkKey, setCheckKey] = useState(0);

  useEffect(() => {
    setIsAdmin(null);
    if (!userId) {
      setAdminOpen(false);
      return;
    }
    let cancelled = false;
    checkIsAdmin()
      // If admin_wallet.sql has not been run yet, the RPC is missing: treat as not admin.
      .catch(() => false)
      .then((result) => {
        if (!cancelled) setIsAdmin(result);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, checkKey]);

  const isOwnerEmail = user?.email?.trim().toLowerCase() === OWNER_EMAIL;
  const showAdminTools = isAdmin === true || isOwnerEmail;

  const openAdmin = useCallback(() => setAdminOpen(true), []);
  const closeAdmin = useCallback(() => setAdminOpen(false), []);
  const recheckAdmin = useCallback(() => setCheckKey((key) => key + 1), []);

  const value = useMemo(
    () => ({ isAdmin, showAdminTools, adminOpen, openAdmin, closeAdmin, recheckAdmin }),
    [isAdmin, showAdminTools, adminOpen, openAdmin, closeAdmin, recheckAdmin],
  );

  return <AdminModeContext.Provider value={value}>{children}</AdminModeContext.Provider>;
}

export function useAdminMode(): AdminModeValue {
  const context = useContext(AdminModeContext);
  if (!context) throw new Error('useAdminMode must be used inside <AdminModeProvider>');
  return context;
}
