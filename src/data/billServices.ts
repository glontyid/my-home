import { meters } from './meters';
import type { BillService } from '../types/Bill';

export const billServiceList = ['housing', 'gas', 'electricity'] as const satisfies readonly BillService[];

export const billServices = {
    ...meters,
    housing: { label: 'Квартплата', unit: null },
} as const satisfies Record<BillService, { label: string; unit: string | null }>;
