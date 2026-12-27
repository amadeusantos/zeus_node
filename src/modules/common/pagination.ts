import { EntitySchemaWithMeta, EntityRepository, FilterQuery, InferEntity, RequestContext } from "@mikro-orm/core";
import { z } from "zod";

export async function pagination<T extends EntitySchemaWithMeta>(entity: T, page: number, size: number, ording?: string, filters?: FilterQuery<InferEntity<T>>) {
    const offset = (page - 1) * size;

    const orderBy: Record<string, 'asc' | 'desc'> = {};

    if (ording) {
        const order = ording.startsWith('-') ? 'desc' : 'asc';
        const field = ording.startsWith('-') ? ording.slice(1) : ording;
        orderBy[field] = order;
    }


    const [result, total_items] = await RequestContext.getEntityManager()!.findAndCount(entity, filters, {
        limit: size,
        offset: offset,
        orderBy: orderBy,
    });

    const total_pages = Math.ceil(total_items / size);

    return {
        page,
        size,
        total_items,
        total_pages,
        result,
    };
}

export const createPaginationSchema = <T extends z.ZodType>(resultSchema: T) =>
    z.object({
        page: z.number(),
        size: z.number(),
        total_items: z.number(),
        total_pages: z.number(),
        result: z.array(resultSchema),
    });

export async function paginateRepository<T extends object>(repo: EntityRepository<T>, page: number, size: number, ording?: string, filters: FilterQuery<T> = {}) {
    const orderBy: Record<string, 'asc' | 'desc'> = {};

    if (ording) {
        const order = ording.startsWith('-') ? 'desc' : 'asc';
        const field = ording.startsWith('-') ? ording.slice(1) : ording;
        orderBy[field] = order;
    }

    const [result, total_items] = await repo.findAndCount(filters, {
        limit: size,
        offset: (page - 1) * size,
        orderBy: orderBy as never,
    });

    return {
        page,
        size,
        total_items,
        total_pages: Math.ceil(total_items / size),
        result,
    };
}
