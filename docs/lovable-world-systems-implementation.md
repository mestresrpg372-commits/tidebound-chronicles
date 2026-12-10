# Implementação dos sistemas centrais do mundo

> Documento de implementação para o Lovable. O banco é gerenciado pelo Lovable: não criar nem editar migrations, schema ou tipos gerados manualmente no GitHub. Esta especificação complementa `lovable-character-system-implementation.md`.

## Princípios obrigatórios

1. O Mestre da sala é a autoridade final sobre o conteúdo oficial. O sistema registra e executa decisões; não decide sozinho o cânone.
2. Jogadores só podem propor conteúdo nos campos explicitamente permitidos. Não podem criar ilhas oficiais, missões, eventos, recompensas ou alterações do relógio mundial.
3. Todo dado pertence a uma sala. Consultas e mutações devem validar a sala e a associação ativa; não pode haver vazamento entre campanhas.
4. Campanhas pausadas ou encerradas são somente leitura para jogadores. O Mestre pode consultar e administrar o estado conforme as permissões existentes.
5. Toda mutação relevante deve gerar registro em `audit_log`, com sala, ator, ação, entidade e data.
6. Não usar armazenamento local como fonte de verdade. React Query pode manter cache; o banco é persistência. Realtime é complementar, nunca requisito para salvar.
7. Interface em português brasileiro, responsiva para celular e desktop, com estados de carregamento, vazio, erro e confirmação.

## 1. Crônicas e acontecimentos oficiais

Criar tabela `chronicle_entries`:
- `id` UUID PK; `room_id` FK rooms; `created_by` FK profiles.
- `title` TEXT (2–120); `content` TEXT; `entry_type` TEXT (story, discovery, battle, political, world_event, other).
- `visibility` TEXT (all_players, master_only); `status` TEXT (draft, published, archived).
- `occurred_at_world` TIMESTAMPTZ nullable; `created_at`, `updated_at`, `published_at`.
- Índices por room_id, status, occurred_at_world e created_at.

Regras:
- Apenas Mestre da sala cria, edita, publica, arquiva e altera visibilidade de crônicas oficiais.
- Jogadores só leem publicadas com visibilidade all_players.
- Rascunhos e entradas master_only só aparecem ao Mestre.
- Publicação é explícita. Uma proposta ou texto gerado por IA nunca vira crônica automaticamente.
- RPCs: `save_chronicle_draft`, `publish_chronicle_entry`, `archive_chronicle_entry`. Validar auth.uid(), papel de Mestre da sala e estado da campanha.
- Registrar criação, edição, publicação e arquivamento no audit_log.

UI:
- Aba Crônicas com linha do tempo, filtros por tipo e busca.
- Mestre tem editor, pré-visualização, salvar rascunho, publicar e arquivar.
- Jogador tem leitura das entradas liberadas, sem controles administrativos.

## 2. Geografia, ilhas e organizações

Criar `world_locations`:
- `id` UUID PK, `room_id` FK rooms, `name` TEXT, `location_type` TEXT (island, port, sea, region, landmark), `description` TEXT.
- `region_name` TEXT nullable, `coordinates_x` NUMERIC nullable, `coordinates_y` NUMERIC nullable.
- `discovery_status` TEXT (hidden, rumored, discovered), `visibility` TEXT (master_only, discovered_players, all_players).
- `created_by`, `created_at`, `updated_at`.
- Coordenadas são relativas ao mapa da campanha, não localização real.

Criar `organizations`:
- `id` UUID PK, `room_id` FK rooms, `name` TEXT, `description` TEXT, `organization_type` TEXT, `status` TEXT (active, inactive, secret), `visibility` TEXT, `created_at`, `updated_at`.

Criar `organization_memberships`:
- `id` UUID PK, `organization_id` FK organizations, `character_id` FK characters nullable, `player_user_id` FK profiles nullable, `rank_title` TEXT nullable, `joined_at`, `left_at` nullable.
- Impedir associação cruzada entre salas. Definir unicidade coerente para membros ativos.

Regras:
- Mestre cria, edita, oculta, revela e arquiva locais e organizações.
- Jogador lê somente conteúdo cuja visibilidade permita acesso.
- Descoberta por jogador deve ser registrada como evento/proposta; não muda automaticamente o estado global do local.
- Não permitir coordenadas arbitrárias fora dos limites definidos para o mapa.

UI:
- Mapa esquemático por campanha com zoom/pan acessível e alternativa em lista.
- Marcadores com nome e tipo apenas quando revelados ao jogador.
- Mestre pode posicionar, editar, ocultar e revelar marcadores.
- Organizações têm perfil, estado, relações e lista de membros visível conforme permissões.
- Não depender de tiles ou APIs externas pagas para o mapa básico.

## 3. Viagens e navegação marítima

Criar `voyages`:
- `id` UUID PK, `room_id` FK rooms, `origin_location_id` FK world_locations, `destination_location_id` FK world_locations.
- `status` TEXT (planned, in_progress, arrived, interrupted, cancelled).
- `started_at_world` TIMESTAMPTZ nullable, `estimated_duration_minutes` INTEGER nullable, `actual_arrival_at_world` TIMESTAMPTZ nullable.
- `vessel_name` TEXT nullable, `notes` TEXT nullable, `created_by`, `created_at`, `updated_at`.

Criar `voyage_events`:
- `id` UUID PK, `voyage_id` FK voyages, `event_type` TEXT, `title` TEXT, `description` TEXT, `occurred_at_world` TIMESTAMPTZ, `created_by`, `created_at`.
- Eventos de viagem são criados ou aprovados pelo Mestre. Não gerar perigos, combates ou recompensas aleatoriamente sem configuração e confirmação do Mestre.

Regras:
- Mestre planeja, inicia, interrompe, retoma, altera rota e confirma chegada.
- Jogadores podem consultar viagem ativa e enviar sugestões, mas não alterar origem, destino, duração ou estado.
- A duração é calculada por regras configuráveis da campanha (distância, embarcação, condições e modificadores definidos pelo Mestre). Exibir estimativa e deixar claro quando for estimativa.
- Não iniciar nem concluir viagem automaticamente com base no relógio do dispositivo.
- A chegada atualiza a localização da tripulação somente por ação transacional autorizada do Mestre.
- RPCs: `create_voyage`, `start_voyage`, `record_voyage_event`, `update_voyage_status`, `confirm_voyage_arrival`.

UI:
- Planejador de rota com origem/destino selecionáveis entre locais revelados.
- Cartão de viagem ativa, duração estimada, estado e eventos registrados.
- Linha do tempo de viagens anteriores.
- Controles administrativos só para Mestre.

## 4. Relógio e calendário mundial

Criar `room_world_clock` (uma linha por sala):
- `room_id` UUID PK/FK rooms.
- `world_now` TIMESTAMPTZ not null.
- `time_scale_numerator` INTEGER not null default 1; `time_scale_denominator` INTEGER not null default 1.
- `calendar_config` JSONB not null default '{}', contendo nomes e comprimentos de meses/dias e convenção de calendário.
- `is_paused` BOOLEAN not null default true.
- `updated_by` FK profiles; `updated_at`.

Criar `world_clock_events`:
- `id` UUID PK, `room_id` FK rooms, `event_type` TEXT (set_time, pause, resume, time_skip), `previous_time` TIMESTAMPTZ, `new_time` TIMESTAMPTZ, `reason` TEXT, `created_by`, `created_at`.

Regras:
- Mestre configura data/hora inicial, calendário, escala e pausa/retomada.
- Relógio não pode avançar no cliente nem usar a hora do celular como verdade.
- Avanços grandes de tempo exigem ação explícita do Mestre e motivo.
- Guardar histórico de cada mudança; não apagar eventos anteriores.
- Usar transações para atualizar o relógio e gravar o evento juntos.
- Envelhecimento de personagens deve ser calculado a partir do tempo mundial confirmado, usando a data de nascimento/idade inicial definida na ficha e regras específicas de raça. Não alterar idade retroativamente sem trilha de auditoria.
- RPCs: `initialize_world_clock`, `set_world_clock`, `pause_world_clock`, `resume_world_clock`, `advance_world_time`. Todas exclusivas do Mestre da sala.

UI:
- Relógio da campanha sempre visível na sala.
- Exibir data e hora do mundo, estado pausado/ativo e escala.
- Painel do Mestre para ajustar tempo, pausar, retomar e avançar período com confirmação e justificativa.
- Calendário de eventos e histórico de mudanças.

## 5. Missões e objetivos

Criar `missions`:
- `id` UUID PK, `room_id` FK rooms, `title` TEXT, `description` TEXT, `mission_type` TEXT.
- `status` TEXT (draft, available, in_progress, completed, failed, cancelled).
- `visibility` TEXT (master_only, selected_players, all_players).
- `reward_summary` TEXT nullable; `starts_at_world` TIMESTAMPTZ nullable; `deadline_world` TIMESTAMPTZ nullable.
- `created_by`, `created_at`, `updated_at`, `published_at`.

Criar `mission_assignments`:
- `id` UUID PK, `mission_id` FK missions, `character_id` FK characters nullable, `player_user_id` FK profiles nullable.
- `status` TEXT (offered, accepted, declined, completed, failed), `assigned_at`, `resolved_at` nullable.

Criar `mission_objectives`:
- `id` UUID PK, `mission_id` FK missions, `title` TEXT, `description` TEXT nullable, `sort_order` INTEGER, `is_optional` BOOLEAN default false.
- `status` TEXT (pending, completed, failed); `resolved_by` FK profiles nullable; `resolved_at` nullable.

Regras:
- Mestre cria, publica, atribui, altera objetivos e confirma resultados.
- Jogadores só veem missões liberadas/atribuídas a eles.
- Jogadores podem aceitar/recusar ofertas e enviar atualização narrativa, mas não declarar conclusão nem conceder recompensa.
- Recompensas só são aplicadas por uma função autorizada do Mestre, nunca por texto de missão ou estado enviado pelo cliente.
- RPCs: `save_mission`, `publish_mission`, `assign_mission`, `respond_mission_offer`, `resolve_mission_objective`, `resolve_mission`.

UI:
- Quadro de missões do jogador com disponíveis, ativas e concluídas.
- Painel do Mestre com editor, atribuições, objetivos e resolução.
- Mostrar recompensas como descrição até serem concedidas explicitamente.

## 6. Raças, idade e progressão temporal

Criar `race_definitions`:
- `id` UUID PK, `room_id` FK rooms, `name` TEXT, `description` TEXT.
- `aging_rate_numerator` INTEGER, `aging_rate_denominator` INTEGER.
- `growth_stages` JSONB, `lifespan_description` TEXT nullable, `is_selectable` BOOLEAN default true.
- `created_by`, `created_at`, `updated_at`.

Criar `character_age_events`:
- `id` UUID PK, `character_id` FK characters, `previous_age` NUMERIC, `new_age` NUMERIC, `world_time_at_change` TIMESTAMPTZ, `reason` TEXT, `created_at`.

Regras:
- Raças são definidas pelo Mestre em cada sala; não fixar raças de universo externo.
- Taxas de envelhecimento devem ser explícitas e versionadas. A regra aplicada a um personagem fica registrada para permitir explicar o cálculo.
- O sistema calcula idade a partir do relógio mundial e da regra de raça, mas mudanças de estágio com impacto de jogo precisam ser confirmadas pelo Mestre.
- Não permitir que jogador envie taxa de envelhecimento ou idade calculada como autoridade.
- Mudanças na definição de uma raça não reescrevem silenciosamente a idade passada de personagens.
- Integrar com o fluxo de ficha descrito no documento de personagens.

## 7. Painel do Mestre e navegação da sala

Organizar a experiência do Mestre em áreas claras:
1. Visão geral da sala.
2. Personagens e fila de aprovação.
3. Crônicas.
4. Mapa e locais.
5. Viagens.
6. Missões.
7. Organizações.
8. Raças e regras de envelhecimento.
9. Relógio mundial.
10. Participantes e convites.
11. Histórico/auditoria.
12. Configurações da campanha.

Para jogadores, mostrar apenas:
- Meu personagem e progressão liberada.
- Crônicas publicadas.
- Mapa e locais revelados.
- Viagem atual.
- Missões disponíveis/atribuídas.
- Organizações visíveis.
- Relógio mundial e informações públicas da sala.

Não renderizar controles administrativos e não confiar em ocultação visual como segurança: cada operação deve ser protegida por RLS/RPC no banco.

## 8. Ordem recomendada de implementação

1. Aplicar e validar o documento `lovable-character-system-implementation.md` (personagens e RPCs).
2. Implementar relógio mundial e calendário, pois viagens, idade e eventos dependem dele.
3. Implementar locais/mapa e organizações.
4. Implementar viagens e eventos de viagem.
5. Implementar missões e objetivos.
6. Implementar crônicas e conectar ações aprovadas ao histórico.
7. Implementar raças, envelhecimento e progressão, integrados ao relógio.
8. Completar painéis de Mestre/Jogador, realtime opcional e testes de permissões.

## 9. Critérios de aceitação

- Nenhum jogador consegue alterar o relógio, criar locais oficiais, publicar crônicas, conceder recompensas ou editar missão oficial.
- Mestre só administra dados de salas que realmente controla.
- Todas as consultas são isoladas por sala e respeitam visibilidade.
- Operações sensíveis são transacionais e auditadas.
- Uma viagem só muda localização após confirmação do Mestre.
- Relógio, calendário e envelhecimento usam estado do banco, nunca relógio do dispositivo.
- Missões e recompensas não são concluídas/concedidas automaticamente.
- Interface de Mestre e Jogador não expõe dados privados nem ações indevidas.
- Estados vazios, erros, carregamento, acessibilidade básica e layout móvel são tratados.
- Tipos Supabase regenerados pelo fluxo oficial após alterações de banco; nunca editados manualmente.
