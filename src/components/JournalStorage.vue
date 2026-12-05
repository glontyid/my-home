<template>
    <div class="storage-controls">
        <p v-if="props.message" class="notice storage-notice" role="status">{{ props.message }}</p>
        <div class="storage-actions">
            <button type="button" class="btn secondary" :disabled="!props.hasData" @click="emit('download')">Скачать журнал</button>
            <label v-if="props.canImport" class="btn secondary file-label">
                Импортировать журнал
                <input type="file" accept=".json,application/json" @change="readFile" />
            </label>
            <button v-if="props.canRetry" class="btn secondary" @click="emit('retry')">Повторить сохранение</button>
            <button v-if="props.canReload" class="btn secondary" @click="emit('reload')">Загрузить из базы</button>
        </div>
    </div>
</template>

<script setup lang="ts">
const props = defineProps<{
    message: string;
    hasData: boolean;
    canImport: boolean;
    canRetry: boolean;
    canReload: boolean;
}>();
const emit = defineEmits<{ download: []; import: [file: File]; reload: []; retry: [] }>();

const readFile = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) emit('import', file);
    input.value = '';
};
</script>

<style scoped>
.storage-controls {
    margin-bottom: 16px;
}
.storage-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}
.storage-notice {
    margin: 0 0 8px;
}
.file-label {
    position: relative;
    cursor: pointer;
}
.file-label input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
}
.file-label:focus-within {
    outline: 2px solid var(--mint);
}
</style>
