<template>
    <span
        class="payment-status"
        :class="{ paid: props.paid || props.payment?.status === 'paid', review: !props.paid && props.payment?.status === 'review' }"
    >
        <CircleCheck v-if="props.paid || props.payment?.status === 'paid'" :size="15" />
        {{ label }}
    </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck } from '@lucide/vue';
import type { ImportedBillPayment } from '../../types/ImportedBill';

const props = defineProps<{ paid?: boolean; payment?: ImportedBillPayment }>();
const paymentDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });

const label = computed(() => {
    if (props.payment?.status === 'paid') return `Оплачен · ${paymentDate.format(props.payment.at)}`;
    if (props.paid) return 'Оплачен';
    return props.payment?.status === 'review' ? 'Платёж найден, нужно сверить' : 'Оплата не подтверждена';
});
</script>

<style scoped>
.payment-status {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-top: 4px;
    font-size: 0.85rem;
}
.paid {
    color: var(--mint);
}
.review {
    color: var(--orange);
}
</style>
