import { onMounted, onUnmounted, ref, type Ref } from 'vue';

export const useClock = (): { now: Ref<number>; refresh: () => void } => {
    const now = ref(Date.now());
    let timer: ReturnType<typeof setInterval>;

    const refresh = (): void => {
        now.value = Date.now();
    };

    onMounted(() => {
        timer = setInterval(refresh, 1000);
    });
    onUnmounted(() => clearInterval(timer));

    return { now, refresh };
};
