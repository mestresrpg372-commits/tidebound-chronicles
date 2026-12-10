# Roadmap — Grand Line RPG
- [x] Fase 1: contas (e-mail), papéis Mestre/Jogador, banco, auditoria, layout responsivo
- [x] Fase 2: salas, convites, participantes, configurações, histórico
- [ ] Fase 3: fichas de personagem, raças, atributos, origem + aprovação do Mestre (introdução sugerida por IA)
- [ ] Fase 4: poderes/habilidades, aprendizado, progressão, combate, inventário
- [ ] Fase 5: mapa, ilhas, organizações, missões, navegação, relógio mundial, eventos
- [ ] Fase 6: painel do Mestre completo (15 abas), aprovações
- [ ] Fase 7: integração, otimização, documentação final

## Próxima implementação detalhada
- [ ] Aplicar no Lovable: `docs/lovable-character-system-implementation.md` (banco, RLS, RPCs e fluxos de personagens).
- [ ] Aplicar no Lovable: `docs/lovable-world-systems-implementation.md` (crônicas, locais/mapa, organizações, viagens, relógio, missões, raças e envelhecimento).
- [ ] Depois que o banco e os tipos forem gerados pelo Lovable, conectar as interfaces reais de Mestre e Jogador e validar permissões.


## Funcionalidades solicitadas — próxima entrega
- [ ] Aplicar no Lovable: `docs/lovable-campaign-delete-npcs-missions.md` (exclusão segura de campanhas, NPCs e missões principais/secundárias).
- [ ] Implementar confirmação digitando o nome antes de apagar uma campanha.
- [ ] Implementar cadastro, edição, revelação e arquivamento de NPCs com campos secretos protegidos no backend.
- [ ] Implementar criação, publicação, atribuição e resolução de missões principais e secundárias, com objetivos e recompensas sob autoridade do Mestre.
- [ ] Depois de o Lovable criar o schema/RPCs e regenerar tipos, conectar os módulos à interface de sala e testar isolamento e permissões.


## Implementação consolidada no Lovable
- [ ] Aplicar o prompt mestre: `docs/LOVABLE_MASTER_IMPLEMENTATION_PROMPT.md` (implementação integrada de todos os sistemas, banco/RLS/RPCs, interfaces Mestre/Jogador, realtime e testes).
- [ ] Atualizar os tipos Supabase pelo Lovable após alterações do banco.
- [ ] Executar build, lint e testes funcionais com contas de Mestre e Jogador.
- [ ] Configurar credenciais externas necessárias (Google OAuth e envio real de e-mails, se aplicável).

> O prompt mestre consolida e ordena os documentos anteriores. Os módulos só devem ser marcados como concluídos depois de estarem conectados ao banco real e com permissões testadas.
