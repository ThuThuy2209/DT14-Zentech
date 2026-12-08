
import type { CatalogServiceStatus } from '../../services/serviceCatalogService';

export type SettingsTab = 'profile' | 'rules' | 'services' | 'sandbox' | 'logs';
export type ServiceStatusFilter = 'ALL' | CatalogServiceStatus;

export interface ServiceFormState {
  serviceName: string;
  unit: string;
  unitPrice: string;
  description: string;
  status: CatalogServiceStatus;
}
