import { UniqueConstraintViolationException } from '@mikro-orm/core';

/**
 * Diz se o erro é a violação da constraint única `constraintName`.
 * O driver do Postgres expõe o nome da constraint em `constraint`, e o MikroORM o copia para a exceção.
 * Outras violações (inclusive de outras constraints únicas) devolvem false.
 */
export function isUniqueViolation(error: unknown, constraintName: string): boolean {
  return (
    error instanceof UniqueConstraintViolationException &&
    (error as UniqueConstraintViolationException & { constraint?: string }).constraint === constraintName
  );
}
