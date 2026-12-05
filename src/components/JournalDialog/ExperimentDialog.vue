<template>
    <JournalDialog :title="props.experiment ? 'Редактировать эксперимент' : 'Новый эксперимент'" @close="emit('close')">
        <form @submit.prevent="saveExperiment">
            <label>Название <input v-model="experimentForm.name" maxlength="70" required /></label>
            <label
                >Устройство
                <select v-model="experimentForm.device" :disabled="!!experimentForm.id">
                    <option v-for="device in deviceList" :key="device" :value="device">{{ devices[device] }}</option>
                </select>
            </label>
            <div class="form-grid">
                <label>Температура, °C <input v-model="experimentForm.temperature" type="number" step="0.1" /></label>
                <label
                    >Скорость насоса
                    <select v-model="experimentForm.pump">
                        <option v-for="(label, value) in pumpLabels" :key="value" :value="value">{{ label }}</option>
                    </select>
                </label>
            </div>
            <label>Заметка <textarea v-model="experimentForm.note" rows="2"></textarea></label>
            <p v-if="error" class="form-error" role="alert">{{ error }}</p>
            <div class="dialog-actions">
                <button type="button" class="btn secondary" @click="emit('close')">Отмена</button><button class="btn primary">Сохранить</button>
            </div>
        </form>
    </JournalDialog>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import JournalDialog from './JournalDialog.vue';
import { deviceList, devices, pumpLabels } from '../../data/devices';
import type { Device, Experiment } from '../../types/JournalType';

const props = defineProps<{ experiment?: Experiment; device: Device }>();
const emit = defineEmits<{ close: []; save: [experiment: Experiment] }>();

const experimentForm = reactive<Omit<Experiment, 'temperature'> & { temperature: number | '' }>(
    props.experiment
        ? { ...props.experiment, temperature: props.experiment.temperature ?? '' }
        : { id: '', device: props.device, name: '', temperature: '', pump: 'unknown', note: '' }
);
const error = ref('');

const saveExperiment = (): void => {
    const name = experimentForm.name.trim();
    if (!name) {
        error.value = 'Введите название эксперимента.';
        return;
    }
    emit('save', { ...experimentForm, name, temperature: experimentForm.temperature === '' ? null : Number(experimentForm.temperature) });
    emit('close');
};
</script>
