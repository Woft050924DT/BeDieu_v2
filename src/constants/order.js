export const ORDER_STATUSES = ['pending', 'confirmed', 'shipping', 'completed', 'cancelled']

export const NEXT_STATUS_MAP = {
  pending: 'confirmed',
  confirmed: 'shipping',
  shipping: 'completed',
}

export const ORDER_STATUS_LABELS = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
}

export const PAYMENT_METHODS = ['cod', 'bank']
export const PAYMENT_STATUSES = ['unpaid', 'paid']

export const FREE_SHIPPING_THRESHOLD = 500000
export const DEFAULT_SHIPPING_FEE = 30000

export const MAX_ORDER_ITEMS = 50
export const MAX_ORDER_ITEM_QUANTITY = 100
