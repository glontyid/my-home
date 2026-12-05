export const hour = 3600000;

export const chronological = <T extends { at: number }>(items: ReadonlyArray<T>): Array<T> => [...items].sort((a, b) => a.at - b.at);

export const localInput = (at: number): string => {
    const date = new Date(at);
    return new Date(at - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
};

export const parsePastTime = (input: string): number | null => {
    const at = new Date(input).getTime();
    return Number.isFinite(at) && at <= Date.now() ? at : null;
};
