<template>
    <section class="card panel incoming">
        <div class="panel-head">
            <h2>Счета из Gmail</h2>
            <button type="button" class="btn secondary" :disabled="loading" @click="load">Обновить список</button>
        </div>
        <p v-if="error" class="form-error" role="alert">{{ error }}</p>
        <p v-else-if="loading && !items.length">Загружаем счета…</p>
        <p v-else-if="!visible.length">Новых счетов для проверки нет.</p>
        <ul v-else>
            <li v-for="item in visible" :key="item.id">
                <div>
                    <h3>{{ billServices[item.meter].label }} · {{ item.month ? formatBillMonth(item.month) : 'Месяц нужно указать' }}</h3>
                    <BillPaymentStatus :payment="item.payment" />
                    <p v-if="item.amountKopecks !== null">{{ formatBillAmount(item.amountKopecks) }}</p>
                    <p v-if="item.issue === 'document'">Проверьте квитанцию в Gmail и добавьте недостающие данные.</p>
                    <p v-if="item.issue === 'multiple'">В письме несколько разных счетов. Сверьте нужную квитанцию в Gmail.</p>
                    <p v-if="existingBill(item)">За этот месяц уже есть счёт. Можно сверить его с квитанцией.</p>
                </div>
                <div class="actions">
                    <ReceiptLink :sourceId="item.id" />
                    <button class="btn primary" type="button" @click="emit('review', item, existingBill(item))">Проверить</button>
                    <button class="btn secondary" type="button" :disabled="dismissing.has(item.id)" @click="dismiss(item.id)">Скрыть</button>
                </div>
            </li>
        </ul>
    </section>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import ReceiptLink from './ReceiptLink.vue';
import BillPaymentStatus from './BillPaymentStatus.vue';
import { billServices } from '../../data/billServices';
import { formatBillAmount, formatBillMonth } from '../../helpers/formatBill';
import type { Bill, BillService } from '../../types/Bill';
import type { ImportedBill } from '../../types/ImportedBill';

const props = defineProps<{ bills: ReadonlyArray<Bill>; service: BillService }>();
const emit = defineEmits<{ review: [draft: ImportedBill, existing?: Bill]; loaded: [items: ReadonlyArray<ImportedBill>] }>();
const endpoint = '/api/bill-imports';
const items = ref<ImportedBill[]>([]);
const loading = ref(false);
const error = ref('');
const dismissing = reactive(new Set<string>());
const existingBill = (draft: ImportedBill): Bill | undefined => props.bills.find((bill) => bill.meter === draft.meter && bill.month === draft.month);
const visible = computed(() => {
    const seen = new Set<string>();
    return items.value.filter((draft) => {
        if (draft.meter !== props.service) return false;
        const bill = existingBill(draft);
        if (props.bills.some((item) => item.sourceId === draft.id)) return false;
        if (bill && bill.amountKopecks === draft.amountKopecks && bill.usage === draft.usage) return false;
        if (draft.amountKopecks === null) return true;
        const key = JSON.stringify([draft.meter, draft.month, draft.amountKopecks, draft.usage]);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
});

const load = async (): Promise<void> => {
    loading.value = true;
    error.value = '';
    try {
        const response = await fetch(endpoint, { cache: 'no-store' });
        if (!response.ok) throw Error();
        items.value = (await response.json()) as ImportedBill[];
        emit('loaded', items.value);
    } catch {
        error.value = 'Не удалось загрузить список счетов из Gmail.';
    } finally {
        loading.value = false;
    }
};

const dismiss = async (id: string): Promise<void> => {
    dismissing.add(id);
    error.value = '';
    try {
        const response = await fetch(`${endpoint}/${encodeURIComponent(id)}/dismiss`, { method: 'POST' });
        if (!response.ok) throw Error();
        items.value = items.value.filter((item) => item.id !== id);
    } catch {
        error.value = 'Не удалось скрыть счёт.';
    } finally {
        dismissing.delete(id);
    }
};

onMounted(() => void load());
</script>

<style scoped>
.incoming {
    margin-top: 12px;
}
ul {
    padding: 0;
    margin: 0;
    list-style: none;
}
li {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    padding: 12px 0;
    border-top: 1px solid var(--edge);
}
.actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}
</style>
