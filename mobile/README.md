# System Fitness Mobile

Aplicativo Android e iOS com Expo SDK 58, Expo Router e TypeScript. Depois do login, contas novas configuram o perfil em quatro etapas. Contas com objetivo e métricas já preenchidos entram nas cinco abas do app. Perfil e metas diárias usam os dados da conta.

## Funcionalidades mobile implementadas

- **Dieta:** calendário semanal, metas e consumo de calorias/macronutrientes, gráfico de distribuição de macros, hidratação, busca unificada no Open Food Facts e no catálogo local/Gemini do backend, porção ajustável, criação e edição de refeições e alimentos, copiar/mover/remover alimentos, repetição em outra data, padrão local por conta e exportação do dia.
- **Treinos:** ficha semanal, catálogo do projeto combinado com API Ninjas quando a chave do backend está configurada, filtros por músculo/nome/equipamento/dificuldade, inclusão de exercícios, início/pausa/retomada/conclusão da sessão, registro/edição/remoção de séries e temporizador de descanso.
- **Evolução:** registro, edição e remoção de peso; 13 medidas corporais com data, validação, edição e remoção; histórico e gráfico semanal/mensal do peso; fotos privadas pela API, com captura/galeria, compressão no aparelho, prévia, limite de seis e exclusão.
- **Relatórios:** indicadores de dieta, hidratação e treino, comparação com o período anterior, gráficos de calorias/peso, volume por grupo muscular e compartilhamento CSV/PDF em períodos de 7, 30 ou 90 dias.
- **Conta:** cadastro, login, onboarding, perfil, metas e preferências do aplicativo.

Os fluxos autenticados dependem da disponibilidade da API Spring Boot. As telas usam os dados da conta e não substituem respostas da API por conteúdo de demonstração.

O onboarding grava metas revisáveis em `/usuarios/me/metas` e confirma o perfil em `/usuarios/me/metricas`. A data de nascimento é usada no formulário para calcular a idade enviada à API. Nível de atividade, dias de treino, país e peso-alvo são preferências locais separadas por conta e servidor.

## Ambiente

Copie `.env.example` para `.env.local` e preencha `EXPO_PUBLIC_APP_ENV` e `EXPO_PUBLIC_API_URL`. Informe a URL base acessível pelo dispositivo, incluindo eventual prefixo da API. A URL deve estar livre de credenciais, query e fragmento. Não coloque tokens ou senhas em variáveis `EXPO_PUBLIC_*`, pois os valores ficam no bundle.

A busca de produtos usa o endpoint público Search-a-licious do Open Food Facts. A integração de exercícios usa a variável `NINJAS_API_KEY` somente no backend; configure-a no ambiente do backend (incluindo Render) para habilitar os resultados externos. A API externa não cobre todos os grupos musculares da tela: para ombros, a tela mantém o catálogo local. Nunca coloque essa chave em `mobile/.env.local` ou em uma variável `EXPO_PUBLIC_*`.

Development aceita HTTP. Preview e production aceitam HTTPS, e production exige a URL durante o build. Em development e preview, o app abre sem a URL, mas login e cadastro ficam indisponíveis até configurar o endereço e reiniciar o Expo. O perfil development usa o development client. No EAS, configure a URL no ambiente correspondente ao perfil escolhido.

## Autenticação e persistência

- O cadastro usa `POST /usuarios`, com nome, e-mail e senha. Após a confirmação, entre com a conta criada.
- O login usa `POST /auth/login`. O app guarda o par de tokens no SecureStore, vinculado à URL configurada, e confirma a conta com `GET /usuarios/me`. O perfil permanece no cache em memória do TanStack Query.
- Ao reabrir o app, a sessão protegida só é liberada após validar o perfil. Um 401 autenticado pode acionar `POST /auth/refresh`. Requisições simultâneas compartilham a renovação e cada requisição é repetida no máximo uma vez.
- O timeout é de 75 segundos por tentativa HTTP, com margem para a [reativação da API no Render](https://render.com/docs/free#spinning-down-on-idle). Timeout, falha de rede e demais falhas transitórias preservam o par de tokens e permitem tentar novamente. Um 401 do refresh encerra a sessão e remove os tokens.
- Sair remove os tokens e o cache em memória. A API atual não oferece endpoint de revogação para logout.
- SecureStore atende Android e iOS. A autenticação requer o armazenamento seguro da plataforma. O AsyncStorage guarda preferências como tema e o modelo padrão de dieta separado por conta. O modelo salvo pode ser removido sem apagar refeições registradas no calendário.
- Recuperar a sessão significa retomar a conta previamente autenticada. A redefinição de senha tem fluxo próprio no backend e fica fora deste fluxo mobile.

As rotas estão documentadas no [contrato da API](docs/api-contract.md).

## Executar e validar

```sh
npm ci
npx expo start --dev-client
npm run typecheck
npm run lint
npm test
npx expo export --platform android
npx expo export --platform ios
```

Use um development build Android ou iOS para validar a autenticação com uma conta de teste autorizada. Os exports verificam os bundles, e os testes automatizados usam adaptadores locais em vez de realizar cadastro ou login no servidor.
