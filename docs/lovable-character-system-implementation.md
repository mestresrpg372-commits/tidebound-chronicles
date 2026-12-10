# Implementação do sistema de personagens no Lovable

> Este documento é uma instrução de implementação para o editor Lovable. O banco deste projeto é gerenciado pelo Lovable: não criar migrations manualmente no repositório e não editar os tipos Supabase gerados à mão.

## Objetivo

Implementar o fluxo completo de personagens dentro de cada sala do GRAND LINE RPG. O Mestre da sala é a autoridade final. O sistema deve registrar e aplicar as decisões do Mestre; não deve aprovar automaticamente conteúdo criado por jogadores nem transformar conteúdo gerado em história oficial sem autorização.

## 1. Banco de dados

Criar as seguintes tabelas no schema public, com UUIDs, timestamps e chaves estrangeiras adequadas:

### characters
- id UUID primary key.
- room_id UUID not null references rooms(id) on delete cascade.
- owner_id UUID not null references profiles(id).
- name TEXT not null, comprimento 2–60.
- age INTEGER not null, maior que zero.
- race TEXT not null.
- origin_text TEXT not null.
- appearance_text TEXT, personality_text TEXT, background_text TEXT.
- status TEXT not null default 'draft', permitido: draft, pending_review, approved, rejected.
- review_notes TEXT nullable.
- reviewed_by UUID nullable references profiles(id), reviewed_at TIMESTAMPTZ nullable.
- official_image_url TEXT nullable; só o Mestre da sala pode alterar.
- created_at e updated_at TIMESTAMPTZ not null default now().
- Índices para room_id, owner_id e status.
- Impedir duplicidade de personagem ativo por jogador/sala, a menos que uma configuração explícita da sala permita múltiplos personagens. Não confiar em configuração enviada pelo cliente.

### character_introductions
- id UUID primary key.
- character_id UUID not null references characters(id) on delete cascade.
- content TEXT not null.
- status TEXT not null default 'pending_master_approval', permitido: pending_master_approval, approved, rejected.
- generated_at TIMESTAMPTZ not null default now().
- reviewed_by UUID nullable references profiles(id), reviewed_at TIMESTAMPTZ nullable, review_notes TEXT nullable.
- Não publicar nem registrar como acontecimento oficial enquanto não aprovado pelo Mestre.

### character_progression
- character_id UUID primary key references characters(id) on delete cascade.
- available_points INTEGER not null default 0, nunca negativo.
- allocated_points JSONB not null default '{}'.
- skill_choices JSONB not null default '[]'.
- allowed_changes JSONB not null default '[]'.
- updated_at TIMESTAMPTZ not null default now().
- Valores e limites são definidos pelo Mestre ou por função confiável no banco; nunca aceitar total de pontos ou permissões arbitrárias do navegador.

## 2. Segurança e permissões

Habilitar RLS nas três tabelas. Usar as funções existentes is_room_master(_room) e is_room_member(_room), e validar também que a associação do jogador está ativa.

- Jogador ativo pode ler suas próprias fichas e criar/editar apenas a própria ficha em status draft.
- Jogador não pode mudar status, review_notes, reviewed_by, reviewed_at, official_image_url, nem editar campos protegidos após submissão.
- Jogador não pode ler fichas privadas de outros jogadores antes de a ficha ser aprovada. Mestre da sala pode ler todas as fichas daquela sala.
- Mestre da sala pode ler e revisar todas as fichas, aprovar/rejeitar, alterar imagem oficial e gerenciar a introdução proposta.
- Jogador nunca pode aprovar a própria ficha ou introdução.
- A progressão do jogador só pode ser alterada através de RPC validada no servidor, respeitando available_points, allowed_changes e pré-requisitos. Cliente não escolhe seu próprio limite de pontos.
- Acesso de um Mestre é específico à sala: ser Mestre global não deve conceder automaticamente acesso a qualquer sala se ele não for o Mestre daquela sala, salvo regra já existente explicitamente definida no banco.
- Garantir que UPDATE não permita mudar room_id, owner_id ou status por um jogador.
- Registrar ações relevantes em audit_log: character_created, character_submitted, character_approved, character_rejected, introduction_submitted, introduction_approved, introduction_rejected, official_character_image_changed e progression_granted.

## 3. RPCs transacionais obrigatórias

Criar funções SECURITY DEFINER somente quando necessário, com search_path fixo e validação explícita de auth.uid(). Não confiar em parâmetros de user_id enviados pelo cliente.

1. submit_character(_character UUID): confirmar que auth.uid() é owner, membro ativo da sala e personagem está draft; validar campos obrigatórios; mudar status para pending_review e gravar audit_log.
2. review_character(_character UUID, _approve BOOLEAN, _notes TEXT): confirmar is_room_master(room_id); atualizar status para approved ou rejected, reviewed_by = auth.uid(), reviewed_at = now(), notas; gravar audit_log.
3. review_character_introduction(_introduction UUID, _approve BOOLEAN, _notes TEXT): confirmar Mestre da sala do personagem; aprovar/rejeitar a introdução independentemente da ficha; gravar audit_log.
4. grant_character_progression(_character UUID, _points INTEGER, _allowed_changes JSONB): apenas Mestre da sala; validar pontos não negativos e lista de campos permitidos; atualizar progressão; gravar audit_log.
5. update_character_progression(_character UUID, _allocated_points JSONB, _skill_choices JSONB): apenas dono da ficha aprovada; validar no servidor cada chave permitida, limites de pontos e pré-requisitos; não aceitar alterações de available_points nem allowed_changes.
6. set_official_character_image(_character UUID, _image_url TEXT): apenas Mestre da sala; validar URL/origem de armazenamento permitida; gravar audit_log.

As operações devem ser atômicas. Revogar privilégios EXECUTE de public/anon e conceder apenas a authenticated quando apropriado. Validar referências e impedir acesso cruzado entre salas.

## 4. Interface do jogador

Adicionar dentro da rota da sala, sem criar uma rota pública:
- Seção "Meu personagem" com estado claro: rascunho, aguardando análise, aprovado ou precisa de ajustes.
- Formulário guiado com nome, idade, raça, origem, aparência, personalidade e história.
- Salvar rascunho; validar campos e limites; botão "Enviar para análise".
- Após envio, bloquear edição dos campos protegidos e exibir feedback do Mestre.
- Se rejeitado, exibir notas e permitir editar/re-enviar conforme regra.
- Exibir a introdução proposta separadamente, com estado "aguardando autorização do Mestre". Não iniciar a narrativa automaticamente.
- Após aprovação, mostrar pontos disponíveis, alocações e habilidades. Renderizar controles apenas para os campos presentes em allowed_changes.

## 5. Interface do Mestre

Na sala, adicionar painel "Personagens":
- Lista de submissões pendentes e contagem.
- Visualização completa da ficha.
- Aprovar ou rejeitar com notas opcionais.
- Fila separada para aprovar/rejeitar introduções.
- Controles para imagem oficial.
- Conceder pontos e escolher quais campos o jogador poderá alterar.
- Lista de personagens aprovados.
- Mostrar estado vazio, carregamento, erros e confirmação de sucesso.
- Atualizar queries após cada ação.

## 6. Atualização em tempo real e experiência

- Usar React Query para leitura/cache e invalidar queries após mutações.
- Se a infraestrutura Realtime já estiver configurada, assinar alterações das fichas da sala e atualizar a interface. Não tornar o funcionamento dependente de Realtime.
- Manter layout responsivo para celular e desktop.
- Mensagens e labels em português brasileiro.
- Impedir ações em campanhas pausadas ou encerradas, exceto consulta e ações administrativas explicitamente permitidas ao Mestre.
- Não criar missões automáticas nem editar imagens do personagem por iniciativa do jogador.

## 7. Integração com geração de introdução

A geração de texto deve acontecer somente por Lovable AI gateway ou backend confiável. Nunca expor LOVABLE_API_KEY ou qualquer segredo no browser. A geração produz uma proposta pendente, não um fato canônico. O Mestre precisa aprovar explicitamente antes de a introdução ser usada.

## 8. Tipos e conclusão

Depois de criar tabelas, RPCs, políticas e eventuais configurações, regenerar os tipos Supabase pelo fluxo oficial do projeto. Não editar src/integrations/supabase/types.ts manualmente. Confirmar que a implementação está disponível no banco conectado e então integrar a UI da rota /sala/$roomId a esses objetos reais.

## Critérios de conclusão

- Jogador consegue criar, salvar e submeter uma ficha.
- Jogador não consegue aprovar a própria ficha nem alterar campos protegidos após submissão.
- Mestre da sala consegue aprovar/rejeitar com notas.
- Introdução fica pendente até aprovação independente do Mestre.
- Mestre controla imagem oficial, concessão de pontos e campos de progressão liberados.
- Jogador consegue gastar apenas os pontos e escolher apenas habilidades autorizadas.
- Acesso entre salas é isolado por RLS/RPC.
- Ações relevantes aparecem no histórico da campanha.
- Fluxos funcionam em celular e desktop, com estados de carregamento, erro e vazio.
