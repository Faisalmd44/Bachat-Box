import { CirclePlus, ClipboardCheck, Flame, ShoppingBag, User, Wallet, type LucideIcon } from 'lucide-react';

export type CustomerTab = 'live-deals' | 'my-pickups' | 'profile';
export type MerchantTab = 'post-deal' | 'orders' | 'wallet';

export type NavItem<T extends string> = {
  id: T;
  label: string;
  icon: LucideIcon;
};

export const CUSTOMER_TABS: readonly NavItem<CustomerTab>[] = [
  { id: 'live-deals', label: 'Live Deals', icon: Flame },
  { id: 'my-pickups', label: 'My Pickups', icon: ShoppingBag },
  { id: 'profile', label: 'Profile', icon: User },
];

export const MERCHANT_TABS: readonly NavItem<MerchantTab>[] = [
  { id: 'post-deal', label: 'Post Deal', icon: CirclePlus },
  { id: 'orders', label: 'Orders & Verify', icon: ClipboardCheck },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
];

export const DEFAULT_CUSTOMER_TAB: CustomerTab = 'live-deals';
export const DEFAULT_MERCHANT_TAB: MerchantTab = 'post-deal';
