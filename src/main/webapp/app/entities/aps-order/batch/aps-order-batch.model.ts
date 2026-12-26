import { IApsPlan } from 'app/entities/aps-plan/aps-plan.model';
import { ICustomer } from 'app/entities/customer/customer.model';

export type ApsOrderBatchAction = 'orders' | 'invoices';

export const BATCH_TITLES: Record<ApsOrderBatchAction, string> = {
  orders: 'Generate Orders',
  invoices: 'Generate Invoices',
};

export interface ApsOrderBatchParameters {
  /** Null for all customers. */
  customer: ICustomer | null;
  /** Null for all active plans. */
  apsPlan: IApsPlan | null;
  /** YYYYMM */
  period: string;
}
