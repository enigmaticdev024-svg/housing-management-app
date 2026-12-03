import type { ChargeType, DocumentCategory, PaymentMethod } from '../types'

export const DOC_CATEGORIES: Record<DocumentCategory, string> = {
  id: 'Photo ID',
  referral: 'Referral notes',
  discharge: 'Discharge sheet',
  medication_list: 'Medication list',
  insurance: 'Insurance / benefits',
  other: 'Other',
}

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  card: 'Credit / debit card',
  bank: 'Bank transfer (ACH)',
  cashapp: 'Cash App Pay',
  zelle: 'Zelle',
  money_order: 'Money order',
  cash: 'Cash',
  check: 'Check',
}

export const ONLINE_METHODS: PaymentMethod[] = ['card', 'bank', 'cashapp']

export const CHARGE_TYPES: Record<ChargeType, string> = {
  rent: 'Rent',
  deposit: 'Security deposit',
  fee: 'Fee',
  refund: 'Refund issued',
  other: 'Other',
}
