<template>
    <JournalDialog :title="props.reading ? 'Редактировать показание' : 'Добавить показание'" @close="emit('close')">
        <form @submit.prevent="saveReading">
            <label
                >Показание, {{ meter.unit }} <input v-model="readingForm.value" type="number" inputmode="decimal" min="0" step="0.001" required
            /></label>
            <label>Дата и время <input v-model="readingForm.at" type="datetime-local" step="1" required /></label>
            <p v-if="error" class="form-error" role="alert">{{ error }}</p>
            <div class="dialog-actions">
                <button type="button" class="btn secondary" @click="emit('close')">Отмена</button><button class="btn primary">Сохранить</button>
            </div>
        </form>
    </JournalDialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import JournalDialog from './JournalDialog.vue';
import { meters } from '../../data/meters';
import { localInput, parsePastTime } from '../../helpers/time';
import type { Meter, Reading } from '../../types/JournalType';

const props = defineProps<{ meter: Meter; reading?: Reading; save: (arg: { meter: Meter; reading: Reading }) => string | undefined }>();
const emit = defineEmits<{ close: [] }>();
const readingForm = reactive({ id: props.reading?.id ?? '', at: localInput(props.reading?.at ?? Date.now()), value: props.reading?.value ?? '' });
const error = ref<string>();
const meter = computed(() => meters[props.meter]);

const saveReading = (): void => {
    const at = parsePastTime(readingForm.at);
    if (at === null) {
        error.value = 'Укажите дату и время в прошлом или сейчас.';
        return;
    }
    const value = Number(readingForm.value);
    if (readingForm.value === '' || !Number.isFinite(value) || value < 0) {
        error.value = `Введите показание счётчика в ${meter.value.unit}.`;
        return;
    }
    error.value = props.save({ meter: props.meter, reading: { id: readingForm.id, at, value } });
    if (error.value === undefined) {
        emit('close');
    }
};
</script>
