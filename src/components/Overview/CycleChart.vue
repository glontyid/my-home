<template>
    <article class="card chart-card">
        <div class="chart-head">
            <div>
                <h3><BarChart3 :size="20" /> {{ chartMode === 'duration' ? 'Нагрев и простой' : 'Включения по дням' }}</h3>
                <p>{{ chartMode === 'duration' ? 'По дате окончания интервала' : 'По времени отметки' }}</p>
            </div>
            <div class="segmented range" aria-label="Период">
                <button
                    v-for="day in [7, 14, 30]"
                    :key="day"
                    :aria-pressed="props.days === day"
                    :class="{ selected: props.days === day }"
                    @click="emit('selectDays', day)"
                >
                    {{ day }} дн.
                </button>
            </div>
        </div>
        <div class="chart-options">
            <div class="segmented" aria-label="График">
                <button :aria-pressed="chartMode === 'duration'" :class="{ selected: chartMode === 'duration' }" @click="chartMode = 'duration'">
                    Длительность
                </button>
                <button :aria-pressed="chartMode === 'starts'" :class="{ selected: chartMode === 'starts' }" @click="chartMode = 'starts'">
                    Включения
                </button>
            </div>
            <div v-if="chartMode === 'duration'" class="legend">
                <span><i class="heat"></i> Нагрев</span><span><i class="idle"></i> Простой</span>
            </div>
        </div>
        <div class="plot">
            <div class="y-axis" aria-hidden="true">
                <span>{{ formatNumber(chartMax, 1) }}{{ chartMode === 'duration' ? ' мин' : '' }}</span
                ><span>{{ formatNumber(chartMax / 2, 1) }}</span
                ><span>0</span>
            </div>
            <div class="plot-inner">
                <div v-if="!hasChartData" class="chart-empty">
                    {{ chartMode === 'duration' ? 'Пока нет завершённых интервалов' : 'Пока нет отметок о включении' }}
                </div>
                <div class="bars" :style="{ '--columns': props.days }">
                    <div v-for="(day, index) in props.chart" :key="day.date" class="column">
                        <button
                            v-if="chartMode === 'duration' ? day.heat || day.idle : day.starts"
                            class="stack"
                            :aria-label="chartLabel(day)"
                            :title="chartLabel(day)"
                            :aria-pressed="highlightedDay === day.date"
                            @click="highlightedDay = highlightedDay === day.date ? null : day.date"
                        >
                            <template v-if="chartMode === 'duration'">
                                <span v-if="day.idle" class="idle" :style="{ height: (day.idle / 60000 / chartMax) * 100 + '%' }"></span>
                                <span v-if="day.heat" class="heat" :style="{ height: (day.heat / 60000 / chartMax) * 100 + '%' }"></span>
                            </template>
                            <span v-else class="heat" :style="{ height: (day.starts / chartMax) * 100 + '%' }"></span>
                        </button>
                        <span v-if="props.days === 7 || index % (props.days === 14 ? 3 : 7) === 0" class="x-label">{{ day.label }}</span>
                    </div>
                </div>
            </div>
        </div>
        <p v-if="detail" class="chart-detail" role="status">{{ chartLabel(detail) }}</p>
    </article>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { BarChart3 } from '@lucide/vue';
import type { Device } from '../../types/JournalType';
import type { ChartDay } from '../../helpers/dailyStatistics';
import { formatDuration, formatNumber } from '../../helpers/format';

const props = defineProps<{
    chart: ChartDay[];
    days: number;
    device: Device;
    demo: boolean;
    hasIntervals: boolean;
}>();

const emit = defineEmits<{ selectDays: [days: number] }>();
const chartMode = ref<'duration' | 'starts'>('duration');
const highlightedDay = ref<number | null>(null);
const detail = computed(() => props.chart.find((day) => day.date === highlightedDay.value));

const chartMax = computed(() => {
    if (chartMode.value === 'starts') {
        return Math.max(2, ...props.chart.map((day) => day.starts));
    }
    const maxMinutes = Math.max(...props.chart.map((day) => (day.heat + day.idle) / 60000));
    if (!maxMinutes) {
        return 60;
    }
    const step = 10 ** Math.floor(Math.log10(maxMinutes));
    return Math.ceil(maxMinutes / (step / 2)) * (step / 2);
});

const hasChartData = computed(() => (chartMode.value === 'duration' ? props.hasIntervals : props.chart.some((day) => day.starts > 0)));

const chartLabel = (day: ChartDay): string => {
    return chartMode.value === 'duration'
        ? day.label + ' · нагрев ' + formatDuration(day.heat) + ' · простой ' + formatDuration(day.idle)
        : day.label + ' · включений ' + day.starts;
};

watch([chartMode, () => props.days, () => props.device, () => props.demo], () => {
    highlightedDay.value = null;
});
</script>
