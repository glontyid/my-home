import { z } from 'zod';
import { billSchema } from './Bill.ts';

const device = z.enum(['gas', 'electric']);
const reading = z.object({ id: z.string().min(1), at: z.number().int().nonnegative(), value: z.number().nonnegative() });

const measurementBreaks = z.array(
    z
        .object({
            endedAt: z.number().int().nonnegative(),
            resumedAt: z.number().int().nonnegative().nullable(),
        })
        .refine((item) => item.resumedAt === null || item.resumedAt >= item.endedAt)
);

export const journalSchema = z.object({
    events: z.array(
        z.object({
            id: z.string().min(1),
            device,
            on: z.boolean(),
            at: z.number().int().nonnegative(),
            experiment: z.string(),
            note: z.string(),
            forced: z.boolean(),
        })
    ),
    experiments: z.array(
        z.object({
            id: z.string().min(1),
            device,
            name: z.string(),
            temperature: z.number().nullable(),
            pump: z.string(),
            note: z.string(),
        })
    ),
    readings: z.array(reading),
    electricityReadings: z.array(reading).default([]),
    bills: z.array(billSchema).default([]),
    active: z.object({ gas: z.string(), electric: z.string() }),
    measurementBreaks: z.object({ gas: measurementBreaks, electric: measurementBreaks }).default(() => ({ gas: [], electric: [] })),
});

export const journalSnapshotSchema = z.object({
    revision: z.number().int().nonnegative(),
    journal: journalSchema,
});

export type JournalSnapshot = z.output<typeof journalSnapshotSchema>;
