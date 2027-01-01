import { useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, LocateFixed, MapPin, Phone, Store as StoreIcon, Wallet } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { STORE_CATEGORIES, type StoreCategory } from '../../lib/catalog';
import { toMessage } from '../../lib/errors';
import { createStore } from '../../lib/merchantApi';
import { normalizeIndianMobile } from '../../lib/phone';
import FormMessage from '../ui/FormMessage';
import TextField from '../ui/TextField';

type Coordinates = { lat: number; lng: number; accuracy: number };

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
      await createStore({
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
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-500/10 ring-1 ring-orange-500/30">
          <StoreIcon className="h-5 w-5 text-orange-500" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Set up your store</h1>
          <p className="text-sm text-slate-400">One minute, then you can post your first deal.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4 rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">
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
          <legend className="mb-2 text-xs font-medium text-slate-300">Category</legend>
          <div className="grid grid-cols-2 gap-2">
            {STORE_CATEGORIES.map((option) => {
              const selected = category === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCategory(option.value)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors disabled:opacity-60 ${
                    selected
                      ? 'border-orange-500 bg-orange-500/10 text-white'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>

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

        <div>
          <label htmlFor="store-address" className="mb-1.5 block text-xs font-medium text-slate-300">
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
            className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 placeholder:text-slate-600 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 disabled:opacity-60"
          />
        </div>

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

        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-300">Store location</p>
          <button
            type="button"
            onClick={requestLocation}
            disabled={locating || fieldsDisabled}
            className={`flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition-colors disabled:opacity-60 ${
              location
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                : 'border-amber-400/40 bg-amber-400/10 text-amber-400 hover:bg-amber-400/15'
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
          {locationError && <p className="mt-1.5 text-xs text-red-400">{locationError}</p>}
        </div>

        {error && <FormMessage tone="error">{error}</FormMessage>}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/20 transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {storeCreated ? 'Continue' : 'Create store'}
        </button>
      </form>
    </section>
  );
}
