<template>
    <article class="card experiment-card">
        <div class="exp-title">
            <span class="device-icon" :class="props.experiment.device"><component :is="deviceIcons[props.experiment.device]" :size="20" /></span>
            <div>
                <h2>{{ props.experiment.name }}</h2>
                <p>{{ devices[props.experiment.device] }}</p>
            </div>
            <button v-if="!props.demo" class="icon-btn" aria-label="Редактировать эксперимент" @click="emit('edit')"><Pencil :size="17" /></button>
        </div>
        <div class="conditions">
            <span class="tag"
                ><Thermometer :size="15" />
                {{ props.experiment.temperature === null ? 'Температура не указана' : formatNumber(props.experiment.temperature) + ' °C' }}</span
            >
            <span class="tag">Насос · {{ pumpLabels[props.experiment.pump] }}</span>
        </div>
        <dl class="comparison">
            <div>
                <dt>Средний нагрев</dt>
                <dd>{{ props.summary.avgHeat === null ? '—' : formatDuration(props.summary.avgHeat) }}</dd>
            </div>
            <div>
                <dt>Средний простой</dt>
                <dd>{{ props.summary.avgIdle === null ? '—' : formatDuration(props.summary.avgIdle) }}</dd>
            </div>
            <div>
                <dt>Полных циклов</dt>
                <dd>{{ props.summary.completed }}</dd>
            </div>
            <div>
                <dt>Циклов в час</dt>
                <dd>{{ props.summary.perHour === null ? '—' : formatNumber(props.summary.perHour, 1) }}</dd>
            </div>
            <div v-if="props.experiment.device === 'electric'">
                <dt>Энергия ТЭНа · расчёт</dt>
                <dd>{{ props.summary.heatingCount ? formatEnergy(props.summary.heat) + ' кВт⋅ч' : '—' }}</dd>
            </div>
        </dl>
        <p v-if="props.experiment.note" class="notes">{{ props.experiment.note }}</p>
    </article>
</template>

<script setup lang="ts">
import { Pencil, Thermometer } from '@lucide/vue';
import { deviceIcons } from '../../data/deviceIcons';
import { devices, pumpLabels } from '../../data/devices';
import type { CycleStatistics } from '../../helpers/cycleStatistics';
import { formatDuration, formatEnergy, formatNumber } from '../../helpers/format';
import type { Experiment } from '../../types/JournalType';

const props = defineProps<{
    experiment: Experiment;
    summary: CycleStatistics;
    demo: boolean;
}>();
const emit = defineEmits<{ edit: [] }>();
</script>
