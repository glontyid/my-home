<template>
    <section class="card panel incoming">
        <div class="panel-head">
            <h2>Счета из Gmail</h2>
            <button type="button" class="btn secondary" :disabled="loading" @click="load">Обновить список</button>
        </div>
        <p v-if="error || dismissError" class="form-error" role="alert">{{ error || dismissError }}</p>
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
import { computed } from 'vue';
import ReceiptLink from './ReceiptLink.vue';
import BillPaymentStatus from './BillPaymentStatus.vue';
import type { BillImports } from '../../composables/useBillImports';
import { isSavedBill } from '../../helpers/billPayment';
import { billServices } from '../../data/billServices';
import { formatBillAmount, formatBillMonth } from '../../helpers/formatBill';
import type { Bill, BillService } from '../../types/Bill';
import type { ImportedBill } from '../../types/ImportedBill';

const props = defineProps<{ bills: ReadonlyArray<Bill>; service: BillService; mail: BillImports }>();
const emit = defineEmits<{ review: [draft: ImportedBill, existing?: Bill] }>();
const { items, loading, error, dismissError, dismissing, load, dismiss } = props.mail;
const existingBill = (draft: ImportedBill): Bill | undefined => props.bills.find((bill) => bill.meter === draft.meter && bill.month === draft.month);
const visible = computed(() => {
    const seen = new Set<string>();
    return items.value.filter((draft) => {
        if (draft.meter !== props.service) return false;
        if (isSavedBill(draft, props.bills)) return false;
        if (draft.amountKopecks === null) return true;
        const key = JSON.stringify([draft.meter, draft.month, draft.amountKopecks, draft.usage]);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
});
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
