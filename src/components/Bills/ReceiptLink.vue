<template>
    <a
        class="btn secondary receipt-link"
        :href="`/api/bill-imports/${encodeURIComponent(props.sourceId)}/receipt`"
        target="_blank"
        rel="noopener noreferrer"
    >
        <FileText :size="16" /> Открыть квитанцию
    </a>
</template>

<script setup lang="ts">
import { FileText } from '@lucide/vue';

const props = defineProps<{ sourceId: string }>();
</script>

<style scoped>
.receipt-link {
    text-decoration: none;
}
</style>
