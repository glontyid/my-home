<template>
    <JournalDialog :title="title" @close="emit('close')">
        <form @submit.prevent="submit">
            <label>
                Услуга
                <select v-model="form.meter">
                    <option v-for="meter in meterList" :key="meter" :value="meter">{{ meters[meter].label }}</option>
                </select>
            </label>
            <label
                >Расчётный месяц <input v-model="form.month" type="month" placeholder="ГГГГ-ММ" pattern="[0-9]{4}-(0[1-9]|1[0-2])" required
            /></label>
            <label>К оплате, ₽ <input v-model="form.amount" type="number" step="0.01" inputmode="decimal" required /></label>
            <label>
                Расход, {{ meters[form.meter].unit }}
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
import { meterList, meters } from '../../data/meters';
import type { Bill, BillInput } from '../../types/Bill';

const props = defineProps<{ bill?: Bill; input?: BillInput; save: (bill: Bill) => string | undefined }>();
const emit = defineEmits<{ close: [] }>();
const initial = props.bill ?? props.input;
const title = props.bill ? 'Редактировать счёт' : props.input ? 'Проверить счёт перед сохранением' : 'Добавить счёт';
const form = reactive({
    meter: initial?.meter ?? 'electricity',
    month: initial?.month ?? '',
    amount: initial ? initial.amountKopecks / 100 : '',
    usage: initial?.usage ?? '',
});
const error = ref<string>();

const submit = (): void => {
    if (form.amount === '') return;
    error.value = props.save({
        id: props.bill?.id ?? '',
        meter: form.meter,
        month: form.month,
        amountKopecks: Math.round(Number(form.amount) * 100),
        usage: form.usage === '' ? null : Number(form.usage),
    });
    if (error.value === undefined) emit('close');
};
</script>
