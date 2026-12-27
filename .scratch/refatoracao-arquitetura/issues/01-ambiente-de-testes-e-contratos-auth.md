# 01: Ambiente de testes e primeiros testes de contrato (`/health` e `/auth`)

**What to build:** o desenvolvedor roda `npm test` e uma suíte de integração HTTP executa contra um Postgres de teste separado, fixando os contratos atuais de `/health` e `/auth` **sobre o código atual, sem refatorá-lo**. Spec: `../spec.md`, user stories 1 a 7, 21, 40 a 43.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] O docker-compose tem um serviço Postgres de teste, em outra porta, separado do banco de desenvolvimento
- [ ] O Vitest carrega um env de teste, e um setup recria o schema do banco uma vez por execução
- [ ] Os dados são limpos entre os testes, para que eles não dependam uns dos outros
- [ ] O app pode ser criado do zero em cada teste (hoje a instância é criada quando o arquivo é carregado), e o ORM é fechado no `onClose`
- [ ] Há helpers para criar um admin e um usuário comum e obter o token de cada um
- [ ] Os testes cobrem: `GET /health`; `POST /auth/authenticate` com sucesso (formato do token, `expires_in` 86400), com credenciais inválidas (401, sem revelar se o e-mail existe) e com usuário inativo (403)
- [ ] Os testes cobrem `GET /auth/authenticated`: sucesso (só roles ativas), sem token (401 `Not authenticated`), token inválido (401 `Token is invalid or expired`) e usuário que ficou inativo depois de receber o token
- [ ] Nenhum comportamento de produção mudou; o único ajuste é o necessário para criar o app nos testes
