<template>
    <section class="card panel month-chart" :aria-label="props.title">
        <h3>{{ props.title }}</h3>
        <p class="chart-unit">{{ props.unit }}</p>
        <template v-if="hasUsage">
            <div class="chart-plot">
                <div class="chart-axis" aria-hidden="true">
                    <span>{{ formatNumber(peak, 3) }}</span
                    ><span>0</span>
                </div>
                <div class="chart-grid">
                    <div v-for="month in props.months" :key="month.start" class="month-column">
                        <button
                            v-if="month.usage"
                            type="button"
                            class="month-bar"
                            :aria-label="describe(month)"
                            :aria-pressed="activeMonth === month.start"
                            :title="describe(month)"
                            @click="activeMonth = month.start"
                        >
                            <span
                                class="bar-fill"
                                :class="{ estimated: month.usage.estimated }"
                                :style="{ height: (month.usage[props.metric] / maxValue) * 100 + '%' }"
                            ></span>
                        </button>
                        <span v-else class="month-missing" aria-label="Нет данных">—</span>
                        <span class="month-label">{{ formatShortMeterMonth(month.start) }}</span>
                    </div>
                </div>
            </div>
            <p v-if="selectedMonth?.usage" class="chart-value" aria-live="polite">{{ describe(selectedMonth) }}</p>
        </template>
        <p v-else class="chart-no-data">Пока недостаточно замеров для графика.</p>
    </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { formatNumber } from '../../helpers/format';
import { formatMeterMonth, formatShortMeterMonth, type MeterMonth } from '../../helpers/monthlyMeterUsage';

const props = defineProps<{
    title: string;
    unit: string;
    months: ReadonlyArray<MeterMonth>;
    metric: 'total' | 'dailyAverage';
}>();

const activeMonth = ref<number>();
const hasUsage = computed(() => props.months.some((month) => month.usage !== null));
const peak = computed(() => Math.max(...props.months.map((month) => month.usage?.[props.metric] ?? 0)));
const maxValue = computed(() => peak.value || 1);
const selectedMonth = computed(
    () => props.months.find((month) => month.start === activeMonth.value && month.usage) ?? props.months.filter((month) => month.usage).at(-1)
);

const describe = (month: MeterMonth): string => {
    const usage = month.usage;
    if (!usage) return formatMeterMonth(month.start);
    const value = formatNumber(usage[props.metric], 3);
    return `${formatMeterMonth(month.start)} · ${usage.estimated ? '≈ ' : ''}${value} ${props.unit}`;
};
</script>

<style scoped>
.month-chart {
    min-width: 0;
}
.chart-unit,
.month-label,
.chart-value {
    font-size: 0.82rem;
}
.chart-plot {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 7px;
    margin-top: 12px;
}
.chart-axis {
    display: flex;
    height: 100px;
    flex-direction: column;
    justify-content: space-between;
    color: var(--muted);
    font-size: 0.75rem;
    text-align: right;
}
.chart-grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 5px;
}
.month-column {
    display: grid;
    grid-template-rows: 100px auto;
    text-align: center;
    min-width: 0;
}
.month-bar,
.month-missing {
    width: 100%;
    max-width: 55px;
    align-self: stretch;
    justify-self: center;
    border-bottom: 1px solid var(--edge);
}
.month-bar {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 0 4px;
    border: 0;
    border-bottom: 1px solid var(--edge);
    background: transparent;
}
.bar-fill {
    width: 100%;
    min-height: 3px;
    border-radius: 5px 5px 0 0;
    background: var(--mint);
}
.bar-fill.estimated {
    background: repeating-linear-gradient(135deg, var(--mint) 0 4px, #2f786a 4px 8px);
}
.month-bar[aria-pressed='true'] .bar-fill {
    filter: brightness(1.25);
}
.month-missing {
    display: grid;
    align-items: end;
    color: var(--muted);
}
.month-label {
    padding-top: 4px;
    color: var(--muted);
    white-space: nowrap;
}
.chart-value,
.chart-no-data {
    margin-top: 10px;
}
@media (max-width: 400px) {
    .month-label {
        font-size: 0.7rem;
    }
    .month-bar {
        padding-inline: 3px;
    }
}
</style>
