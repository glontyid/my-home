<template>
    <div>
        <div class="segmented bill-tabs" role="group" aria-label="Категории счетов">
            <button
                v-for="category in categories"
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
            :imports="imports"
            :demo="props.demo"
            :cloud="props.cloud"
            @edit="(bill) => emit('edit', bill, service)"
            @import="(input) => emit('import', input)"
            @remove="(id) => emit('remove', id)"
            @setPaid="(id, paid) => emit('setPaid', id, paid)"
        />
        <ImportedBills
            v-if="props.cloud && !props.demo"
            :bills="bills"
            :service="service"
            @loaded="imports = $event"
            @review="(draft, existing) => emit('review', draft, existing)"
        />
    </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import BillSection from './BillSection.vue';
import ImportedBills from './ImportedBills.vue';
import { billServices } from '../../data/billServices';
import type { Bill, BillInput, BillService } from '../../types/Bill';
import type { ImportedBill } from '../../types/ImportedBill';

const props = defineProps<{ bills: ReadonlyArray<Bill>; demo: boolean; cloud: boolean }>();
const emit = defineEmits<{
    edit: [bill: Bill | undefined, service: BillService];
    import: [input: BillInput];
    remove: [id: string];
    setPaid: [id: string, paid: boolean];
    review: [draft: ImportedBill, existing?: Bill];
}>();
const categories = ['housing', 'gas', 'electricity'] as const satisfies readonly BillService[];
const service = ref<BillService>(categories[0]);
const imports = ref<ReadonlyArray<ImportedBill>>([]);
const bills = computed(() => props.bills.filter((bill) => bill.meter === service.value));
</script>

<style scoped>
.bill-tabs {
    width: fit-content;
    max-width: 100%;
    margin-bottom: 12px;
}
</style>
