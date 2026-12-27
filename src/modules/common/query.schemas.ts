import { z } from 'zod';

/** Filtro booleano de query string: aceita somente as strings `true` e `false`; qualquer outro valor é 422. */
export const ActiveQuerySchema = z.stringbool({ truthy: ['true'], falsy: ['false'], case: 'sensitive' });
