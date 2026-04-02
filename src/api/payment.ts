/**
 * Payment API - Create orders and poll payment status
 */

import apiClient from './client';
import { keysToCamelCase, keysToSnakeCase } from './utils';

// --- Types ---

export interface CreatePaymentOrderRequest {
  amountCny?: number;
  paymentMethod: 'alipay' | 'wechat';
  orderType?: 'recharge' | 'subscription';
  subscriptionTier?: 'pro' | 'supporter' | 'max';
  subscriptionMonths?: number;
}

export interface PaymentOrder {
  id: string;
  orderNo: string;
  amountCny: string;
  amountUsd: string;
  exchangeRate: string;
  paymentMethod: 'alipay' | 'wechat';
  orderType: 'recharge' | 'subscription';
  subscriptionTier: string;
  subscriptionMonths: number;
  status: 'pending' | 'paid' | 'expired' | 'failed' | 'refunded';
  qrCodeUrl: string;
  createdAt: string;
  expiredAt: string;
  paidAt: string | null;
}

export interface PaymentOrderStatus {
  orderNo: string;
  status: 'pending' | 'paid' | 'expired' | 'failed' | 'refunded';
  orderType: 'recharge' | 'subscription';
  paidAt: string | null;
  amountCny: string;
  amountUsd: string;
}

// --- API Functions ---

/**
 * Create a payment order and get the QR code URL.
 */
export async function createPaymentOrder(
  data: CreatePaymentOrderRequest,
): Promise<PaymentOrder> {
  const response = await apiClient.post(
    '/payments/create-order/',
    keysToSnakeCase(data),
    { _skipGlobalAuth: true } as Record<string, unknown>,
  );
  return keysToCamelCase<PaymentOrder>(response.data);
}

/**
 * Poll the status of a payment order.
 */
export async function getPaymentOrderStatus(
  orderNo: string,
): Promise<PaymentOrderStatus> {
  const response = await apiClient.get(
    `/payments/order-status/${orderNo}/`,
  );
  return keysToCamelCase<PaymentOrderStatus>(response.data);
}
