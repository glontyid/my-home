<template>
    <div class="metrics">
        <div class="card metric">
            <span><Timer :size="17" /> Средний нагрев</span
            ><strong>{{ props.summary.avgHeat === null ? '—' : formatDuration(props.summary.avgHeat) }}</strong
            ><small>Интервалов · {{ props.summary.heatingCount }}</small>
        </div>
        <div class="card metric">
            <span><Clock3 :size="17" /> Средний простой</span
            ><strong>{{ props.summary.avgIdle === null ? '—' : formatDuration(props.summary.avgIdle) }}</strong
            ><small>Интервалов · {{ props.summary.idleCount }}</small>
        </div>
        <div class="card metric">
            <span><Activity :size="17" /> Циклов в час</span
            ><strong>{{ props.summary.perHour === null ? '—' : formatNumber(props.summary.perHour, 1) }}</strong
            ><small>Полных циклов · {{ props.summary.completed }}</small>
        </div>
        <div class="card metric">
            <span
                ><component :is="props.device === 'electric' ? Zap : Gauge" :size="17" />
                {{ props.device === 'electric' ? 'Энергия ТЭНа' : 'Газ по счётчику' }}</span
            >
            <strong>{{
                props.device === 'electric'
                    ? props.summary.heatingCount
                        ? formatEnergy(props.summary.heat) + ' кВт⋅ч'
                        : '—'
                    : props.gasMonth === null
                      ? '—'
                      : (props.gasMonth.estimated ? '≈ ' : '') + formatNumber(props.gasMonth.total, 3) + ' м³'
            }}</strong>
            <small>{{ props.device === 'electric' ? 'Расчёт · 2 кВт × время' : 'За текущий месяц' }}</small>
        </div>
    </div>
</template>

<script setup lang="ts">
import { Activity, Clock3, Gauge, Timer, Zap } from '@lucide/vue';
import type { Device } from '../../types/JournalType';
import type { MeterUsage } from '../../helpers/monthlyMeterUsage';
import type { CycleStatistics } from '../../helpers/cycleStatistics';
import { formatDuration, formatEnergy, formatNumber } from '../../helpers/format';

const props = defineProps<{
    summary: CycleStatistics;
    device: Device;
    gasMonth: MeterUsage | null;
}>();
</script>
