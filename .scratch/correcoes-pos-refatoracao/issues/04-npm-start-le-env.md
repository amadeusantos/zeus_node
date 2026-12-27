# 04: `npm start` deve carregar o `.env`

**What to build:** quem roda `npm run build` e depois `npm start` sobe a aplicação com as variáveis do `.env`, como já acontece com `npm run dev`. Hoje o `start` roda `node dist/server.js` sem carregar arquivo nenhum, e a validação do env falha se as variáveis não estiverem no ambiente.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `npm start` carrega o `.env` quando ele existe
- [ ] Num ambiente sem `.env`, como um container de produção que recebe as variáveis pelo ambiente, `npm start` continua funcionando e não falha por causa do arquivo ausente. Uma opção é o `--env-file-if-exists` do Node (o projeto usa Node 24). Se a opção escolhida exigir uma versão mínima do Node, registre isso em `engines` no `package.json`; em caso de dúvida, pergunte
- [ ] Variáveis definidas no ambiente continuam valendo. Se o Node der precedência ao arquivo em algum caso, documente isso
- [ ] O `README.md` deixa de dizer que o `start` não lê o `.env`, e explica o comportamento novo
- [ ] Verificado na prática: build e depois start contra o banco de teste, com `/health` respondendo `{"status":"ok"}`, nos dois cenários: com o arquivo e só com variáveis de ambiente
