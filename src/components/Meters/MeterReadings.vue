<template>
    <section class="card panel">
        <div class="panel-head meter-head">
            <div>
                <p>Расход между первым и последним замерами</p>
                <h2>{{ props.consumption === null ? '—' : formatNumber(props.consumption, 3) + ' ' + meter.unit }}</h2>
            </div>
            <button v-if="!props.demo" class="btn primary" @click="emit('edit')"><Plus :size="18" /> Добавить показание</button>
        </div>
        <div v-if="!props.readings.length" class="empty">
            <component :is="meter.icon" :size="28" />
            <h2>Показаний пока нет</h2>
            <p>Для расчёта расхода нужны два показания счётчика.</p>
        </div>
        <ul v-else class="rows">
            <li v-for="(reading, index) in props.readings" :key="reading.id">
                <span class="device-icon" :class="meter.color"><component :is="meter.icon" :size="20" /></span>
                <div class="row-main">
                    <strong>{{ formatNumber(reading.value, 3) }} {{ meter.unit }}</strong>
                    <p>{{ formatDateTime(reading.at, props.demo) }}</p>
                </div>
                <span v-if="index" class="tag interval"
                    ><Activity :size="14" /> {{ formatNumber(reading.value - props.readings[index - 1]!.value, 3) }} {{ meter.unit }}</span
                >
                <div v-if="!props.demo" class="row-actions">
                    <button class="icon-btn" aria-label="Редактировать показание" @click="emit('edit', reading)"><Pencil :size="17" /></button>
                    <button class="icon-btn" aria-label="Удалить показание" @click="emit('remove', reading.id)"><Trash2 :size="17" /></button>
                </div>
            </li>
        </ul>
    </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Activity, Pencil, Plus, Trash2 } from '@lucide/vue';
import { meters } from '../../data/meters';
import { formatDateTime, formatNumber } from '../../helpers/format';
import type { Meter, Reading } from '../../types/JournalType';

const props = defineProps<{ meter: Meter; readings: ReadonlyArray<Reading>; consumption: number | null; demo: boolean }>();
const emit = defineEmits<{ edit: [reading?: Reading]; remove: [id: string] }>();
const meter = computed(() => meters[props.meter]);
</script>
