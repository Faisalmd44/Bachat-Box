import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, CheckCircle2, ImagePlus, Loader2, Package, RefreshCw, Tag as TagIcon } from 'lucide-react';
import FormMessage from '../../components/ui/FormMessage';
import TextField from '../../components/ui/TextField';
import {
  DEAL_TAGS,
  DEAL_VALIDITY_OPTIONS,
  DEFAULT_DEAL_VALIDITY_MINUTES,
  type DealTag,
  type DealValidityMinutes,
} from '../../lib/catalog';
import { toMessage } from '../../lib/errors';
import { discountPercent, formatINR, formatTime, roundMoney } from '../../lib/format';
import { compressImage } from '../../lib/image';
import { createDeal, uploadDealImage } from '../../lib/merchantApi';
import type { Deal, Store } from '../../types/database';

type PhotoState =
  | { status: 'empty' }
  | { status: 'uploading'; previewUrl: string }
  | { status: 'ready'; previewUrl: string; publicUrl: string }
  | { status: 'failed'; previewUrl: string; file: File; message: string };

type PostDealPageProps = {
  store: Store;
  onViewDeals: () => void;
};

const MAX_QUANTITY = 999;

function parseAmount(value: string): number | null {
  const amount = Number(value);
  return value.trim() !== '' && Number.isFinite(amount) && amount > 0 ? roundMoney(amount) : null;
}

export default function PostDealPage({ store, onViewDeals }: PostDealPageProps) {
  const [photo, setPhoto] = useState<PhotoState>({ status: 'empty' });
  const [title, setTitle] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [dealPrice, setDealPrice] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [validityMinutes, setValidityMinutes] = useState<DealValidityMinutes>(DEFAULT_DEAL_VALIDITY_MINUTES);
  const [tag, setTag] = useState<DealTag>(DEAL_TAGS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [postedDeal, setPostedDeal] = useState<Deal | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  // Ignores results from an older upload if the merchant picks another photo meanwhile.
  const uploadIdRef = useRef(0);

  const previewUrl = photo.status === 'empty' ? null : photo.previewUrl;
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function startUpload(file: File, existingPreviewUrl?: string) {
    const uploadId = ++uploadIdRef.current;
    const nextPreviewUrl = existingPreviewUrl ?? URL.createObjectURL(file);
    setPhoto({ status: 'uploading', previewUrl: nextPreviewUrl });
    try {
      const image = await compressImage(file);
      const publicUrl = await uploadDealImage(store.id, image, file.name);
      if (uploadId === uploadIdRef.current) setPhoto({ status: 'ready', previewUrl: nextPreviewUrl, publicUrl });
    } catch (uploadError) {
      if (uploadId === uploadIdRef.current) {
        setPhoto({ status: 'failed', previewUrl: nextPreviewUrl, file, message: toMessage(uploadError) });
      }
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow picking the same file again
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose a photo.');
      return;
    }
    setError(null);
    void startUpload(file);
  }

  function resetForm() {
    uploadIdRef.current += 1;
    setPhoto({ status: 'empty' });
    setTitle('');
    setOriginalPrice('');
    setDealPrice('');
    setQuantity('1');
    setError(null);
    setPostedDeal(null);
    // Validity and tag are kept: merchants usually post several similar deals in a row.
  }

  const original = parseAmount(originalPrice);
  const deal = parseAmount(dealPrice);
  const discount = original !== null && deal !== null ? discountPercent(original, deal) : 0;
  const pickupEndPreview = new Date(Date.now() + validityMinutes * 60_000).toISOString();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (photo.status !== 'ready') {
      return setError(photo.status === 'uploading' ? 'Wait for the photo to finish uploading.' : 'Add a photo of the deal.');
    }
    if (title.trim() === '') return setError('Enter a title, e.g. "Assorted pastries box".');
    if (original === null) return setError('Enter the original price.');
    if (deal === null) return setError('Enter the deal price.');
    if (deal >= original) return setError('Deal price must be lower than the original price.');
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QUANTITY) {
      return setError(`Quantity must be a whole number from 1 to ${MAX_QUANTITY}.`);
    }

    const now = new Date();
    setSubmitting(true);
    try {
      const created = await createDeal({
        store_id: store.id,
        title: title.trim(),
        image_url: photo.publicUrl,
        original_price: original,
        deal_price: deal,
        quantity_available: qty,
        tag,
        pickup_start: now.toISOString(),
        pickup_end: new Date(now.getTime() + validityMinutes * 60_000).toISOString(),
        status: 'live',
      });
      setPostedDeal(created);
    } catch (createError) {
      setError(toMessage(createError));
    } finally {
      setSubmitting(false);
    }
  }

  if (postedDeal) {
    return (
      <section className="px-4 pt-10 text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50">
          <CheckCircle2 className="h-11 w-11 text-emerald-600" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-navy">Deal is live! 🎉</h1>
        <p className="mt-1 text-sm text-slate-500">
          {postedDeal.title}: {postedDeal.quantity_available} × {formatINR(postedDeal.deal_price)}, pickup until{' '}
          {formatTime(postedDeal.pickup_end)}.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={resetForm}
            className="rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
          >
            Post another
          </button>
          <button
            type="button"
            onClick={onViewDeals}
            className="rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-slate-700 shadow-sm hover:border-slate-300"
          >
            View active deals
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="px-4 pb-6 pt-5">
      <h1 className="text-2xl font-extrabold tracking-tight text-navy">Post a Deal</h1>
      <p className="mt-0.5 text-sm text-slate-500">Snap, price, post. Live in seconds.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        {/* Photo */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          {photo.status === 'empty' ? (
            <div className="grid grid-cols-2 gap-2 p-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 py-8 text-sm font-bold text-emerald-700 transition-colors hover:bg-emerald-50"
              >
                <Camera className="h-7 w-7" aria-hidden="true" />
                Take photo
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-white py-8 text-sm font-bold text-slate-600 transition-colors hover:border-slate-300"
              >
                <ImagePlus className="h-7 w-7" aria-hidden="true" />
                Gallery
              </button>
            </div>
          ) : (
            <div className="relative">
              <img src={photo.previewUrl} alt="Deal preview" className="aspect-[16/10] w-full bg-slate-100 object-cover" />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-navy/70 to-transparent p-3">
                <span className="flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold shadow-sm">
                  {photo.status === 'uploading' && (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" aria-hidden="true" />
                      <span className="text-amber-700">Uploading…</span>
                    </>
                  )}
                  {photo.status === 'ready' && (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      <span className="text-emerald-700">Uploaded</span>
                    </>
                  )}
                  {photo.status === 'failed' && <span className="text-red-600">Upload failed</span>}
                </span>
                <div className="flex gap-2">
                  {photo.status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => void startUpload(photo.file, photo.previewUrl)}
                      className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-navy shadow-sm"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-navy shadow-sm"
                  >
                    Retake
                  </button>
                </div>
              </div>
            </div>
          )}
          {photo.status === 'failed' && <p className="px-3 pb-3 pt-2 text-xs text-red-600">{photo.message}</p>}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
          <input ref={galleryInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
        </div>

        {/* What */}
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">What's the deal?</h2>
          <TextField
            id="deal-title"
            label="Title"
            icon={Package}
            placeholder="Assorted pastries box"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <TextField
            id="quantity"
            label="Quantity available"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_QUANTITY}
            step={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
          />
        </div>

        {/* Pricing */}
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Pricing</h2>
          <div className="grid grid-cols-2 gap-3">
            <TextField
              id="original-price"
              label="Original price"
              prefix="₹"
              type="number"
              inputMode="decimal"
              min={1}
              step="0.01"
              placeholder="200"
              value={originalPrice}
              onChange={(e) => setOriginalPrice(e.target.value)}
              required
            />
            <div className="relative">
              <TextField
                id="deal-price"
                label="Deal price"
                prefix="₹"
                type="number"
                inputMode="decimal"
                min={1}
                step="0.01"
                placeholder="99"
                value={dealPrice}
                onChange={(e) => setDealPrice(e.target.value)}
                required
                className="font-bold"
              />
              {discount > 0 && (
                <span className="absolute right-0 top-0 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-navy">
                  {discount}% OFF
                </span>
              )}
            </div>
          </div>
          {discount > 0 && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              Customer saves <span className="font-bold">{formatINR(roundMoney((original ?? 0) - (deal ?? 0)))}</span> on
              this box.
            </p>
          )}
        </div>

        {/* Pickup & tag */}
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Pickup &amp; tag</h2>
          <fieldset>
            <legend className="mb-2 text-xs font-semibold text-slate-700">Pickup window</legend>
            <div className="grid grid-cols-6 gap-1.5">
              {DEAL_VALIDITY_OPTIONS.map(({ minutes, label }) => {
                const selected = validityMinutes === minutes;
                return (
                  <button
                    key={minutes}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setValidityMinutes(minutes)}
                    className={`rounded-xl border py-2.5 text-sm font-bold transition-colors ${
                      selected
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">Pickup from now until about {formatTime(pickupEndPreview)}.</p>
          </fieldset>

          <fieldset>
            <legend className="mb-2 flex items-center gap-1 text-xs font-semibold text-slate-700">
              <TagIcon className="h-3 w-3" aria-hidden="true" />
              Tag
            </legend>
            <div className="flex flex-wrap gap-2">
              {DEAL_TAGS.map((option) => {
                const selected = tag === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setTag(option)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-amber-500 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-amber-200'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        {error && <FormMessage tone="error">{error}</FormMessage>}

        <button
          type="submit"
          disabled={submitting || photo.status === 'uploading'}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-base font-bold text-white shadow-md shadow-emerald-600/20 transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {photo.status === 'uploading' ? 'Uploading photo…' : 'Post Deal'}
        </button>
      </form>
    </section>
  );
}
