<template>
    <JournalDialog :title="title" @close="emit('close')">
        <form @submit.prevent="submit">
            <label>
                Услуга
                <select v-model="form.meter">
                    <option v-for="meter in billServiceList" :key="meter" :value="meter">{{ billServices[meter].label }}</option>
                </select>
            </label>
            <label
                >Расчётный месяц <input v-model="form.month" type="month" placeholder="ГГГГ-ММ" pattern="[0-9]{4}-(0[1-9]|1[0-2])" required
            /></label>
            <label>К оплате, ₽ <input v-model="form.amount" type="number" step="0.01" inputmode="decimal" required /></label>
            <label v-if="billServices[form.meter].unit">
                Расход, {{ billServices[form.meter].unit }}
                <input v-model="form.usage" type="number" step="any" min="0" inputmode="decimal" />
            </label>
            <p v-if="error" class="form-error" role="alert">{{ error }}</p>
            <div class="dialog-actions">
                <button type="button" class="btn secondary" @click="emit('close')">Отмена</button>
                <button class="btn primary">Сохранить</button>
            </div>
        </form>
    </JournalDialog>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import JournalDialog from '../JournalDialog/JournalDialog.vue';
import { billServiceList, billServices } from '../../data/billServices';
import type { ImportedBill } from '../../types/ImportedBill';
import type { Bill, BillInput, BillService } from '../../types/Bill';

const props = defineProps<{
    bill?: Bill;
    input?: BillInput;
    draft?: ImportedBill;
    service?: BillService;
    save: (bill: Bill) => string | undefined;
}>();
const emit = defineEmits<{ close: [] }>();
const initial = props.draft ?? props.bill ?? props.input;
const title = props.draft || props.input ? 'Проверить счёт перед сохранением' : props.bill ? 'Редактировать счёт' : 'Добавить счёт';
const initialAmount = initial?.amountKopecks ?? props.bill?.amountKopecks;
const form = reactive({
    meter: initial?.meter ?? props.service ?? 'electricity',
    month: initial?.month ?? '',
    amount: initialAmount === undefined ? '' : initialAmount / 100,
    usage: initial?.usage ?? props.bill?.usage ?? '',
});
const error = ref<string>();

const submit = (): void => {
    if (form.amount === '') return;
    error.value = props.save({
        id: props.bill?.id ?? '',
        sourceId: props.draft?.id ?? props.bill?.sourceId,
        meter: form.meter,
        month: form.month,
        amountKopecks: Math.round(Number(form.amount) * 100),
        usage: form.meter === 'housing' || form.usage === '' ? null : Number(form.usage),
    });
    if (error.value === undefined) emit('close');
};
</script>
