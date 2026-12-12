import { z } from 'zod';

export const billServiceSchema = z.enum(['gas', 'electricity', 'housing']);
export type BillService = z.output<typeof billServiceSchema>;

export const billInputSchema = z.object({
    meter: billServiceSchema,
    month: z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/),
    amountKopecks: z.number().int(),
    usage: z.number().nonnegative().nullable(),
});

export const billSchema = billInputSchema.extend({
    id: z.string().min(1),
    paid: z.boolean().optional(),
    sourceId: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional(),
});
export type BillInput = z.output<typeof billInputSchema>;
export type Bill = z.output<typeof billSchema>;
