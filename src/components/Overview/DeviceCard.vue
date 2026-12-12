<template>
    <article class="card device-card" :class="props.device">
        <div class="device-head">
            <span class="device-icon"><component :is="deviceIcons[props.device]" :size="23" /></span>
            <div>
                <h2>{{ devices[props.device] }}</h2>
                <p>{{ props.device === 'gas' ? 'Горелка' : 'ТЭН · 2 кВт' }}</p>
            </div>
            <span class="status" :class="{ running: props.endedAt === null && props.latest?.on }"><i></i>{{ statusLabel }}</span>
        </div>
        <div class="device-clock">
            <div v-if="props.latest && !props.demo">
                <b>{{ formatDuration(Math.max(0, (props.endedAt ?? props.now) - props.latest.at), true) }}</b>
                <p>{{ props.endedAt === null ? 'С последней отметки' : 'До завершения замера' }}</p>
            </div>
            <div v-else>
                <b>—</b>
                <p>{{ props.demo ? 'Архив наблюдений' : 'Ожидает первой отметки' }}</p>
            </div>
            <span v-if="props.experiment" class="tag">{{ props.experiment.name }}</span>
        </div>
        <div class="device-actions" v-if="!props.demo">
            <button v-if="props.endedAt !== null" class="btn record measurement-action" type="button" @click="emit('start')">
                <Play :size="17" /> Начать замер
            </button>
            <template v-else>
                <button class="btn record" type="button" :disabled="props.latest?.on === true" @click="emit('record', true)">
                    <Play :size="17" /> Включился
                </button>
                <button class="btn secondary" type="button" :disabled="props.latest?.on === false" @click="emit('record', false)">
                    <Square :size="16" /> Выключился
                </button>
                <button v-if="props.latest" class="btn secondary measurement-action" type="button" @click="emit('finish')">Завершить замер</button>
            </template>
        </div>
    </article>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Play, Square } from '@lucide/vue';
import { deviceIcons } from '../../data/deviceIcons';
import { devices } from '../../data/devices';
import { formatDuration } from '../../helpers/format';
import type { Device, Experiment, JournalEvent } from '../../types/JournalType';

const props = defineProps<{
    device: Device;
    latest?: JournalEvent;
    experiment?: Experiment;
    now: number;
    endedAt: number | null;
    demo: boolean;
}>();

const emit = defineEmits<{ record: [on: boolean]; finish: []; start: [] }>();

const statusLabel = computed(() => {
    if (props.endedAt !== null) return 'Замер завершён';
    if (!props.latest) {
        return 'Нет событий';
    }
    return props.latest.on ? 'Включён' : 'Выключен';
});
</script>

<style scoped>
.measurement-action {
    grid-column: 1 / -1;
}
</style>
