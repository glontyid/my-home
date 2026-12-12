<template>
    <section class="recent-bills" aria-labelledby="recent-bills-title">
        <div class="section-head">
            <h2 id="recent-bills-title">Последние счета</h2>
        </div>
        <p v-if="props.error" class="form-error" role="status">{{ props.error }}</p>
        <div class="recent-bill-grid">
            <button v-for="item in latest" :key="item.service" class="card panel recent-bill" type="button" @click="emit('open', item.service)">
                <span class="recent-bill-copy">
                    <span class="recent-bill-name">{{ billServices[item.service].label }}</span>
                    <span v-if="item.bill" class="recent-bill-month">{{
                        item.bill.month ? formatBillMonth(item.bill.month) : 'Месяц нужно уточнить'
                    }}</span>
                    <span v-if="item.draft" class="recent-bill-month">Черновик из Gmail</span>
                    <span v-else-if="item.newVersion" class="recent-bill-month">Новая версия из Gmail</span>
                </span>
                <span v-if="item.bill" class="recent-bill-summary">
                    <span class="recent-bill-amount">
                        {{ item.bill.amountKopecks === null ? 'Сумму нужно уточнить' : formatBillAmount(item.bill.amountKopecks) }}
                    </span>
                    <span v-if="props.loading && !item.payment && !item.paid" class="recent-bill-month">Проверяем оплату…</span>
                    <BillPaymentStatus v-else :paid="item.paid" :payment="item.payment" />
                </span>
                <span v-else class="recent-bill-month">{{ props.loading ? 'Загружаем счета…' : 'Счетов пока нет' }}</span>
                <ChevronRight class="recent-bill-arrow" :size="17" />
            </button>
        </div>
    </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ChevronRight } from '@lucide/vue';
import BillPaymentStatus from '../Bills/BillPaymentStatus.vue';
import { billServiceList, billServices } from '../../data/billServices';
import { getBillPayment, isSavedBill } from '../../helpers/billPayment';
import { formatBillAmount, formatBillMonth } from '../../helpers/formatBill';
import type { Bill, BillService } from '../../types/Bill';
import type { ImportedBill } from '../../types/ImportedBill';

const props = defineProps<{ bills: ReadonlyArray<Bill>; imports: ReadonlyArray<ImportedBill>; loading: boolean; error: string }>();
const emit = defineEmits<{ open: [service: BillService] }>();

const latest = computed(() => {
    const outstanding = props.imports.filter((draft) => !isSavedBill(draft, props.bills));
    return billServiceList.map((service) => {
        const saved = props.bills.filter((bill) => bill.meter === service).sort((a, b) => b.month.localeCompare(a.month))[0];
        const drafts = outstanding.filter((draft) => draft.meter === service).sort((a, b) => (b.month ?? '').localeCompare(a.month ?? ''));
        const draft = drafts[0];
        if (draft && (!saved || (draft.month && draft.month > saved.month))) {
            return { service, bill: draft, draft: true, payment: draft.payment, paid: false, newVersion: false };
        }
        return {
            service,
            bill: saved,
            draft: false,
            payment: saved ? getBillPayment(saved, props.imports) : undefined,
            paid: saved?.paid,
            newVersion: !!saved && drafts.some((draft) => draft.month === saved.month),
        };
    });
});
</script>

<style scoped>
.recent-bills {
    margin-bottom: 20px;
}
.recent-bill-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
}
.recent-bill {
    position: relative;
    display: grid;
    align-content: start;
    gap: 8px;
    padding-right: 32px;
    min-width: 0;
    color: inherit;
    text-align: left;
}
.recent-bill:hover {
    border-color: var(--muted);
}
.recent-bill-copy,
.recent-bill-summary {
    display: grid;
    gap: 3px;
}
.recent-bill-name {
    font-weight: 650;
}
.recent-bill-arrow {
    position: absolute;
    top: 16px;
    right: 12px;
}
.recent-bill-arrow,
.recent-bill-month {
    color: var(--muted);
}
.recent-bill-month {
    font-size: 0.83rem;
}
.recent-bill-amount {
    font-size: 1.18rem;
    font-weight: 700;
}
@media (max-width: 650px) {
    .recent-bill-grid {
        grid-template-columns: 1fr;
        gap: 8px;
    }
    .recent-bill {
        grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr);
        align-items: center;
        column-gap: 10px;
    }
    .recent-bill-arrow {
        top: 50%;
        transform: translateY(-50%);
    }
}
</style>
