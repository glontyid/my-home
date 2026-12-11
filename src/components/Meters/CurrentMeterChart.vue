<template>
    <section class="card panel current-meter" :aria-label="meter.label" :class="meter.color">
        <h3><component :is="meter.icon" :size="17" /> {{ meter.label }}</h3>
        <template v-if="props.usage">
            <p class="meter-total">{{ formatTotal(props.usage.total) }}</p>
            <p class="chart-date">
                С {{ formatDay(props.usage.from) }} по {{ formatDay(props.usage.through) }}<span v-if="props.usage.hasGaps"> · есть пропуски</span>
            </p>
            <div class="meter-plot" :style="{ '--days': lastDay }">
                <button
                    v-for="point in points"
                    :key="point.at"
                    type="button"
                    class="meter-bar"
                    :aria-label="describe(point)"
                    :aria-pressed="point.at === selectedPoint?.at"
                    :title="describe(point)"
                    :style="{ gridColumn: dayOfMonth(point.at) }"
                    @click="activePoint = point.at"
                >
                    <span class="meter-fill" :style="{ height: (point.total / scale) * 100 + '%' }"></span>
                </button>
            </div>
            <div class="plot-labels" aria-hidden="true">
                <span>1</span>
                <span v-if="lastDay > 1">{{ lastDay }}</span>
            </div>
            <p v-if="selectedPoint" class="selected-point" aria-live="polite">{{ describe(selectedPoint) }}</p>
        </template>
        <p v-else class="chart-date">Пока недостаточно замеров для расчёта.</p>
    </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { meters } from '../../data/meters';
import { formatNumber } from '../../helpers/format';
import type { MeterUsage, MeterUsagePoint } from '../../helpers/monthlyMeterUsage';
import type { Meter } from '../../types/JournalType';

const props = defineProps<{ meter: Meter; usage: MeterUsage | null }>();
const meter = computed(() => meters[props.meter]);
const activePoint = ref<number>();
const dayFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const dayOfMonth = (at: number): number => new Date(at).getDate();
const formatDay = (at: number): string => dayFormatter.format(at);

const points = computed(() => {
    const byDay = new Map<number, MeterUsagePoint>();
    for (const point of props.usage?.points ?? []) {
        byDay.set(dayOfMonth(point.at), point);
    }
    return [...byDay.values()];
});
const lastDay = computed(() => dayOfMonth(props.usage?.through ?? 0));
const scale = computed(() => props.usage?.total || 1);
const selectedPoint = computed(() => points.value.find((point) => point.at === activePoint.value) ?? points.value.at(-1));

const formatTotal = (total: number): string => {
    return `${props.usage?.estimated ? '≈ ' : ''}${formatNumber(total, 3)} ${meter.value.unit}`;
};
const describe = (point: MeterUsagePoint): string => `${formatDay(point.at)} · ${formatTotal(point.total)}`;
</script>

<style scoped>
.current-meter {
    min-width: 0;
    --meter-color: var(--mint);
}

.current-meter.gas {
    --meter-color: var(--orange);
}

.current-meter h3 {
    display: flex;
    align-items: center;
    gap: 7px;
}

.current-meter h3 svg {
    color: var(--meter-color);
}

.meter-total {
    margin-top: 6px;
    color: inherit;
    font-weight: 700;
    font-size: 1.65rem;
}

.chart-date,
.plot-labels,
.selected-point {
    font-size: 0.82rem;
}

.chart-date {
    margin-top: 4px;
}

.meter-plot {
    display: grid;
    grid-template-columns: repeat(var(--days), minmax(0, 1fr));
    grid-template-rows: 100px;
    margin-top: 14px;
    border-bottom: 1px solid var(--edge);
    background: linear-gradient(var(--edge), var(--edge)) center / 100% 1px no-repeat;
}

.meter-bar {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    min-width: 0;
    padding: 0 1px;
    border: 0;
    background: transparent;
}

.meter-fill {
    width: 100%;
    max-width: 26px;
    min-height: 3px;
    border-radius: 4px 4px 0 0;
    background: var(--meter-color);
    opacity: 0.65;
}

.meter-bar[aria-pressed='true'] .meter-fill,
.meter-bar:hover .meter-fill {
    opacity: 1;
}

.plot-labels {
    display: flex;
    justify-content: space-between;
    margin-top: 3px;
    color: var(--muted);
}

.selected-point {
    margin-top: 6px;
}
</style>
