<template>
    <div>
        <RecentBills
            v-if="!props.demo"
            :bills="props.data.bills"
            :imports="props.imports"
            :loading="props.billsLoading"
            :error="props.billsError"
            @open="emit('openBills', $event)"
        />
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

        <section class="analytics" aria-labelledby="usage-title">
            <div class="section-head">
                <div>
                    <h2 id="usage-title">Расход за текущий месяц</h2>
                    <p>{{ formatMeterMonth(props.currentMonth.gas.start) }}</p>
                </div>
            </div>
            <div class="device-grid">
                <CurrentMeterChart
                    v-for="meter in meterList"
                    :key="meter + props.currentMonth[meter].start"
                    :meter="meter"
                    :usage="props.currentMonth[meter].usage"
                />
            </div>
            <p v-if="meterList.some((meter) => props.currentMonth[meter].usage?.estimated)" class="usage-note">
                ≈ Часть расхода на границе месяца распределена пропорционально времени.
            </p>
        </section>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import DeviceCard from './DeviceCard.vue';
import RecentBills from './RecentBills.vue';
import CurrentMeterChart from '../Meters/CurrentMeterChart.vue';
import { deviceList } from '../../data/devices';
import { meterList } from '../../data/meters';
import { getLatestEvent } from '../../helpers/cycleStatistics';
import { formatMeterMonth, type MeterMonth } from '../../helpers/monthlyMeterUsage';
import type { BillService } from '../../types/Bill';
import type { ImportedBill } from '../../types/ImportedBill';
import type { Device, Journal, Meter } from '../../types/JournalType';

const props = defineProps<{
    data: Journal;
    demo: boolean;
    now: number;
    currentMonth: Record<Meter, MeterMonth>;
    message: string;
    imports: ReadonlyArray<ImportedBill>;
    billsLoading: boolean;
    billsError: string;
}>();
const emit = defineEmits<{
    record: [device: Device, on: boolean];
    openBills: [service: BillService];
}>();

const latestByDevice = computed(() => ({
    gas: getLatestEvent({ events: props.data.events, device: 'gas' }),
    electric: getLatestEvent({ events: props.data.events, device: 'electric' }),
}));
</script>

<style scoped>
.usage-note {
    margin-top: 10px;
    font-size: 0.85rem;
}
</style>
