import { reactive, ref } from 'vue';
import type { ImportedBill } from '../types/ImportedBill';

const endpoint = '/api/bill-imports';

export const useBillImports = () => {
    const items = ref<ReadonlyArray<ImportedBill>>([]);
    const loading = ref(false);
    const error = ref('');
    const dismissError = ref('');
    const dismissing = reactive(new Set<string>());
    const dismissed = new Set<string>();

    const load = async (): Promise<void> => {
        if (loading.value) return;
        loading.value = true;
        error.value = '';
        try {
            const response = await fetch(endpoint, { cache: 'no-store' });
            if (!response.ok) throw Error();
            const loaded = (await response.json()) as ImportedBill[];
            items.value = loaded.filter((item) => !dismissed.has(item.id));
        } catch {
            error.value = 'Не удалось обновить статусы оплаты и счета из Gmail.';
        } finally {
            loading.value = false;
        }
    };

    const dismiss = async (id: string): Promise<void> => {
        dismissing.add(id);
        dismissError.value = '';
        try {
            const response = await fetch(`${endpoint}/${encodeURIComponent(id)}/dismiss`, { method: 'POST' });
            if (!response.ok) throw Error();
            dismissed.add(id);
            items.value = items.value.filter((item) => item.id !== id);
        } catch {
            dismissError.value = 'Не удалось скрыть счёт.';
        } finally {
            dismissing.delete(id);
        }
    };

    return { items, loading, error, dismissError, dismissing, load, dismiss };
};

export type BillImports = ReturnType<typeof useBillImports>;
