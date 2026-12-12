<template>
    <section aria-labelledby="analytics-title">
        <div class="section-head">
            <div>
                <h2 id="analytics-title">Статистика циклов</h2>
                <p>По завершённым интервалам за выбранный период</p>
            </div>
            <div class="segmented" aria-label="Устройство">
                <button
                    v-for="device in deviceList"
                    :key="device"
                    :aria-pressed="props.device === device"
                    :class="{ selected: props.device === device }"
                    @click="emit('selectDevice', device)"
                >
                    <component :is="deviceIcons[device]" :size="15" />
                    {{ device === 'gas' ? 'Котёл' : 'Бойлер' }}
                </button>
            </div>
        </div>
        <CycleMetrics :summary="summary" :device="props.device" :gasMonth="props.gasMonth" />
        <CycleChart
            :chart="chart"
            :device="props.device"
            :demo="props.demo"
            :days="props.days"
            :hasIntervals="period.length > 0"
            @selectDays="emit('selectDays', $event)"
        />
    </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import CycleChart from './CycleChart.vue';
import CycleMetrics from './CycleMetrics.vue';
import { deviceList } from '../../data/devices';
import { deviceIcons } from '../../data/deviceIcons';
import { calculateCycleStatistics, getCycleIntervals } from '../../helpers/cycleStatistics';
import { getDailyStatistics, getDayBoundaries } from '../../helpers/dailyStatistics';
import type { MeterUsage } from '../../helpers/monthlyMeterUsage';
import type { Device, Journal } from '../../types/JournalType';

const props = defineProps<{
    data: Journal;
    demo: boolean;
    now: number;
    device: Device;
    days: number;
    gasMonth: MeterUsage | null;
}>();
const emit = defineEmits<{
    selectDevice: [device: Device];
    selectDays: [days: number];
}>();

const events = computed(() => props.data.events.filter((event) => event.device === props.device));
const breaks = computed(() => props.data.measurementBreaks[props.device]);
const deviceIntervals = computed(() => getCycleIntervals({ events: events.value, device: props.device, breaks: breaks.value }));
const today = computed(() => new Date(props.now).setHours(0, 0, 0, 0));
const dates = computed(() => getDayBoundaries({ now: today.value, days: props.days, demo: props.demo }));
const period = computed(() => deviceIntervals.value.filter((item) => item.end.at >= dates.value[0]! && item.end.at < dates.value.at(-1)!));
const summary = computed(() => calculateCycleStatistics(period.value));
const chart = computed(() =>
    getDailyStatistics({ dates: dates.value, period: period.value, events: events.value, breaks: breaks.value, demo: props.demo })
);
</script>
