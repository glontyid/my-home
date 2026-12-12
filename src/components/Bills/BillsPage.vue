<template>
    <div>
        <div class="segmented bill-tabs" role="group" aria-label="Категории счетов">
            <button
                v-for="category in billServiceList"
                :key="category"
                type="button"
                :aria-pressed="service === category"
                :class="{ selected: service === category }"
                @click="service = category"
            >
                {{ billServices[category].label }}
            </button>
        </div>
        <BillSection
            :bills="bills"
            :imports="props.mail.items.value"
            :demo="props.demo"
            :cloud="props.cloud"
            @edit="(bill) => emit('edit', bill, service)"
            @import="(input) => emit('import', input)"
            @remove="(id) => emit('remove', id)"
            @setPaid="(id, paid) => emit('setPaid', id, paid)"
        />
        <ImportedBills
            v-if="props.cloud && !props.demo"
            :bills="props.bills"
            :service="service"
            :mail="props.mail"
            @review="(draft, existing) => emit('review', draft, existing)"
        />
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import BillSection from './BillSection.vue';
import ImportedBills from './ImportedBills.vue';
import type { BillImports } from '../../composables/useBillImports';
import { billServiceList, billServices } from '../../data/billServices';
import type { Bill, BillInput, BillService } from '../../types/Bill';
import type { ImportedBill } from '../../types/ImportedBill';

const props = defineProps<{ bills: ReadonlyArray<Bill>; demo: boolean; cloud: boolean; mail: BillImports }>();
const emit = defineEmits<{
    edit: [bill: Bill | undefined, service: BillService];
    import: [input: BillInput];
    remove: [id: string];
    setPaid: [id: string, paid: boolean];
    review: [draft: ImportedBill, existing?: Bill];
}>();
const service = defineModel<BillService>({ required: true });
const bills = computed(() => props.bills.filter((bill) => bill.meter === service.value));
</script>

<style scoped>
.bill-tabs {
    width: fit-content;
    max-width: 100%;
    margin-bottom: 12px;
}
</style>
