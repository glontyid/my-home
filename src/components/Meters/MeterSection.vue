<template>
    <div>
        <div class="segmented meter-switch" aria-label="Счётчик">
            <button
                v-for="meter in meterList"
                :key="meter"
                :class="{ selected: selectedMeter === meter }"
                :aria-pressed="selectedMeter === meter"
                @click="selectedMeter = meter"
            >
                <component :is="meters[meter].icon" :size="16" />
                {{ meters[meter].label }}
            </button>
        </div>
        <section class="card panel monthly-summary">
            <div class="panel-head meter-head">
                <div>
                    <p>Расход за текущий месяц · {{ formatMeterMonth(current.start) }}</p>
                    <h2>{{ current.usage ? (current.usage.estimated ? '≈ ' : '') + formatNumber(current.usage.total, 3) + ' ' + unit : '—' }}</h2>
                    <p v-if="current.usage" class="coverage">
                        Данные с {{ formatDateTime(current.usage.from, props.demo) }} по {{ formatDateTime(current.usage.through, props.demo)
                        }}<span v-if="current.usage.hasGaps"> · есть пропуски</span>
                    </p>
                    <p v-else class="coverage">Пока нет интервала между замерами за этот месяц.</p>
                </div>
                <button v-if="!props.demo" class="btn primary" @click="emit('edit', selectedMeter)"><Plus :size="18" /> Добавить показание</button>
            </div>
        </section>

        <MonthlyMeterChart :key="selectedMeter" class="monthly-history" title="Расход по месяцам" :unit="unit" :months="months" />
        <p v-if="months.some((month) => month.usage?.estimated)" class="coverage chart-note">
            ≈ Часть расхода на границе месяца распределена пропорционально времени.
        </p>

        <MeterReadings
            :meter="selectedMeter"
            :readings="props.readings[selectedMeter]"
            :demo="props.demo"
            @edit="(reading) => emit('edit', selectedMeter, reading)"
            @remove="(id) => emit('remove', selectedMeter, id)"
        />
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Plus } from '@lucide/vue';
import MonthlyMeterChart from './MonthlyMeterChart.vue';
import MeterReadings from './MeterReadings.vue';
import { meterList, meters } from '../../data/meters';
import { formatDateTime, formatNumber } from '../../helpers/format';
import { formatMeterMonth, type MeterMonth } from '../../helpers/monthlyMeterUsage';
import type { Meter, Reading } from '../../types/JournalType';

const props = defineProps<{
    readings: Record<Meter, ReadonlyArray<Reading>>;
    monthlyUsage: Record<Meter, ReadonlyArray<MeterMonth>>;
    demo: boolean;
}>();
const emit = defineEmits<{
    edit: [meter: Meter, reading?: Reading];
    remove: [meter: Meter, id: string];
}>();
const selectedMeter = defineModel<Meter>({ required: true });
const months = computed(() => props.monthlyUsage[selectedMeter.value]);
const current = computed(() => months.value.at(-1)!);
const unit = computed(() => meters[selectedMeter.value].unit);
</script>

<style scoped>
.meter-switch {
    margin-bottom: 12px;
}

.monthly-history {
    margin: 12px 0;
}

.coverage {
    font-size: 0.85rem;
}
.chart-note {
    margin: 0 0 12px;
}
</style>
