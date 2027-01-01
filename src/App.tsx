import { useState } from 'react';
import { AlertTriangle, PauseCircle } from 'lucide-react';
import AppHeader from './components/AppHeader';
import BachatBoxLogo from './components/BachatBoxLogo';
import BottomNav from './components/BottomNav';
import StoreSetup from './components/merchant/StoreSetup';
import SplashScreen from './components/SplashScreen';
import { useAdminMode } from './context/AdminModeContext';
import { useAuth } from './context/AuthContext';
import {
  CUSTOMER_TABS,
  DEFAULT_CUSTOMER_TAB,
  DEFAULT_MERCHANT_TAB,
  MERCHANT_TABS,
  type CustomerTab,
  type MerchantTab,
} from './lib/navigation';
import AdminPage from './pages/admin/AdminPage';
import AuthPage from './pages/AuthPage';
import LiveDealsPage from './pages/customer/LiveDealsPage';
import MyPickupsPage from './pages/customer/MyPickupsPage';
import ProfilePage from './pages/customer/ProfilePage';
import OrdersVerifyPage from './pages/merchant/OrdersVerifyPage';
import PostDealPage from './pages/merchant/PostDealPage';
import WalletPage from './pages/merchant/WalletPage';

// ---------------------------------------------------------------------------
// Role views. Each owns its own tab state, so switching roles unmounts one and
// mounts the other with its default tab.
// ---------------------------------------------------------------------------

function CustomerView() {
  const [tab, setTab] = useState<CustomerTab>(DEFAULT_CUSTOMER_TAB);

  return (
    <>
      <main className="mx-auto w-full max-w-md flex-1 pb-24">
        {tab === 'live-deals' && <LiveDealsPage onViewPickups={() => setTab('my-pickups')} />}
        {tab === 'my-pickups' && <MyPickupsPage onBrowseDeals={() => setTab('live-deals')} />}
        {tab === 'profile' && <ProfilePage />}
      </main>
      <BottomNav items={CUSTOMER_TABS} active={tab} onChange={setTab} />
    </>
  );
}

function MerchantView() {
  const { store } = useAuth();
  const [tab, setTab] = useState<MerchantTab>(DEFAULT_MERCHANT_TAB);

  // Every merchant tab needs a store, so set one up before showing the tabs.
  if (!store) {
    return (
      <main className="mx-auto w-full max-w-md flex-1">
        <StoreSetup />
      </main>
    );
  }

  return (
    <>
      <main className="mx-auto w-full max-w-md flex-1 pb-24">
        {store.is_active === false && (
          <p className="mx-4 mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
            <PauseCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Your store is paused by BachatBox. Customers can't see or reserve your deals until it is reactivated.
            Existing pickups can still be verified.
          </p>
        )}
        {tab === 'post-deal' && <PostDealPage store={store} onViewDeals={() => setTab('orders')} />}
        {tab === 'orders' && <OrdersVerifyPage store={store} />}
        {tab === 'wallet' && <WalletPage store={store} />}
      </main>
      <BottomNav items={MERCHANT_TABS} active={tab} onChange={setTab} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Account error (e.g. profile row could not be read or created because of RLS)
// ---------------------------------------------------------------------------

function AccountErrorScreen({ message }: { message: string }) {
  const { refreshAccount, signOut } = useAuth();

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-cream px-6 text-center">
      <BachatBoxLogo size="md" />
      <div className="w-full max-w-sm rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" aria-hidden="true" />
        <h1 className="mt-3 text-base font-semibold text-navy">We couldn't load your account</h1>
        <p className="mt-1 break-words text-sm text-slate-500">{message}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={refreshAccount}
            className="rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-300"
          >
            Log out
          </button>
        </div>
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------

export default function App() {
  const { session, profile, initializing, accountLoading, accountError } = useAuth();
  const { adminOpen, closeAdmin } = useAdminMode();

  if (initializing) return <SplashScreen />;
  if (!session) return <AuthPage />;
  if (accountError) return <AccountErrorScreen message={accountError} />;
  if (accountLoading || !profile) return <SplashScreen />;
  if (adminOpen) return <AdminPage onClose={closeAdmin} />;

  return (
    <div className="flex min-h-dvh flex-col bg-cream">
      <AppHeader />
      {profile.role === 'merchant' ? <MerchantView /> : <CustomerView />}
    </div>
  );
}
