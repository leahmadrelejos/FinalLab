import type { OnlineProvider, PaymentMethod } from '../types';

export interface OnlineProviderMeta {
  id: OnlineProvider;
  label: string;
  subtitle: string;
  inputLabel: string;
  placeholder: string;
  helperText: string;
}

export const ONLINE_PROVIDER_OPTIONS: OnlineProviderMeta[] = [
  {
    id: 'gcash',
    label: 'GCash',
    subtitle: 'E-Wallet',
    inputLabel: 'GCash Mobile Number',
    placeholder: '0917 123 4567',
    helperText: 'Instant confirmation using your registered GCash mobile number.',
  },
  {
    id: 'maya',
    label: 'Maya',
    subtitle: 'E-Wallet',
    inputLabel: 'Maya Mobile Number',
    placeholder: '0918 555 0192',
    helperText: 'Instant confirmation via your Maya wallet mobile number.',
  },
  {
    id: 'card',
    label: 'Card',
    subtitle: 'Visa / Mastercard',
    inputLabel: 'Card Last 4 Digits',
    placeholder: '4242',
    helperText: 'Only the last 4 digits are recorded on your receipt for reference.',
  },
  {
    id: 'qrph',
    label: 'QR Ph',
    subtitle: 'Bank / InstaPay',
    inputLabel: 'Bank or Wallet App',
    placeholder: 'BDO / BPI / UnionBank',
    helperText: 'Instant InstaPay or QR Ph settlement for your parking bay.',
  },
];

export function getOnlineProviderMeta(provider?: OnlineProvider): OnlineProviderMeta {
  return (
    ONLINE_PROVIDER_OPTIONS.find((item) => item.id === provider) ?? ONLINE_PROVIDER_OPTIONS[0]
  );
}

export function getShortPaymentLabel(
  paymentMethod: PaymentMethod,
  onlineProvider?: OnlineProvider,
): string {
  if (paymentMethod === 'cash') return 'Cash';
  if (!onlineProvider) return 'Online';
  return getOnlineProviderMeta(onlineProvider).label;
}

export function getFullPaymentLabel(
  paymentMethod: PaymentMethod,
  onlineProvider?: OnlineProvider,
): string {
  if (paymentMethod === 'cash') return 'Cash (Pay at Gate)';
  if (!onlineProvider) return 'Online Payment';
  return `Online · ${getOnlineProviderMeta(onlineProvider).label}`;
}