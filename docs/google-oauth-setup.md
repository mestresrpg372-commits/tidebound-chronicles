# Login com Google — configuração necessária

A interface de autenticação já chama Supabase Auth com `signInWithOAuth({ provider: "google" })` e retorna para `/painel`.

## Configuração obrigatória fora do código

O botão só funcionará depois de habilitar Google como provedor no Supabase/Lovable Cloud:

1. No Google Cloud Console, criar/selecionar um projeto e configurar a tela de consentimento OAuth.
2. Criar credenciais OAuth do tipo **Web application**.
3. No Supabase Dashboard, abrir **Authentication → Providers → Google** e habilitar o provedor.
4. Copiar o Client ID e Client Secret do Google para os campos do provedor Google no Supabase. Não colocar esses segredos no GitHub, no frontend ou em variáveis públicas.
5. Copiar do painel do Supabase a URL de callback OAuth exibida para o provedor e adicioná-la como **Authorized redirect URI** nas credenciais OAuth do Google.
6. Em **Authentication → URL Configuration**, configurar a URL pública do site como Site URL e permitir a URL de retorno do site (incluindo `/painel`) na lista de Redirect URLs.
7. Salvar e testar login e cadastro em uma janela privada.

## Comportamento

- A autenticação é gerenciada pelo Supabase Auth; o site não recebe nem armazena a senha Google.
- Após autorização, o Supabase retorna o usuário para `/painel`.
- O papel Mestre continua vindo do sistema de papéis já existente. Entrar com Google **não** concede privilégios de Mestre.
- Contas com mesmo e-mail devem seguir as regras de vinculação de identidade do Supabase; não criar uma segunda conta manualmente nem confiar apenas no e-mail informado pelo cliente.
- Não armazenar Client Secret no repositório.

## Critério de conclusão

Considerar concluído somente depois de habilitar o provedor, cadastrar callback e URLs autorizadas, testar login novo e login de conta existente e confirmar que a autorização Mestre/Jogador continua correta.
