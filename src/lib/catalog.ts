/**
 * Fixed option lists used by merchant forms. The DB columns are plain `text`
 * (stores.category, deals.tag), so these lists are enforced in the app only.
 */

export const STORE_CATEGORIES = [
  { value: 'bakery', label: 'Bakery' },
  { value: 'kirana', label: 'Kirana' },
  { value: 'cloud_kitchen', label: 'Cloud Kitchen' },
  { value: 'dairy', label: 'Dairy' },
] as const;

export type StoreCategory = (typeof STORE_CATEGORIES)[number]['value'];

export function storeCategoryLabel(value: string): string {
  return STORE_CATEGORIES.find((category) => category.value === value)?.label ?? value;
}

/** First entry matches the DB default for deals.tag. */
export const DEAL_TAGS = ['Fresh Surplus', 'Night Saver', 'Near Expiry (Sealed)'] as const;

export type DealTag = (typeof DEAL_TAGS)[number];

/** Hours from "now" until deals.pickup_end. */
export const DEAL_VALIDITY_HOURS = [2, 3, 6, 12] as const;

export type DealValidityHours = (typeof DEAL_VALIDITY_HOURS)[number];
