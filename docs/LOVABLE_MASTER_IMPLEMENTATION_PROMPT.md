# PROMPT MESTRE — Implementação completa do GRAND LINE RPG no Lovable

> **Uso:** copie todo o conteúdo deste documento e envie ao Lovable pelo chat do projeto. Este documento é uma ordem de implementação, não apenas uma proposta ou checklist.
>
> **Regra do repositório:** o projeto é conectado ao GitHub. Não reescreva o histórico. O banco, migrations e tipos Supabase gerados são gerenciados pelo Lovable; não os edite manualmente no GitHub.

---

## ORDEM PRINCIPAL

Implemente o GRAND LINE RPG como uma plataforma persistente e funcional de RPG online, com experiências separadas para Mestre e Jogador. Trabalhe diretamente no projeto existente, preservando o que já funciona. Não substitua o projeto por uma demonstração isolada, não crie dados falsos como se fossem persistentes e não deixe botões sem ação.

**Execute a implementação completa em etapas dependentes, nesta ordem, sem parar após criar apenas documentação ou telas demonstrativas:**

1. Banco de dados, segurança, funções/RPCs e tipos.
2. Sistema de personagens, raças, atributos e progressão.
3. Habilidades, treinamento, equipamentos, inventário e combate.
4. NPCs, organizações e relações.
5. Missões, objetivos e recompensas.
6. Geografia, mapa, crônicas, relógio e calendário.
7. Embarcações, viagens e navegação.
8. Painéis completos do Mestre e do Jogador, exclusão de campanha e integrações.
9. Atualização em tempo real, estados de interface, acessibilidade e testes funcionais.

Use os documentos existentes como especificações complementares e implemente-os, não os ignore:
- `docs/lovable-character-system-implementation.md`
- `docs/lovable-world-systems-implementation.md`
- `docs/lovable-campaign-delete-npcs-missions.md`
- `docs/character-system-data-model.md`
- `docs/google-oauth-setup.md`

Se houver conflito, prevalecem as regras deste documento e a regra de autoridade do Mestre. Não solicite ao usuário que faça auditoria ou revisão do projeto; implemente e reporte objetivamente o que foi concluído e qualquer bloqueio externo real.

## 1. IDENTIDADE E REGRAS INEGOCIÁVEIS

O produto é **GRAND LINE RPG / Tidebound Chronicles**, um RPG persistente de aventura marítima, exploração, liberdade, rivalidades, amizades, organizações e poderes extraordinários.

O universo deve ser inteiramente original. Não use personagens, ilhas, organizações, eventos, nomes de poderes, histórias ou elementos protegidos de One Piece. A inspiração limita-se a conceitos gerais de aventura marítima e exploração.

### Autoridade do Mestre
- O Mestre responsável pela sala é a autoridade máxima sobre o cânone daquela campanha.
- O sistema organiza, calcula, registra e executa decisões do Mestre; não decide sozinho acontecimentos narrativos importantes.
- Conteúdo sugerido por IA, jogador ou sistema é sempre uma proposta até aprovação explícita do Mestre.
- Jogadores não podem criar ou editar conteúdo oficial do mundo, NPCs, missões, recompensas, relógio, locais, organizações ou imagens oficiais.
- Toda ação privilegiada deve ser validada no backend. Esconder botões não é segurança.
- O papel global de Mestre não concede acesso automático a salas que a pessoa não controla. Validar o Mestre proprietário da sala em cada operação.
- A conta autorizada como Mestre continua definida pelo mecanismo seguro já existente; login Google nunca concede papel Mestre por si só.

### Experiência
- Toda a interface em português brasileiro.
- Design marítimo consistente com o projeto existente, elegante e legível.
- Responsivo de verdade em celular e computador, sem rolagem horizontal indevida.
- Não substituir telas existentes sem preservar suas funções.
- Não usar localStorage como fonte de verdade. Persistência no banco; React Query para cache.
- Cada módulo deve ter carregamento, vazio, erro, sucesso, confirmação e estados sem permissão.
- Botões devem executar ações reais ou ficar claramente desabilitados com explicação; não criar funcionalidades cenográficas.

## 2. BANCO, ISOLAMENTO E AUDITORIA

Crie no Supabase/Lovable o schema necessário para todos os módulos abaixo, com UUIDs, FKs, índices, constraints e timestamps coerentes. Ative RLS em todas as tabelas que contenham dados de campanha.

Todas as tabelas operacionais devem estar vinculadas a `room_id` diretamente ou por uma relação validada. Impedir acesso cruzado entre salas em consultas, inserts, updates, deletes e RPCs.

Implemente funções transacionais para operações privilegiadas. Nas funções SECURITY DEFINER:
- definir `search_path` fixo;
- validar `auth.uid()` explicitamente;
- derivar o ator da sessão, nunca aceitar identidade do cliente como autoridade;
- validar papel e propriedade da sala;
- validar estado e transições permitidas;
- validar que todas as referências pertencem à mesma sala;
- revogar EXECUTE de public/anon e conceder apenas a authenticated quando apropriado.

Reutilize as estruturas existentes `profiles`, `user_roles`, `rooms`, `room_members`, `room_invites` e `audit_log`. Não duplique autenticação, perfis ou salas.

Registre em `audit_log` criação, edição, publicação, aprovação, rejeição, mudança de estado, concessão de pontos/recompensas, exclusões e ações administrativas. Não exponha segredos ou dados privados no histórico público.

Para qualquer tabela com dados secretos, forneça leitura pública separada que não retorne as colunas privadas. Não envie segredos ao cliente para depois apenas escondê-los na interface.

## 3. PERSONAGENS

Implemente o fluxo completo definido em `docs/lovable-character-system-implementation.md`:
- criação e salvamento de rascunho pelo jogador;
- nome, idade, raça, aparência, personalidade, origem, história, objetivos, medos e equipamentos iniciais;
- envio para análise;
- estados draft, pending_review, approved e rejected;
- revisão pelo Mestre com notas;
- introdução narrativa proposta separadamente, nunca oficial sem aprovação;
- imagem oficial escolhida exclusivamente pelo Mestre;
- lista de personagens da sala respeitando visibilidade e privacidade;
- prevenção de personagem duplicado ativo por jogador/sala, salvo configuração explícita do Mestre.

Jogador só pode editar rascunho próprio ou campos explicitamente liberados após aprovação. Nunca pode alterar status, revisão, imagem oficial, sala, dono ou permissões.

O Mestre deve ter fila de aprovação, visualização da ficha, aprovação/rejeição com notas, fila de introduções, definição de imagem oficial e concessão de progressão.

## 4. RAÇAS, IDADE, ATRIBUTOS E PROGRESSÃO

Implemente raças personalizáveis por sala. Cada raça deve ter nome, descrição, características, expectativa de vida, regras de envelhecimento, ritmo de desenvolvimento (lento/médio/rápido), vantagens, limitações e estágios de crescimento.

O Mestre cria, edita, ativa/desativa e define quais raças estão disponíveis. O jogador só escolhe raças liberadas.

Implemente envelhecimento derivado do relógio mundial da campanha e da regra de raça versionada. Alterações nas regras não devem reescrever silenciosamente o passado. Mudanças de estágio com impacto de jogo precisam de confirmação do Mestre.

Implemente atributos configuráveis pelo Mestre, pontos disponíveis, alocação limitada, histórico de mudanças e validação no backend. O jogador só distribui pontos realmente concedidos e apenas nos campos liberados.

## 5. HABILIDADES, PODERES, TREINAMENTO E INVENTÁRIO

Implemente catálogo de habilidades configurável pelo Mestre, com:
- nome, descrição, categoria, raridade;
- requisitos e pré-requisitos;
- custo, limitações, efeitos e condições de uso;
- tempo estimado de aprendizado;
- nível de domínio;
- associação a raça, arma ou estilo quando aplicável.

Categorias iniciais configuráveis: físicas, combate, especiais, energia, sensoriais, armas, raciais e raras.

O tempo de aprendizado deve considerar regras configuradas pelo Mestre, dificuldade, treinamento, experiência, aptidão, conhecimento prévio e orientação. O cálculo é uma estimativa transparente, não uma aprovação automática.

Fluxo: jogador solicita aprendizado; Mestre aprova, nega ou ajusta; progresso de treinamento é registrado; habilidade só é desbloqueada quando requisitos e aprovação forem satisfeitos.

Implemente inventário por personagem: itens, armas, equipamentos, quantidade, descrição, estado, raridade, origem e histórico de transferência. Mestre controla concessões e remoções; jogador só pode executar ações explicitamente permitidas, como equipar/organizar itens próprios, se autorizado.

## 6. COMBATE

Crie módulo de combate para confrontos individuais, em grupo e contra NPCs:
- encontros e participantes;
- turnos ou sequência narrativa configurável por campanha;
- atributos, habilidades e equipamentos relevantes;
- condições e efeitos temporários;
- ferimentos, recuperação e consequências;
- registro de ações e resultado.

O Mestre inicia, controla, pausa e encerra confrontos e confirma resultados narrativos. Cálculos podem auxiliar, mas não substituem a decisão do Mestre. Não inventar vitória, dano, morte, recompensa ou consequência oficial sem decisão autorizada. Todas as ações relevantes ficam no histórico da campanha.

## 7. NPCs E ORGANIZAÇÕES

Implemente o documento `docs/lovable-campaign-delete-npcs-missions.md`:
- NPCs com nome, epíteto, descrição, personalidade, aparência, função, estado, local, facção, imagem, notas públicas, notas privadas e segredos.
- Mestre cria, edita, arquiva, revela/oculta e altera estado.
- Jogador vê apenas NPCs revelados e somente campos públicos.
- Preservar NPCs arquivados para histórico.
- Organizações com nome, descrição, tipo, status, visibilidade, hierarquia, membros, cargos e relações.
- Vínculos de NPC/personagem/organização devem pertencer à mesma sala.
- Não gerar nem publicar NPC ou organização automaticamente por IA.

## 8. MISSÕES PRINCIPAIS E SECUNDÁRIAS

Implemente missões com categoria `main` ou `side`, título, sinopse, descrição, prioridade, nível recomendado, local, missão principal vinculada, visibilidade, objetivos ordenados, objetivos opcionais, prazo do mundo, resumo de recompensa, consequências de falha e resumo de conclusão.

Estados: draft, available, in_progress, completed, failed, cancelled. Atribuições: offered, accepted, declined, completed, failed.

Mestre cria, edita, publica, pausa/cancela, atribui, altera objetivos e confirma conclusão/falha. Pode vincular missões secundárias a principais. Jogadores só veem missões liberadas/atribuídas; podem aceitar/recusar ofertas e enviar atualizações narrativas. Não podem confirmar objetivo, resultado ou recompensa.

Recompensas devem ser concedidas em ação separada e auditada pelo Mestre, nunca automaticamente por marcar missão concluída.

## 9. CRÔNICAS, MAPA E MUNDO

Implemente crônicas com rascunho, publicação e arquivamento. Somente Mestre publica acontecimentos oficiais. Jogadores leem apenas crônicas públicas publicadas.

Implemente geografia da campanha:
- oceanos, ilhas, arquipélagos, regiões, portos, cidades e pontos de interesse;
- coordenadas relativas ao mapa da campanha;
- descrição, imagem, cultura, governo, população, economia, organizações presentes e eventos;
- estados hidden, rumored, discovered e regras de visibilidade.

O mapa deve permitir navegação visual básica, marcadores e seleção de locais, com alternativa em lista acessível. Mestre posiciona, edita, oculta e revela locais. Jogador vê somente locais revelados. Não depender de serviço de mapas pago para o mapa básico.

## 10. RELÓGIO E CALENDÁRIO DA CAMPANHA

Cada sala tem relógio independente, data/hora do mundo, calendário configurável, escala de tempo e estado pausado/ativo.

Mestre inicializa, pausa, retoma, ajusta e avança o tempo. Saltos de tempo exigem confirmação e justificativa. Todas as mudanças são registradas. O relógio não pode usar o horário do dispositivo como fonte oficial nem avançar silenciosamente no navegador.

Integrar o relógio a envelhecimento, prazos, viagens e eventos. Datas devem seguir o calendário configurado da campanha; não assumir que todo mundo usa calendário terrestre padrão.

## 11. EMBARCAÇÕES, VIAGENS E NAVEGAÇÃO

Implemente embarcações com nome, tipo, descrição, atributos, velocidade, capacidade, estado, melhorias e tripulação.

Viagens devem conter origem, destino, embarcação, rota, duração estimada, início no relógio mundial, estado, notas e eventos. Calcular estimativa por distância, embarcação e condições configuradas, sempre mostrando que é estimativa.

Mestre planeja, inicia, interrompe, retoma, altera e confirma chegada. Jogadores consultam a viagem e podem enviar sugestões. A localização da tripulação só muda após confirmação transacional do Mestre. Eventos perigosos ou encontros não devem ser gerados como fatos sem configuração e aprovação do Mestre.

## 12. EXCLUSÃO DE CAMPANHAS

Implemente a exclusão descrita em `docs/lovable-campaign-delete-npcs-missions.md`:
- ação somente para Mestre proprietário;
- modal com aviso explícito;
- exigir digitar o nome exato da campanha;
- executar RPC transacional `delete_room`;
- remover dados dependentes apenas daquela sala, sem apagar perfis nem dados de outras campanhas;
- invalidar convites e vínculos;
- preservar registro de auditoria que sobreviva à exclusão;
- impedir DELETE direto do cliente nas tabelas;
- redirecionar para o painel após sucesso e exibir erro sem perder dados em caso de falha.

## 13. PAINEL DO MESTRE

Organize a sala com navegação clara para:
1. Visão geral.
2. Personagens e aprovações.
3. Raças e regras.
4. Atributos e progressão.
5. Habilidades e treinamento.
6. Combate.
7. Inventário/equipamentos.
8. NPCs.
9. Organizações.
10. Missões principais/secundárias.
11. Crônicas.
12. Mapa e locais.
13. Embarcações e viagens.
14. Relógio e calendário.
15. Participantes, convites, histórico e configurações.

Mestre deve ter indicadores de pendências, formulários completos, filtros, busca, pré-visualização do que jogadores verão e ações confirmadas. Não precisa exibir tudo ao mesmo tempo; usar abas/subnavegação responsiva.

## 14. PAINEL DO JOGADOR

Dentro da sala, apresentar:
- Meu personagem e status de aprovação;
- atributos, pontos e habilidades liberadas;
- treinamento solicitado/em andamento;
- inventário e equipamentos;
- missões disponíveis, oferecidas, ativas e concluídas;
- NPCs e organizações revelados;
- crônicas públicas;
- mapa e locais descobertos;
- embarcação/viagem atual;
- relógio mundial;
- histórico pessoal relevante.

Não exibir campos privados, segredos, rascunhos do Mestre, missões ocultas ou ações administrativas.

## 15. CONVITES E LOGIN

Preservar o sistema atual de convites e respostas. Se ainda não existir serviço de envio real, integrar um serviço de e-mail suportado pelo projeto/Lovable usando Secrets; não afirmar que um convite foi enviado quando apenas foi registrado. Se credenciais externas forem necessárias, deixar o ponto de integração configurado e reportar precisamente qual segredo/conta o proprietário precisa configurar, sem solicitar que compartilhe segredo no chat.

Preservar login por e-mail e recuperação de senha. Finalizar Google OAuth conforme `docs/google-oauth-setup.md`; Client ID/Secret ficam apenas no painel/Secrets, nunca no GitHub/frontend. Login Google não altera papel do usuário.

## 16. TEMPO REAL, UX E CONFIABILIDADE

- Usar React Query e invalidação correta após mutações.
- Adicionar Supabase Realtime onde melhora colaboração: participantes, status, aprovações, missões, crônicas e relógio. Realtime não substitui persistência.
- Tratar reconexão e falha de rede sem perder dados confirmados.
- Evitar duplicidade de envio e mutações concorrentes; usar transações/RPCs no backend.
- Formulários com validação e mensagens em pt-BR.
- Acessibilidade: labels, foco, teclado, contraste e diálogos com descrição.
- Corrigir rolagem e navegação em telas pequenas e grandes.
- Nunca deixar dados privados no cache de jogador.

## 17. ENTREGA E CRITÉRIOS DE CONCLUSÃO

Considere cada módulo concluído somente quando:
- banco e RLS/RPCs estiverem implementados;
- telas de Mestre e Jogador estiverem conectadas ao banco real;
- permissões forem aplicadas no backend;
- operações relevantes forem auditadas;
- estados de erro, carregamento, vazio e sucesso existirem;
- não houver botões falsos nem persistência simulada;
- o fluxo completo puder ser executado com contas de Mestre e Jogador em salas distintas.

Ao terminar:
1. Atualize os tipos Supabase pelo fluxo oficial do Lovable.
2. Execute build, lint e testes disponíveis; corrija os erros introduzidos.
3. Faça teste funcional com conta Mestre e conta Jogador, inclusive tentativa de acesso cruzado.
4. Informe o que foi efetivamente implementado.
5. Liste somente bloqueios externos reais, como credenciais OAuth ou serviço de e-mail.
6. Atualize `roadmap.md` com o estado verdadeiro de cada módulo.

**Não marque como concluído algo que esteja apenas desenhado, documentado, simulado ou aguardando configuração.**
