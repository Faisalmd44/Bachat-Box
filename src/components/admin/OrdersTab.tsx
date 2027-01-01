import { useCallback, useEffect, useState } from 'react';
import { Mail, RefreshCw, Store as StoreIcon, User } from 'lucide-react';
import { fetchAdminOrders } from '../../lib/adminApi';
import { toMessage } from '../../lib/errors';
import { formatDateTime, formatINR } from '../../lib/format';
import type { AdminOrderRow, OrderStatus } from '../../types/database';
import FormMessage from '../ui/FormMessage';
import { Badge, CARD, EmptyBlock, LoadingBlock, PillGroup } from './ui';

type StatusFilter = 'all' | OrderStatus;

const FILTERS: readonly { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'picked_up', label: 'Picked up' },
  { value: 'cancelled', label: 'Cancelled' },
];

const STATUS_BADGE: Record<OrderStatus, { label: string; tone: 'emerald' | 'amber' | 'slate' }> = {
  reserved: { label: 'Reserved', tone: 'amber' },
  picked_up: { label: 'Picked up', tone: 'emerald' },
  cancelled: { label: 'Cancelled', tone: 'slate' },
};

function OrderRow({ order }: { order: AdminOrderRow }) {
  const badge = STATUS_BADGE[order.order_status ?? 'reserved'];

  return (
    <li className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-navy">
            {order.quantity > 1 ? `${order.quantity} × ` : ''}
            {order.deal_title ?? 'Deleted deal'}
          </p>
          <p className="flex items-center gap-1 truncate text-xs text-slate-500">
            <StoreIcon className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />
            {order.store_name ?? 'Deleted store'} · {formatDateTime(order.created_at)}
          </p>
        </div>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <div className="min-w-0 text-xs text-slate-600">
          <p className="flex items-center gap-1 truncate">
            <User className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
            {order.customer_name ?? 'No name'}
          </p>
          <p className="flex items-center gap-1 truncate">
            <Mail className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
            {order.customer_email ?? 'Deleted account'}
          </p>
        </div>
        <span className="shrink-0 rounded-lg border-2 border-emerald-200 bg-white px-2 py-1 font-mono text-base font-extrabold tracking-[0.2em] text-navy">
          {order.pickup_code}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
        <span className="text-slate-500">
          Total <span className="font-bold text-navy">{formatINR(order.total_amount)}</span>
          <span className="text-slate-400">
            {' '}
            · {order.payment_mode === 'upi_online' ? 'UPI' : 'Pay at store'} · {order.payment_status ?? 'pending'}
          </span>
        </span>
        <span className="text-slate-500">
          Fee <span className="font-bold text-emerald-700">{formatINR(order.platform_fee)}</span>
        </span>
      </div>
    </li>
  );
}

export default function OrdersTab() {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [orders, setOrders] = useState<AdminOrderRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (nextFilter: StatusFilter) => {
    setLoading(true);
    setError(null);
    try {
      setOrders(await fetchAdminOrders(nextFilter === 'all' ? null : nextFilter));
    } catch (loadError) {
      setError(toMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setOrders(null);
    void load(filter);
  }, [filter, load]);

  const feeTotal = (orders ?? []).reduce((sum, order) => sum + order.platform_fee, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <PillGroup options={FILTERS} value={filter} onChange={setFilter} label="Order status" size="sm" />
        </div>
        <button
          type="button"
          onClick={() => void load(filter)}
          disabled={loading}
          aria-label="Refresh orders"
          className="shrink-0 rounded-full border border-slate-200 bg-white p-2 text-slate-500 shadow-sm hover:text-emerald-600 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {error && <FormMessage tone="error">{error}</FormMessage>}

      {orders && orders.length > 0 && (
        <p className="px-1 text-xs text-slate-500">
          {orders.length} orders · fees {formatINR(feeTotal)}
          {orders.length === 100 ? ' (latest 100)' : ''}
        </p>
      )}

      <div className={`overflow-hidden ${CARD}`}>
        {orders === null && loading ? (
          <LoadingBlock label="Loading orders" />
        ) : orders && orders.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {orders.map((order) => (
              <OrderRow key={order.id} order={order} />
            ))}
          </ul>
        ) : (
          <EmptyBlock>No orders here yet.</EmptyBlock>
        )}
      </div>
    </div>
  );
}
