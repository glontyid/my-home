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
        <MeterReadings
            :meter="selectedMeter"
            :readings="props.readings[selectedMeter]"
            :consumption="props.consumption[selectedMeter]"
            :demo="props.demo"
            @edit="(reading) => emit('edit', selectedMeter, reading)"
            @remove="(id) => emit('remove', selectedMeter, id)"
        />
    </div>
</template>

<script setup lang="ts">
import MeterReadings from './MeterReadings.vue';
import { meterList, meters } from '../../data/meters';
import type { Meter, Reading } from '../../types/JournalType';

const props = defineProps<{
    readings: Record<Meter, ReadonlyArray<Reading>>;
    consumption: Record<Meter, number | null>;
    demo: boolean;
}>();
const emit = defineEmits<{
    edit: [meter: Meter, reading?: Reading];
    remove: [meter: Meter, id: string];
}>();
const selectedMeter = defineModel<Meter>({ required: true });
</script>

<style scoped>
.meter-switch {
    margin-bottom: 12px;
}
</style>
