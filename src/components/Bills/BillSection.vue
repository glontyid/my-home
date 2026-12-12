<template>
    <section class="card panel">
        <div class="panel-head bill-header">
            <h2>Счета по месяцам</h2>
            <div v-if="!props.demo" class="bill-actions">
                <label class="btn secondary import-bill">
                    Загрузить JSON
                    <input type="file" accept=".json,application/json" @change="readBillFile" />
                </label>
                <button class="btn primary" @click="emit('edit')"><Plus :size="17" /> Добавить счёт</button>
            </div>
        </div>
        <p v-if="error" class="form-error" role="alert">{{ error }}</p>
        <p v-if="!ordered.length">Счетов пока нет.</p>
        <ul v-else class="bill-list">
            <li v-for="bill in ordered" :key="bill.id" class="bill">
                <div>
                    <h3>{{ billServices[bill.meter].label }} · {{ formatBillMonth(bill.month) }}</h3>
                    <p v-if="bill.usage !== null && billServices[bill.meter].unit">
                        {{ formatNumber(bill.usage, 3) }} {{ billServices[bill.meter].unit }}
                    </p>
                    <BillPaymentStatus :paid="bill.paid" :payment="paymentFor(bill)" />
                </div>
                <strong>{{ formatBillAmount(bill.amountKopecks) }}</strong>
                <div v-if="!props.demo" class="bill-actions">
                    <button
                        v-if="paymentFor(bill)?.status !== 'paid'"
                        class="btn secondary"
                        type="button"
                        @click="emit('setPaid', bill.id, !bill.paid)"
                    >
                        {{ bill.paid ? 'Снять отметку оплаты' : 'Отметить оплаченным' }}
                    </button>
                    <ReceiptLink v-if="props.cloud && bill.sourceId" :sourceId="bill.sourceId" />
                    <button class="icon-btn" type="button" aria-label="Редактировать счёт" @click="emit('edit', bill)"><Pencil :size="17" /></button>
                    <button class="icon-btn" type="button" aria-label="Удалить счёт" @click="emit('remove', bill.id)"><Trash2 :size="17" /></button>
                </div>
            </li>
        </ul>
    </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Pencil, Plus, Trash2 } from '@lucide/vue';
import ReceiptLink from './ReceiptLink.vue';
import BillPaymentStatus from './BillPaymentStatus.vue';
import { billServices } from '../../data/billServices';
import { formatNumber } from '../../helpers/format';
import { formatBillAmount, formatBillMonth } from '../../helpers/formatBill';
import type { ImportedBill, ImportedBillPayment } from '../../types/ImportedBill';
import { billInputSchema, type Bill, type BillInput } from '../../types/Bill';

const props = defineProps<{ bills: ReadonlyArray<Bill>; imports: ReadonlyArray<ImportedBill>; demo: boolean; cloud: boolean }>();
const emit = defineEmits<{ edit: [bill?: Bill]; import: [input: BillInput]; remove: [id: string]; setPaid: [id: string, paid: boolean] }>();
const error = ref('');
const ordered = computed(() => [...props.bills].sort((a, b) => b.month.localeCompare(a.month)));

const paymentFor = (bill: Bill): ImportedBillPayment | undefined => {
    const source = props.imports.find((item) => item.id === bill.sourceId);
    if (!source || source.meter !== bill.meter || source.month !== bill.month) return;
    if (source.amountKopecks === bill.amountKopecks) return source.payment;
    if (source.payment) return { status: 'review' };
};

const readBillFile = async (event: Event): Promise<void> => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    error.value = '';
    try {
        const bill = billInputSchema.parse(JSON.parse(await file.text()));
        emit('import', bill);
    } catch {
        error.value = 'Не удалось прочитать файл счёта.';
    }
};
</script>

<style scoped>
.bill-header,
.bill-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.import-bill {
    position: relative;
    cursor: pointer;
}

.import-bill input {
    position: absolute;
    inset: 0;
    width: 100%;
    opacity: 0;
    cursor: pointer;
}

.import-bill:focus-within {
    outline: 2px solid var(--mint);
    outline-offset: 3px;
}

.bill-list {
    padding: 0;
    margin: 0;
    list-style: none;
}

.bill {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
    padding: 12px 0;
    border-top: 1px solid var(--edge);
}

.bill > div:first-child {
    flex: 1 1 190px;
}

.bill strong {
    white-space: nowrap;
}
</style>
