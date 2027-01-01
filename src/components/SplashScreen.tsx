import { ShieldCheck } from 'lucide-react';
import BachatBoxLogo from './BachatBoxLogo';

/** In-app loading screen. Mirrors the native light splash so the hand-off is seamless. */
export default function SplashScreen() {
  return (
    <div
      role="status"
      aria-label="Loading BachatBox"
      className="relative flex min-h-dvh flex-col items-center overflow-hidden bg-cream px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
    >
      {/* Soft corner glows, as on the splash artwork */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-100/70 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-emerald-100/70 blur-3xl" />

      <div className="relative flex flex-1 flex-col items-center justify-center">
        <BachatBoxLogo size="lg" showTagline />
        <div
          aria-hidden="true"
          className="mt-16 h-10 w-10 animate-spin rounded-full border-[3px] border-slate-200 border-t-emerald-600"
        />
        <p className="mt-4 text-sm text-slate-500">Finding fresh surplus deals near you...</p>
      </div>

      <div className="relative w-full max-w-sm border-t border-slate-200 pt-4 text-center">
        <p className="text-xs font-medium text-slate-700">
          Flash Surplus Deals · Bakeries · Cloud Kitchens · Dairy · Kirana
        </p>
        <p className="mt-1.5 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          Save Food · Save Money · Shop Local
        </p>
      </div>
    </div>
  );
}
