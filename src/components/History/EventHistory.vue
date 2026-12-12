<template>
    <section class="card panel">
        <div class="panel-head">
            <label
                >Устройство
                <select v-model="historyDevice">
                    <option value="all">Все устройства</option>
                    <option v-for="device in deviceList" :key="device" :value="device">{{ devices[device] }}</option>
                </select>
            </label>
            <button v-if="!props.demo" class="btn primary" @click="emit('edit')"><Plus :size="18" /> Добавить событие</button>
        </div>
        <div v-if="!history.length" class="empty">
            <History :size="28" />
            <h2>История пуста</h2>
            <p>Запишите событие сейчас или добавьте его задним числом.</p>
        </div>
        <ul v-else class="rows">
            <li v-for="event in history" :key="event.id">
                <span class="device-icon" :class="event.device"><component :is="deviceIcons[event.device]" :size="20" /></span>
                <div class="row-main">
                    <strong
                        >{{ eventLabel(event) }} <small> · {{ devices[event.device] }}</small></strong
                    >
                    <p>{{ formatDateTime(event.at, props.demo) }} · {{ experimentName(event.experiment) }}</p>
                    <p v-if="event.forced || event.note">
                        {{ event.forced ? 'Ручное срабатывание' : '' }}{{ event.forced && event.note ? ' · ' : '' }}{{ event.note }}
                    </p>
                </div>
                <span v-if="intervalByEvent.has(event.id)" class="tag interval"
                    >{{ event.on ? 'Простой' : 'Нагрев' }} · {{ formatDuration(intervalByEvent.get(event.id)!.ms) }}</span
                >
                <div v-if="!props.demo" class="row-actions">
                    <button class="icon-btn" aria-label="Редактировать событие" @click="emit('edit', event)"><Pencil :size="17" /></button>
                    <button class="icon-btn" aria-label="Удалить событие" @click="emit('remove', event.id)"><Trash2 :size="17" /></button>
                </div>
            </li>
        </ul>
    </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { History, Pencil, Plus, Trash2 } from '@lucide/vue';
import { deviceList, devices } from '../../data/devices';
import { deviceIcons } from '../../data/deviceIcons';
import { getCycleIntervals, isMeasurementResumed } from '../../helpers/cycleStatistics';
import { formatDuration, formatDateTime } from '../../helpers/format';
import { chronological } from '../../helpers/time';
import type { Device, Journal, JournalEvent } from '../../types/JournalType';

const props = defineProps<{ data: Journal; demo: boolean }>();
const emit = defineEmits<{ edit: [event?: JournalEvent]; remove: [id: string] }>();
const historyDevice = defineModel<Device | 'all'>({ required: true });
const history = computed(() =>
    chronological(props.data.events.filter((event) => historyDevice.value === 'all' || event.device === historyDevice.value)).reverse()
);
const intervalByEvent = computed(
    () =>
        new Map(
            deviceList.flatMap((device) =>
                getCycleIntervals({ events: props.data.events, device, breaks: props.data.measurementBreaks[device] }).map(
                    (interval) => [interval.end.id, interval] as const
                )
            )
        )
);

const eventLabel = (event: JournalEvent): string => {
    if (isMeasurementResumed(event, props.data.measurementBreaks[event.device])) {
        return event.on ? 'Начало замера · включён' : 'Начало замера · выключен';
    }
    return event.on ? 'Включение' : 'Выключение';
};

const experimentName = (id: string): string => {
    return props.data.experiments.find((item) => item.id === id)?.name ?? 'Без эксперимента';
};
</script>
