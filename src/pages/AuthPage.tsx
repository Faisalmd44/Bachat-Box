import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { Eye, EyeOff, Loader2, Lock, Mail, Phone, ShoppingBag, Store, User, type LucideIcon } from 'lucide-react';
import BachatBoxLogo from '../components/BachatBoxLogo';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/database';

type AuthMode = 'login' | 'signup';

const MIN_PASSWORD_LENGTH = 6;

const ROLE_OPTIONS: readonly { role: UserRole; label: string; hint: string; icon: LucideIcon }[] = [
  { role: 'customer', label: 'Customer', hint: 'Grab surplus deals nearby', icon: ShoppingBag },
  { role: 'merchant', label: 'Store Partner', hint: 'Sell surplus, cut waste', icon: Store },
];

/**
 * Accepts 10-digit Indian mobile numbers, with or without +91 / spaces / dashes.
 * Returns "+91XXXXXXXXXX", or null if the input is not a valid number.
 */
function normalizeIndianMobile(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  icon: LucideIcon;
  trailing?: ReactNode;
};

function TextField({ id, label, icon: Icon, trailing, className = '', ...inputProps }: TextFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-slate-300">
        {label}
      </label>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
        <input
          id={id}
          className={`w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-10 pr-11 text-sm text-slate-100 placeholder:text-slate-600 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 ${className}`}
          {...inputProps}
        />
        {trailing && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{trailing}</div>}
      </div>
    </div>
  );
}

export default function AuthPage() {
  const { signIn, signUp } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [role, setRole] = useState<UserRole>('customer');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isSignup = mode === 'signup';

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }

    if (!isSignup) {
      setSubmitting(true);
      const result = await signIn(email, password);
      setSubmitting(false);
      if (result.error) setError(result.error);
      // On success the AuthProvider swaps this screen out.
      return;
    }

    if (fullName.trim() === '') {
      setError('Please enter your name.');
      return;
    }

    let normalizedPhone: string | null = null;
    if (phone.trim() !== '') {
      normalizedPhone = normalizeIndianMobile(phone);
      if (!normalizedPhone) {
        setError('Enter a valid 10-digit Indian mobile number.');
        return;
      }
    }

    setSubmitting(true);
    const result = await signUp({ email, password, fullName, phone: normalizedPhone, role });
    setSubmitting(false);

    if (result.error) {
      setError(result.error);
    } else if (result.needsEmailConfirmation) {
      setPassword('');
      setMode('login');
      setNotice('Account created. Check your email to confirm it, then log in.');
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center bg-slate-950 px-5 pb-10 pt-[max(2.5rem,env(safe-area-inset-top))]">
      <BachatBoxLogo size="lg" showTagline className="mb-8" />

      <div className="w-full max-w-sm rounded-3xl bg-slate-900 p-5 shadow-xl shadow-black/30 ring-1 ring-slate-800">
        {/* Login / Sign up toggle */}
        <div role="tablist" aria-label="Authentication mode" className="mb-5 grid grid-cols-2 rounded-xl bg-slate-950 p-1">
          {(['login', 'signup'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              onClick={() => switchMode(value)}
              className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === value ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {value === 'login' ? 'Log in' : 'Sign up'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {isSignup && (
            <fieldset>
              <legend className="mb-2 text-xs font-medium text-slate-300">I am a</legend>
              <div className="grid grid-cols-2 gap-2">
                {ROLE_OPTIONS.map(({ role: optionRole, label, hint, icon: Icon }) => {
                  const selected = role === optionRole;
                  return (
                    <button
                      key={optionRole}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setRole(optionRole)}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? 'border-orange-500 bg-orange-500/10'
                          : 'border-slate-700 bg-slate-950 hover:border-slate-600'
                      }`}
                    >
                      <Icon className={`h-5 w-5 ${selected ? 'text-orange-500' : 'text-slate-400'}`} aria-hidden="true" />
                      <span className={`text-sm font-semibold ${selected ? 'text-white' : 'text-slate-200'}`}>{label}</span>
                      <span className="text-[11px] leading-tight text-slate-400">{hint}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {isSignup && (
            <TextField
              id="full-name"
              label="Full name"
              icon={User}
              type="text"
              autoComplete="name"
              placeholder="Priya Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          )}

          {isSignup && (
            <TextField
              id="phone"
              label="Mobile number (optional)"
              icon={Phone}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          )}

          <TextField
            id="email"
            label="Email"
            icon={Mail}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <TextField
            id="password"
            label="Password"
            icon={Lock}
            type={showPassword ? 'text' : 'password'}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            placeholder={isSignup ? `At least ${MIN_PASSWORD_LENGTH} characters` : '••••••••'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="rounded-lg p-2 text-slate-500 hover:text-slate-300"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            }
          />

          {error && (
            <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400 ring-1 ring-red-500/30">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="rounded-lg bg-amber-400/10 px-3 py-2 text-sm text-amber-400 ring-1 ring-amber-400/30">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || email.trim() === '' || password === ''}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/20 transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSignup ? (role === 'merchant' ? 'Create store partner account' : 'Create account') : 'Log in'}
          </button>
        </form>
      </div>

      <p className="mt-6 max-w-xs text-center text-xs text-slate-500">
        Surplus food from local bakeries, cloud kitchens, dairy and kirana stores, at a fraction of the price.
      </p>
    </main>
  );
}
