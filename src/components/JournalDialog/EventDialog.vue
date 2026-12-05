<template>
    <JournalDialog :title="props.event ? 'Редактировать событие' : 'Добавить событие'" @close="emit('close')">
        <form @submit.prevent="saveEvent">
            <div class="form-grid">
                <label
                    >Устройство
                    <select v-model="eventForm.device" @change="eventForm.experiment = props.active[eventForm.device]">
                        <option v-for="device in deviceList" :key="device" :value="device">{{ devices[device] }}</option>
                    </select>
                </label>
                <label
                    >Событие
                    <select v-model="eventForm.on">
                        <option :value="true">Включение</option>
                        <option :value="false">Выключение</option>
                    </select>
                </label>
            </div>
            <label>Дата и время <input v-model="eventForm.at" type="datetime-local" step="1" required /></label>
            <label
                >Эксперимент
                <select v-model="eventForm.experiment">
                    <option value="">Без эксперимента</option>
                    <option v-for="item in expFor(eventForm.device)" :key="item.id" :value="item.id">{{ item.name }}</option>
                </select>
            </label>
            <label class="checkbox"><input v-model="eventForm.forced" type="checkbox" /> Ручное срабатывание</label>
            <label>Заметка <textarea v-model="eventForm.note" rows="2"></textarea></label>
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
import { deviceList, devices } from '../../data/devices';
import { localInput, parsePastTime } from '../../helpers/time';
import type { Device, Experiment, JournalEvent } from '../../types/JournalType';

const props = defineProps<{
    event?: JournalEvent;
    device: Device;
    active: Record<Device, string>;
    experiments: Experiment[];
    save: (event: JournalEvent) => string | undefined;
}>();
const emit = defineEmits<{ close: [] }>();
const eventForm = reactive(
    props.event
        ? { ...props.event, at: localInput(props.event.at) }
        : {
              id: '',
              device: props.device,
              on: true,
              at: localInput(Date.now()),
              experiment: props.active[props.device],
              note: '',
              forced: false,
          }
);
const error = ref<string>();

const expFor = (device: Device): Experiment[] => {
    return props.experiments.filter((item) => item.device === device);
};

const saveEvent = (): void => {
    const at = parsePastTime(eventForm.at);
    if (at === null) {
        error.value = 'Укажите дату и время в прошлом или сейчас.';
        return;
    }
    error.value = props.save({ ...eventForm, at });
    if (error.value === undefined) {
        emit('close');
    }
};
</script>
