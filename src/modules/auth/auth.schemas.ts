import { z } from 'zod';
import { RoleMinimalSchema } from '../role/role.schemas.js';

export const AuthenticateSchema = z.object({
    email: z.email(),
    password: z.string(),
});

export const TokenSchema = z.object({
    expires_in: z.int(),
    token_type: z.string(),
    access_token: z.string(),
});

export const UserPrincipal = z.object({
    id: z.string(),
    full_name: z.string(),
    email: z.string(),
    is_admin: z.boolean(),
    roles: z.array(RoleMinimalSchema),
});

export type UserPrincipal = z.infer<typeof UserPrincipal>;
