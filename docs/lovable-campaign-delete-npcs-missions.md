# Campanhas, NPCs e missões — implementação Lovable

Este documento complementa:
- `lovable-character-system-implementation.md`
- `lovable-world-systems-implementation.md`

**Regra de execução:** o banco é gerenciado pelo Lovable. Não criar nem editar migrations, schema ou tipos Supabase gerados diretamente pelo GitHub. Aplicar este documento no editor Lovable e regenerar os tipos pelo fluxo oficial antes de conectar a interface.

## Princípios obrigatórios

1. O Mestre da campanha é a autoridade máxima sobre campanhas, NPCs, missões, objetivos, recompensas e conteúdo oficial.
2. Jogadores nunca podem apagar campanhas, criar/editar NPCs oficiais, publicar missões, alterar objetivos oficiais, concluir missões em nome do Mestre ou conceder recompensas.
3. Todas as operações validam usuário autenticado, papel de Mestre daquela sala e vínculo do registro com a mesma sala.
4. Todas as mutações importantes geram auditoria em `audit_log`.
5. Exclusão de campanha é permanente e destrutiva; exigir confirmação explícita e execução transacional no backend.
6. Não usar exclusão em cascata sem revisar e declarar exatamente quais dados serão removidos. Preservar a integridade e evitar registros órfãos.
7. Interface em pt-BR, responsiva, com estados de carregamento, erro, vazio e confirmação.

## 1. Apagar campanhas

### Backend

Criar RPC `delete_room(_room_id UUID, _confirmation_name TEXT)`, disponível exclusivamente ao Mestre proprietário da campanha.

A função deve:
- Exigir `auth.uid()` e validar que o usuário é o Mestre da sala.
- Validar que `_confirmation_name` corresponde exatamente ao nome atual da campanha, após trim, para reduzir exclusões acidentais.
- Executar em transação única.
- Revogar/invalidar convites pendentes e remover associações de membros da sala.
- Remover os dados pertencentes exclusivamente à sala: personagens, introduções, progressão, NPCs, missões, objetivos, atribuições, locais, organizações, vínculos organizacionais, viagens, eventos, crônicas, relógio, eventos do relógio e demais registros dependentes adicionados pelo projeto.
- Respeitar FKs e dependências; remover primeiro filhos e depois a sala, ou configurar cascatas revisadas. Não remover perfis de usuário nem dados de outras campanhas.
- Gravar auditoria de exclusão em uma tabela/log que sobreviva à exclusão da sala, contendo ID da sala, nome, Mestre, data e resumo. Se `audit_log.room_id` impedir a remoção da sala, gravar o evento antes da exclusão em um registro global/arquivo de auditoria sem FK destrutiva.
- Retornar sucesso apenas após concluir a transação; qualquer falha deve reverter tudo.

Aplicar RLS para impedir DELETE direto pelo cliente em `rooms` e tabelas dependentes. A RPC deve ser SECURITY DEFINER somente se necessário, com `search_path` fixo e validações explícitas; conceder EXECUTE apenas a authenticated. Não confiar em esconder o botão no frontend.

### Interface

Na Central de gestão da campanha, adicionar ação destrutiva “Apagar campanha” junto dos controles de estado.
- Abrir modal de confirmação mostrando nome e aviso de que personagens, NPCs, missões, histórico e dados daquela campanha serão apagados.
- Exigir que o Mestre digite o nome exato da campanha.
- Desabilitar confirmar durante a execução.
- Chamar somente a RPC `delete_room`; não executar `.delete()` direto em `rooms`.
- Em sucesso: limpar seleção, invalidar consultas de salas e convites e redirecionar/atualizar a lista.
- Em erro: manter a campanha e exibir mensagem retornada.
- Jogadores nunca recebem a ação.

## 2. NPCs (personagens não jogáveis)

Criar tabela `npcs`:
- `id` UUID PK; `room_id` FK rooms; `created_by` FK profiles.
- `name` TEXT obrigatório (2–100); `epithet` TEXT nullable; `description` TEXT; `personality` TEXT; `appearance` TEXT.
- `role` TEXT (ally, enemy, neutral, merchant, authority, crew, other).
- `status` TEXT (active, inactive, missing, deceased, unknown).
- `location_id` UUID nullable FK world_locations; `faction_id` UUID nullable FK organizations.
- `public_notes` TEXT; `private_notes` TEXT; `secrets` TEXT.
- `image_url` TEXT nullable; `visibility` TEXT (master_only, revealed).
- `created_at`, `updated_at`.

Se `world_locations` ou `organizations` ainda não existirem, criar as FKs na mesma etapa do schema ou deixar os campos relacionais nullable até as tabelas serem criadas; não criar referências quebradas.

Regras:
- Somente Mestre da sala cria, edita, arquiva e altera estado/localização/facção de NPC.
- Jogadores leem apenas NPCs com `visibility = revealed`, e somente os campos públicos. `private_notes` e `secrets` nunca devem ser enviados ao cliente de jogador; usar view/RPC de leitura pública separada ou política de coluna/endpoint seguro.
- NPC arquivado não é apagado automaticamente; permitir ao Mestre marcar como inativo, desaparecido ou falecido, preservando histórico.
- Validar sala de `location_id` e `faction_id` para impedir associações cruzadas.
- Auditar criação, edição, revelação, ocultação e mudança de estado.

RPCs sugeridas:
- `save_npc` para criar/editar, somente Mestre.
- `set_npc_visibility` para revelar/ocultar, somente Mestre.
- `set_npc_status` para alterar estado, somente Mestre.
- Leitura pública filtrada para jogadores, sem campos secretos.

### Interface

Na sala, adicionar área “NPCs”.
- Mestre: lista, busca, filtros por função/estado/local, formulário criar/editar, campos privados separados dos públicos, controle de revelação e imagem.
- Jogador: catálogo somente dos NPCs revelados, sem notas privadas, segredos ou controles de edição.
- Exibir nome, função, descrição pública, aparência e local conhecido.
- Não gerar NPC automaticamente por IA nem publicar conteúdo gerado sem decisão explícita do Mestre.

## 3. Missões principais e secundárias

Usar `missions`, `mission_objectives` e `mission_assignments` descritas em `lovable-world-systems-implementation.md`, ampliando `missions` com:
- `mission_category` TEXT obrigatório: `main` ou `side`.
- `priority` INTEGER default 0.
- `recommended_level` TEXT nullable.
- `location_id` UUID nullable FK world_locations.
- `parent_mission_id` UUID nullable FK missions, para encadear secundárias a uma principal; validar que a missão pai pertence à mesma sala.
- `failure_consequences` TEXT nullable.
- `completion_summary` TEXT nullable.
- `updated_by` FK profiles nullable.

Regras:
- Mestre cria rascunho, edita, publica, pausa/cancela, atribui e resolve missões.
- Categoria principal/secundária é definida pelo Mestre; uma missão secundária pode estar vinculada a uma principal, mas não precisa estar.
- Missões principais podem ter capítulos/etapas encadeadas; secundárias podem ser independentes ou ligadas a uma principal.
- Visibilidade deve ser respeitada: `master_only`, `selected_players`, `all_players`. Jogadores não podem consultar missões ocultas por API, não apenas por UI.
- Jogadores podem aceitar/recusar uma oferta atribuída e enviar uma atualização narrativa/proposta. Não podem alterar status oficial, objetivos, falha/conclusão nem recompensas.
- Mestre confirma objetivos e resultado final. Recompensas só são concedidas por ação explícita e autorizada; nunca conceder automaticamente ao marcar missão concluída.
- Não permitir atribuição a personagem de outra sala. Se personagens ainda não estiverem implementados, atribuir temporariamente a `player_user_id`.
- Datas e prazos usam relógio mundial da campanha quando disponível; não usar hora do dispositivo como fonte oficial.
- Auditar criação, edição, publicação, atribuição, resposta, mudanças de objetivo, conclusão, falha, cancelamento e concessão de recompensa.

RPCs:
- `save_mission`, `publish_mission`, `assign_mission`, `respond_mission_offer`, `resolve_mission_objective`, `resolve_mission`.
- Cada RPC deve validar papel, sala, status permitido e transição válida.
- Não aceitar `created_by`, `room_id`, recompensas concedidas ou status final como autoridade do cliente; derivar usuário e permissões no backend.

### Interface

**Painel do Mestre**
- Abas/filtros: Todas, Principais, Secundárias, Rascunhos, Ativas, Concluídas.
- Criar/editar missão com categoria, título, sinopse, descrição, objetivos ordenados, opcionalidade, visibilidade, jogadores/personagens atribuídos, local, prazo e resumo de recompensa.
- Permitir vincular uma missão secundária a uma principal.
- Pré-visualizar o que os jogadores verão antes de publicar.
- Ações separadas: salvar rascunho, publicar, pausar/cancelar e confirmar conclusão/falha.
- Registrar recompensas em etapa separada e auditada.

**Painel do Jogador**
- Listas de missões disponíveis, oferecidas, em andamento e concluídas.
- Mostrar categoria principal/secundária, objetivos públicos, prazo e recompensa descritiva.
- Ações limitadas a aceitar/recusar oferta e enviar atualização narrativa.
- Nunca mostrar notas privadas, consequências ocultas ou recompensas ainda não reveladas.

## 4. Integração com a sala

Adicionar módulos de NPCs e Missões na página `/sala/$roomId`, com experiência distinta por papel. O Mestre vê ferramentas administrativas; jogadores veem apenas conteúdo revelado/atribuído. Manter a sala como contexto de isolamento para todas as consultas e mutações.

## 5. Critérios de aceitação

- Jogador não consegue apagar sala, NPC ou missão por chamada direta.
- Mestre só apaga campanha que realmente controla e precisa confirmar digitando o nome exato.
- Exclusão de campanha não remove perfis nem registros de outras salas.
- Falha na exclusão reverte a transação inteira.
- Segredos de NPC nunca chegam à resposta de jogador.
- NPC oculto não aparece em busca, listagem, detalhes ou endpoints do jogador.
- Jogador não cria ou publica missão e não pode declarar missão concluída nem receber recompensa.
- Missões principais e secundárias são filtráveis, persistidas e isoladas por sala.
- Ações críticas geram auditoria.
- Tipos Supabase são regenerados pelo Lovable; nunca editados manualmente.
