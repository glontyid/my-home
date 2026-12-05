<template>
    <dialog ref="dialog" aria-labelledby="modal-heading" @close="emit('close')">
        <div class="dialog-head">
            <h2 id="modal-heading">{{ props.title }}</h2>
            <button type="button" class="icon-btn" aria-label="Закрыть" @click="emit('close')"><X :size="20" /></button>
        </div>
        <slot />
    </dialog>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { X } from '@lucide/vue';

const props = defineProps<{ title: string }>();
const emit = defineEmits<{ close: [] }>();
const dialog = useTemplateRef('dialog');

onMounted(() => dialog.value?.showModal());
onBeforeUnmount(() => dialog.value?.close());
</script>
