# 02: Violação de unicidade concorrente deve responder 409, não 500

**What to build:** quando duas requisições criam ou atualizam ao mesmo tempo um usuário com o mesmo e-mail, ou uma role com o mesmo nome, a segunda recebe o 409 de sempre (`User email already exists` / `Role name already exists.`), e não 500. Hoje a checagem de unicidade acontece antes do insert. A segunda requisição passa pela checagem e cai na constraint única do banco, que vira um erro inesperado.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `UserService` (criar e atualizar) e `RoleService` (criar e atualizar) traduzem a violação de constraint única do banco no mesmo erro de domínio 409 que a checagem prévia já lança
- [ ] A checagem prévia continua existindo, e o caso comum (sem corrida) não muda
- [ ] Outras violações de constraint, que não sejam de e-mail ou nome, não viram 409 por engano
- [ ] Testes de service determinísticos cobrem o caso. Eles provocam a violação sem depender de uma corrida real, por exemplo inserindo o registro conflitante depois da checagem e antes do `flush`
- [ ] Todos os testes que já existem passam sem edição
