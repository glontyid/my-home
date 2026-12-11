import { meters } from './meters';
import { billServiceSchema, type BillService } from '../types/Bill';

export const billServiceList = billServiceSchema.options;

export const billServices = {
    ...meters,
    housing: { label: 'Квартплата', unit: null },
} as const satisfies Record<BillService, { label: string; unit: string | null }>;
