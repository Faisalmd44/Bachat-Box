import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Gift, Info, Loader2, LocateFixed, MapPin, Phone, Store as StoreIcon, Wallet } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { STORE_CATEGORIES, type StoreCategory } from '../../lib/catalog';
import { toMessage } from '../../lib/errors';
import { getDeviceId } from '../../lib/deviceId';
import { checkWelcomeBonus, createStore, StoreAlreadyExistsError } from '../../lib/merchantApi';
import { normalizeIndianMobile } from '../../lib/phone';
import FormMessage from '../ui/FormMessage';
import TextField from '../ui/TextField';

type Coordinates = { lat: number; lng: number; accuracy: number };

const CATEGORY_EMOJI: Record<StoreCategory, string> = {
  bakery: '🥐',
  kirana: '🧺',
  cloud_kitchen: '🍱',
  dairy: '🥛',
};

const UPI_ID_PATTERN = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

function stripIndianPrefix(phone: string | null): string {
  return phone?.startsWith('+91') ? phone.slice(3) : (phone ?? '');
}

/** Shown to merchants who have no row in `stores` yet. */
export default function StoreSetup() {
  const { user, profile, refreshStore } = useAuth();

  const [name, setName] = useState('');
  const [category, setCategory] = useState<StoreCategory | null>(null);
  const [phone, setPhone] = useState(() => stripIndianPrefix(profile?.phone ?? null));
  const [address, setAddress] = useState('');
  const [upiId, setUpiId] = useState('');
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set once the row exists, so a failed refresh never leads to a duplicate insert.
  const [storeCreated, setStoreCreated] = useState(false);
  /** null = not checked yet (or check failed). */
  const [bonusAvailable, setBonusAvailable] = useState<boolean | null>(null);

  // Re-check welcome-bonus eligibility whenever the phone becomes a valid number.
  const normalizedPhoneForCheck = normalizeIndianMobile(phone);
  useEffect(() => {
    let cancelled = false;
    setBonusAvailable(null);
    const timer = window.setTimeout(() => {
      void getDeviceId()
        .then((deviceId) => checkWelcomeBonus(deviceId, normalizedPhoneForCheck ?? ''))
        .then((available) => {
          if (!cancelled) setBonusAvailable(available);
        })
        .catch(() => undefined);
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [normalizedPhoneForCheck]);

  function requestLocation() {
    if (!('geolocation' in navigator)) {
      setLocationError('Location is not available on this device.');
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
        setLocating(false);
      },
      (positionError) => {
        setLocating(false);
        setLocationError(
          positionError.code === positionError.PERMISSION_DENIED
            ? 'Location permission was denied. Allow location access for BachatBox and try again.'
            : 'Could not get your location. Turn on GPS and try again.',
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  async function finish() {
    setSubmitting(true);
    const result = await refreshStore();
    // On success MerchantView swaps this form for the merchant tabs.
    if (result.error) {
      setSubmitting(false);
      setError(`Your store was saved, but we couldn't load it: ${result.error}`);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (storeCreated) {
      await finish();
      return;
    }
    if (!user) return setError('You are not signed in.');
    if (name.trim() === '') return setError('Enter your store name.');
    if (!category) return setError('Choose a store category.');
    const normalizedPhone = normalizeIndianMobile(phone);
    if (!normalizedPhone) return setError('Enter a valid 10-digit store phone number.');
    if (address.trim() === '') return setError('Enter your store address.');
    const trimmedUpi = upiId.trim();
    if (trimmedUpi !== '' && !UPI_ID_PATTERN.test(trimmedUpi)) {
      return setError('Enter a valid UPI ID, e.g. yourstore@okaxis.');
    }
    if (!location) return setError('Tap "Use Current Location" so customers can find your store.');

    setSubmitting(true);
    try {
      const deviceId = await getDeviceId();
      await createStore({
        device_id: deviceId,
        owner_id: user.id,
        name: name.trim(),
        category,
        phone: normalizedPhone,
        address: address.trim(),
        lat: location.lat,
        lng: location.lng,
        upi_id: trimmedUpi === '' ? null : trimmedUpi,
      });
      setStoreCreated(true);
    } catch (createError) {
      if (createError instanceof StoreAlreadyExistsError) {
        // The account already has a store (e.g. created on another device): just load it.
        await finish();
        return;
      }
      setSubmitting(false);
      setError(toMessage(createError));
      return;
    }
    await finish();
  }

  const fieldsDisabled = submitting || storeCreated;

  return (
    <section className="px-4 pb-8 pt-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 ring-1 ring-emerald-200">
          <StoreIcon className="h-5 w-5 text-emerald-600" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">Set up your store</h1>
          <p className="text-sm text-slate-500">One minute, then you can post your first deal.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Store details */}
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Store details</h2>
          <TextField
            id="store-name"
            label="Store name"
            icon={StoreIcon}
            placeholder="Sharma Bakers"
            autoComplete="organization"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={fieldsDisabled}
            required
          />

          <fieldset disabled={fieldsDisabled}>
            <legend className="mb-2 text-xs font-semibold text-slate-700">Category</legend>
            <div className="grid grid-cols-2 gap-2.5">
              {STORE_CATEGORIES.map((option) => {
                const selected = category === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setCategory(option.value)}
                    className={`flex flex-col items-center gap-1 rounded-2xl border px-3 py-3.5 text-sm font-semibold transition-all disabled:opacity-60 ${
                      selected
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-600/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50/50'
                    }`}
                  >
                    <span className="text-2xl" aria-hidden="true">
                      {CATEGORY_EMOJI[option.value]}
                    </span>
                    {option.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        {/* Contact & payments */}
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Contact &amp; payments</h2>
          <TextField
            id="store-phone"
            label="Store phone"
            icon={Phone}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={fieldsDisabled}
            required
          />
          <TextField
            id="store-upi"
            label="UPI ID (optional)"
            icon={Wallet}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="yourstore@okaxis"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            disabled={fieldsDisabled}
            hint="Used later for online payments and payouts."
          />
        </div>

        {/* Location */}
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Location</h2>
          <div>
            <label htmlFor="store-address" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Address
            </label>
            <textarea
              id="store-address"
              rows={2}
              autoComplete="street-address"
              placeholder="Shop 4, MG Road, near City Mall"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              disabled={fieldsDisabled}
              required
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-navy shadow-sm placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/15 disabled:bg-slate-50 disabled:opacity-70"
            />
          </div>

          <div>
            <button
              type="button"
              onClick={requestLocation}
              disabled={locating || fieldsDisabled}
              className={`flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition-colors disabled:opacity-60 ${
                location
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-emerald-600 bg-white text-emerald-700 hover:bg-emerald-50'
              }`}
            >
              {locating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : location ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
              )}
              {locating ? 'Getting location…' : location ? 'Location captured. Tap to update' : 'Use Current Location'}
            </button>
            {location && (
              <p className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-500">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                {location.lat.toFixed(5)}, {location.lng.toFixed(5)} (±{Math.round(location.accuracy)} m)
              </p>
            )}
            {locationError && <p className="mt-1.5 text-xs text-red-600">{locationError}</p>}
          </div>
        </div>

        {bonusAvailable === false ? (
          <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>
              <span className="font-bold">Starter credit already used.</span> This device, phone number or account has
              already received the ₹200 welcome credit, so this store starts at ₹0. You can add balance from the Wallet.
            </span>
          </p>
        ) : (
          <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
            <Gift className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>
              <span className="font-bold">₹200 free starter credit.</span> New store partners get ₹200 in their BachatBox
              wallet to cover the first platform commissions. One per device, phone number and account.
            </span>
          </p>
        )}

        {error && <FormMessage tone="error">{error}</FormMessage>}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {storeCreated ? 'Continue' : 'Create store'}
        </button>
      </form>
    </section>
  );
}
