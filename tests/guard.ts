/** Impede que os testes (schema refresh, TRUNCATE) rodem contra um banco que não seja de teste. */
export function assertTestDatabase() {
  const { NODE_ENV, DB_NAME } = process.env;
  if (NODE_ENV !== 'test' || !DB_NAME?.endsWith('_test')) {
    throw new Error(
      `Refusing to run tests against a non-test database (NODE_ENV=${NODE_ENV}, DB_NAME=${DB_NAME}). ` +
      'Copy .env.test.example to .env.test and try again.',
    );
  }
}
