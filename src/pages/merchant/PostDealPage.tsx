import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, CheckCircle2, ImagePlus, Loader2, Package, RefreshCw, Tag as TagIcon } from 'lucide-react';
import FormMessage from '../../components/ui/FormMessage';
import TextField from '../../components/ui/TextField';
import { DEAL_TAGS, DEAL_VALIDITY_HOURS, type DealTag, type DealValidityHours } from '../../lib/catalog';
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
  const [validityHours, setValidityHours] = useState<DealValidityHours>(3);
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
  const pickupEndPreview = new Date(Date.now() + validityHours * 3_600_000).toISOString();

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
        pickup_end: new Date(now.getTime() + validityHours * 3_600_000).toISOString(),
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
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-400" aria-hidden="true" />
        <h1 className="mt-4 text-xl font-bold text-white">Deal is live!</h1>
        <p className="mt-1 text-sm text-slate-400">
          {postedDeal.title}: {postedDeal.quantity_available} × {formatINR(postedDeal.deal_price)}, pickup until{' '}
          {formatTime(postedDeal.pickup_end)}.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={resetForm}
            className="rounded-xl bg-orange-500 py-3 text-sm font-bold text-white hover:bg-orange-400"
          >
            Post another
          </button>
          <button
            type="button"
            onClick={onViewDeals}
            className="rounded-xl border border-slate-700 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500"
          >
            View active deals
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="px-4 pb-6 pt-5">
      <h1 className="text-xl font-bold text-white">Post a Deal</h1>
      <p className="mt-0.5 text-sm text-slate-400">Snap, price, post. Live in seconds.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        {/* Photo */}
        <div className="overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-800">
          {photo.status === 'empty' ? (
            <div className="grid grid-cols-2 gap-2 p-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-orange-500/50 bg-orange-500/5 py-8 text-sm font-semibold text-orange-500 hover:bg-orange-500/10"
              >
                <Camera className="h-7 w-7" aria-hidden="true" />
                Take photo
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950 py-8 text-sm font-semibold text-slate-300 hover:border-slate-500"
              >
                <ImagePlus className="h-7 w-7" aria-hidden="true" />
                Gallery
              </button>
            </div>
          ) : (
            <div className="relative">
              <img src={photo.previewUrl} alt="Deal preview" className="aspect-[4/3] w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-slate-950/90 to-transparent p-3">
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  {photo.status === 'uploading' && (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" aria-hidden="true" />
                      <span className="text-amber-400">Uploading…</span>
                    </>
                  )}
                  {photo.status === 'ready' && (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-400">Uploaded</span>
                    </>
                  )}
                  {photo.status === 'failed' && <span className="text-red-400">Upload failed</span>}
                </span>
                <div className="flex gap-2">
                  {photo.status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => void startUpload(photo.file, photo.previewUrl)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900/90 px-2.5 py-1.5 text-xs font-semibold text-slate-100"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="rounded-lg bg-slate-900/90 px-2.5 py-1.5 text-xs font-semibold text-slate-100"
                  >
                    Retake
                  </button>
                </div>
              </div>
            </div>
          )}
          {photo.status === 'failed' && <p className="px-3 pb-3 pt-2 text-xs text-red-400">{photo.message}</p>}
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

        <div className="space-y-4 rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">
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
            />
          </div>
          {discount > 0 && (
            <p className="-mt-2 text-xs font-semibold text-amber-400">
              {discount}% off · customer saves {formatINR(roundMoney((original ?? 0) - (deal ?? 0)))}
            </p>
          )}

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

          <fieldset>
            <legend className="mb-2 text-xs font-medium text-slate-300">Pickup window</legend>
            <div className="grid grid-cols-4 gap-2">
              {DEAL_VALIDITY_HOURS.map((hours) => {
                const selected = validityHours === hours;
                return (
                  <button
                    key={hours}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setValidityHours(hours)}
                    className={`rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                      selected
                        ? 'border-orange-500 bg-orange-500 text-white'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {hours}h
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">Pickup from now until about {formatTime(pickupEndPreview)}.</p>
          </fieldset>

          <fieldset>
            <legend className="mb-2 flex items-center gap-1 text-xs font-medium text-slate-300">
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
                        ? 'border-amber-400 bg-amber-400/15 text-amber-400'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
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
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3.5 text-base font-bold text-white shadow-lg shadow-orange-500/20 transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {photo.status === 'uploading' ? 'Uploading photo…' : 'Post Deal'}
        </button>
      </form>
    </section>
  );
}
