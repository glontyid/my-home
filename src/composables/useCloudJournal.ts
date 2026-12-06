import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { journalSnapshotSchema } from '../types/JournalSnapshot';
import type { Journal } from '../types/JournalType';

const endpoint = '/api/journal';
type CloudStatus = 'loading' | 'ready' | 'saving' | 'read-error' | 'write-error' | 'conflict' | 'expired';

const messages: Record<CloudStatus, string> = {
    loading: 'Загружаем журнал…',
    ready: '',
    saving: 'Сохраняем изменения…',
    'read-error': 'Не удалось загрузить журнал из базы.',
    'write-error': 'Изменения пока не сохранились в базе.',
    expired: 'Срок входа истёк. Если есть несохранённые правки, скачайте журнал перед повторным входом.',
    conflict: 'Журнал изменился на другом устройстве. Скачайте свою копию перед повторной загрузкой.',
};

export const useCloudJournal = () => {
    const enabled = document.querySelector('meta[name="boiler-stats-storage"]')?.getAttribute('content') === 'mongodb';
    const journal = ref<Journal | null>(null);
    const status = ref<CloudStatus>('loading');
    const message = computed(() => (enabled ? messages[status.value] : ''));
    const savedJournal = ref('');
    const pending = computed(() => journal.value !== null && JSON.stringify(journal.value) !== savedJournal.value);
    let revision = 0;

    const load = async (): Promise<void> => {
        status.value = 'loading';
        try {
            const response = await fetch(endpoint, { cache: 'no-store' });
            if (response.status === 401) {
                status.value = 'expired';
                return;
            }
            if (!response.ok) {
                status.value = 'read-error';
                return;
            }
            const snapshot = journalSnapshotSchema.parse(await response.json());
            revision = snapshot.revision;
            savedJournal.value = JSON.stringify(snapshot.journal);
            journal.value = snapshot.journal;
            status.value = 'ready';
        } catch {
            status.value = 'read-error';
        }
    };

    const save = async (): Promise<void> => {
        if (journal.value === null || !pending.value || (status.value !== 'ready' && status.value !== 'write-error')) {
            return;
        }

        status.value = 'saving';
        try {
            while (journal.value !== null && pending.value) {
                const snapshot = JSON.stringify(journal.value);
                const response = await fetch(endpoint, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ revision, journal: JSON.parse(snapshot) }),
                });
                if (response.status === 401) {
                    status.value = 'expired';
                    return;
                }
                if (response.status === 409) {
                    status.value = 'conflict';
                    return;
                }
                if (!response.ok) {
                    status.value = 'write-error';
                    return;
                }
                revision += 1;
                savedJournal.value = snapshot;
            }
            status.value = 'ready';
        } catch {
            status.value = 'write-error';
        }
    };

    if (enabled) {
        watch(
            journal,
            () => {
                if (status.value === 'ready') void save();
            },
            { deep: true }
        );
        onMounted(() => void load());
        const confirmUnload = (event: BeforeUnloadEvent): void => {
            if (pending.value) {
                event.preventDefault();
                event.returnValue = true;
            }
        };
        onMounted(() => window.addEventListener('beforeunload', confirmUnload));
        onUnmounted(() => window.removeEventListener('beforeunload', confirmUnload));
    }

    return { enabled, journal, status, message, load, save };
};
