<template>
    <section>
        <div v-if="!props.demo" class="card panel experiments-toolbar">
            <p>Новые отметки с обзора относятся к выбранному эксперименту устройства.</p>
            <button class="btn primary" @click="emit('edit')"><Plus :size="18" /> Новый эксперимент</button>
            <label v-for="device in deviceList" :key="device"
                >{{ devices[device] }}
                <select :value="props.data.active[device]" @change="emit('activate', device, ($event.target as HTMLSelectElement).value)">
                    <option value="">Без эксперимента</option>
                    <option v-for="item in expFor(device)" :key="item.id" :value="item.id">{{ item.name }}</option>
                </select>
            </label>
        </div>
        <div v-if="!props.data.experiments.length" class="card empty">
            <FlaskConical :size="28" />
            <h2>Экспериментов пока нет</h2>
            <p>Укажите температуру и скорость насоса, чтобы сравнить настройки.</p>
        </div>
        <div v-else class="experiment-grid">
            <ExperimentCard
                v-for="item in props.data.experiments"
                :key="item.id"
                :experiment="item"
                :summary="comparison.get(item.id)!"
                :demo="props.demo"
                @edit="emit('edit', item)"
            />
        </div>
    </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { FlaskConical, Plus } from '@lucide/vue';
import ExperimentCard from './ExperimentCard.vue';
import { deviceList, devices } from '../../data/devices';
import { calculateCycleStatistics, getCycleIntervals } from '../../helpers/cycleStatistics';
import type { Device, Experiment, Journal } from '../../types/JournalType';

const props = defineProps<{ data: Journal; demo: boolean }>();
const emit = defineEmits<{ edit: [experiment?: Experiment]; activate: [device: Device, id: string] }>();

const comparison = computed(() => {
    const allIntervals = deviceList.flatMap((device) =>
        getCycleIntervals({ events: props.data.events, device, breaks: props.data.measurementBreaks[device] })
    );
    return new Map(
        props.data.experiments.map((experiment) => [
            experiment.id,
            calculateCycleStatistics(allIntervals.filter((interval) => interval.start.experiment === experiment.id)),
        ])
    );
});

const expFor = (device: Device): Experiment[] => {
    return props.data.experiments.filter((item) => item.device === device);
};
</script>
