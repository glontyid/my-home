<template>
    <div>
        <section class="device-grid" aria-label="Устройства">
            <DeviceCard
                v-for="device in deviceList"
                :key="device"
                :device="device"
                :latest="latestByDevice[device]"
                :experiment="props.data.experiments.find((item) => item.id === props.data.active[device])"
                :now="props.now"
                :demo="props.demo"
                @record="emit('record', device, $event)"
            />
        </section>
        <p v-if="props.message" class="feedback" role="status">{{ props.message }}</p>

        <section class="analytics" aria-labelledby="analytics-title">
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
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import CycleChart from './CycleChart.vue';
import CycleMetrics from './CycleMetrics.vue';
import DeviceCard from './DeviceCard.vue';
import { deviceList } from '../../data/devices';
import { deviceIcons } from '../../data/deviceIcons';
import { calculateCycleStatistics, getCycleIntervals, getLatestEvent } from '../../helpers/cycleStatistics';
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
    message: string;
}>();
const emit = defineEmits<{
    record: [device: Device, on: boolean];
    selectDevice: [device: Device];
    selectDays: [days: number];
}>();

const latestByDevice = computed(() => ({
    gas: getLatestEvent({ events: props.data.events, device: 'gas' }),
    electric: getLatestEvent({ events: props.data.events, device: 'electric' }),
}));
const events = computed(() => props.data.events.filter((event) => event.device === props.device));
const deviceIntervals = computed(() => getCycleIntervals({ events: events.value, device: props.device }));
const today = computed(() => new Date(props.now).setHours(0, 0, 0, 0));
const dates = computed(() => getDayBoundaries({ now: today.value, days: props.days, demo: props.demo }));
const period = computed(() => deviceIntervals.value.filter((item) => item.end.at >= dates.value[0]! && item.end.at < dates.value.at(-1)!));
const summary = computed(() => calculateCycleStatistics(period.value));
const chart = computed(() => getDailyStatistics({ dates: dates.value, period: period.value, events: events.value, demo: props.demo }));
</script>
