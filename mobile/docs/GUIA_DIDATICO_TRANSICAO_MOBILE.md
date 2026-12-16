# Guia didático: transição do System Fitness para mobile

Este guia descreve a estrutura mobile, o caminho dos dados e a sequência usada para migrar as telas do System Fitness web para React Native/Expo. A ideia é estudar a arquitetura e conseguir repetir o processo em futuras telas.

## 1. Os três projetos e seus papéis

Na raiz do repositório há três áreas principais:

| Pasta | Papel |
| --- | --- |
| `frontend/` | Aplicação web React existente. É referência funcional e visual; continua sendo preservada. |
| `backend/app_fitness-main/` | API Spring Boot, autenticação, regras de negócio e persistência. O mobile consome essa API. |
| `mobile/` | Aplicativo Android/iOS React Native com Expo. É a área de implementação da transição mobile. |

O app mobile não replica a interface web em HTML. Ele reutiliza as capacidades da API e apresenta fluxos adaptados a toque, tela pequena, teclado, permissões e navegação nativa.

## 2. Mapa de navegação do aplicativo

As rotas são definidas pelo Expo Router em `mobile/src/app/`:

| Rota no app | Arquivo | Função |
| --- | --- | --- |
| `/` | `src/app/index.tsx` | Decide para onde encaminhar durante a inicialização. |
| `/boas-vindas` | `src/app/boas-vindas.tsx` | Entrada e apresentação do aplicativo. |
| `/login` | `src/app/login.tsx` | Autenticação. |
| `/cadastro` | `src/app/cadastro.tsx` | Criação de conta pela API. |
| `/onboarding` | `src/app/onboarding.tsx` | Preferências, metas e métricas iniciais. |
| `/inicio` | `src/app/(abas)/inicio.tsx` | Resumo principal da conta. |
| `/dieta` | `src/app/(abas)/dieta.tsx` | Metas, refeições, alimentos e hidratação. |
| `/treinos` | `src/app/(abas)/treinos.tsx` | Fichas, catálogo, sessões e séries. |
| `/evolucao` | `src/app/(abas)/evolucao.tsx` | Peso, medidas e histórico corporal. |
| `/relatorios` | `src/app/(abas)/relatorios.tsx` | Comparações, gráficos e exportação de indicadores. |
| `/perfil` | `src/app/(abas)/perfil.tsx` | Dados da conta e perfil. |
| `/configuracoes` | `src/app/configuracoes.tsx` | Preferências do aplicativo. |

O grupo `(abas)` organiza as telas inferiores, sem aparecer no endereço da rota. A barra de abas fica em `mobile/src/app/(abas)/_layout.tsx`.

## 3. Caminho dos dados

O fluxo comum de uma tela é:

```text
Tela em src/app/
  → React Query (consulta, loading, erro e cache)
  → função de domínio em src/services/
  → apiClient autenticado
  → Controller Spring Boot
  → Service e Repository do backend
  → banco de dados
```

Na volta, os dados passam pelo parser do serviço mobile, são validados/conver­tidos para os tipos da aplicação e chegam à tela. Os dados pessoais vêm da sessão autenticada; não se deve substituir respostas do backend por listas fixas de demonstração.

### Infraestrutura importante

| Caminho | Responsabilidade |
| --- | --- |
| `mobile/src/contexts/AuthContext.tsx` | Estado de login, restauração da sessão e saída. |
| `mobile/src/contexts/ThemeContext.tsx` | Tema e aparência compartilhada. |
| `mobile/src/providers/AppProviders.tsx` | Provedores globais, incluindo React Query. |
| `mobile/src/services/api/` | Cliente HTTP, autenticação de requisições e erros de API. |
| `mobile/src/services/auth.ts` | Cadastro, login, renovação de token e consulta do usuário atual. |
| `mobile/src/services/fitness.ts` | Contratos e chamadas para dieta, treino e evolução. |
| `mobile/src/features/relatorios/report.ts` | Valida o contrato da API, calcula comparações e monta CSV/HTML do PDF. |
| `mobile/src/app/(abas)/relatorios.tsx` | Exibe os indicadores e gráficos e compartilha os arquivos no aparelho. |
| `mobile/src/components/evolucao/MedidasCorporais.tsx` | Formulário com data, edição e histórico dos registros corporais. |
| `mobile/src/components/evolucao/PesoCorporal.tsx` | Registro, edição, substituição por data e remoção do peso. |
| `mobile/src/features/evolucao/measurements.ts` | Os 13 campos e a validação compatível com os limites do backend. |
| `mobile/src/features/evolucao/weight.ts` | Formatação de data e validação do peso. |
| `mobile/src/services/profile.ts` | Metas, métricas e gravação do onboarding. |
| `mobile/src/hooks/useCurrentUser.ts` | Consulta/cache do usuário autenticado. |
| `mobile/src/components/auth/AuthScreen.tsx` | Campos, botões e mensagens padronizados. |
| `mobile/src/components/dashboard/PainelMobile.tsx` | Estrutura rolável e cartões usados nas telas protegidas. |
| `mobile/src/theme/` | Paletas, espaçamentos, tipografia e cores semânticas. |

## 4. Correspondência com o sistema web

As telas web servem para descobrir funcionalidades e regras existentes. Os caminhos mais úteis até agora são:

| Área | Referências web |
| --- | --- |
| Painel inicial | `frontend/src/pages/Dashboard/Home/` |
| Dieta | `frontend/src/pages/Dashboard/Dieta/` |
| Treinos | `frontend/src/pages/Dashboard/Treino/` |
| Evolução | `frontend/src/pages/Dashboard/Evolucao/` |
| Relatórios | `frontend/src/pages/Dashboard/Relatorios/` |
| Perfil | `frontend/src/pages/Dashboard/Perfil/` |

Antes de migrar um fluxo, leia a página, seus hooks/utilitários e o controller/DTO correspondente no backend. A referência ajuda a preservar o comportamento, mas o layout é redesenhado para celular.

## 5. Funcionalidades mobile mapeadas

### Conta e perfil

- Cadastro e login usam a API real.
- Tokens ficam no armazenamento seguro do dispositivo.
- A inicialização valida o usuário autenticado antes de abrir as abas.
- O onboarding salva metas e métricas no backend.
- A tela Perfil apresenta os dados da conta e permite sair.

### Dieta — `src/app/(abas)/dieta.tsx`

- Mostra um calendário semanal de domingo a sábado. As setas mudam a semana e tocar em um dia atualiza refeições e água para essa data.
- As consultas usam a data selecionada na chave do cache. Gravações de água e refeição invalidam o cache do dia ao qual pertencem.
- Soma os macronutrientes dos alimentos registrados.
- Mostra a distribuição de proteínas, carboidratos e gorduras logo abaixo do calendário. Cada fatia representa a proporção das gramas consumidas entre os três macros, não o percentual da meta diária.
- Lê proteína e gordura nos nomes JSON do contrato do backend (`proteina` e `gordura`) e mantém compatibilidade com respostas que usem os nomes no plural.
- Registra água e conclusão de refeição.
- Cria refeições e adiciona alimentos pela API autenticada. A busca por descrição chama `/api/alimentos/buscar`, que consulta o catálogo local do backend e usa Gemini como fallback. A busca por nome consulta o Open Food Facts; os valores vêm por 100 g, e a porção escolhida é convertida para os macros enviados à refeição.
- Analisa fotos de prato pela câmera ou galeria, reduz a imagem e envia `multipart/form-data` autenticado em `POST /refeicoes/analisar-foto` no campo `foto`. O usuário pode corrigir nome, porção, calorias e macros, remover itens e selecionar a refeição antes de salvar por `/refeicoes/{id}/alimentos`. Falha de rede, imagem acima de 10 MB ou indisponibilidade do Gemini aparece na própria tela.
- O modelo multimodal é definido no backend por `GEMINI_MODEL`; o padrão é `gemini-3.5-flash-lite`.
- Em cada alimento, oferece editar, mover para outra refeição do mesmo dia, copiar para outra refeição e remover. Mover adiciona no destino antes de remover da origem para evitar perda do registro se a cópia falhar.
- Os cartões de refeição começam recolhidos. O cabeçalho abre ou recolhe os alimentos; o resumo mostra calorias, horário, macros consumidos e a soma em gramas quando todas as porções estão informadas em gramas. O botão `+` abre a inclusão de alimento sem precisar expandir o cartão.
- Acima do cartão de refeições, oferece salvar o modelo padrão, gerenciar refeições, repetir refeições em outra data, exportar pelo menu de compartilhamento do Android e limpar as refeições do dia. A limpeza pede confirmação e mantém os registros de água.
- O modelo padrão é salvo no armazenamento local do aparelho, separado pelo ID da conta; o backend atual não possui endpoint de dieta padrão. A repetição cria refeições e alimentos através dos endpoints existentes.
- Exibe calorias dos últimos sete dias e histórico diário em cartões adaptados para celular, com filtros de semana, mês e trimestre. A série consolidada vem de `/relatorios/consolidado`; os macros são somados a partir das refeições reais de cada dia, com até cinco consultas simultâneas. Um dia cuja consulta falha mostra macros indisponíveis (`—`) e pode ser atualizado, sem converter falha em zero.
- Atualiza o cache após gravações.

Componentes desta tela:

| Caminho | Responsabilidade |
| --- | --- |
| `mobile/src/components/dieta/CalendarioSemanal.tsx` | Gera os sete dias em horário local, mantém a data escolhida e permite navegar por semana. |
| `mobile/src/components/dieta/DistribuicaoMacronutrientes.tsx` | Converte os totais reais de alimentos em segmentos do gráfico e legenda acessível. |
| `mobile/src/components/dieta/AnalisesHistoricoDieta.tsx` | Exibe o gráfico semanal de calorias e o histórico de refeições, macros, água e peso com períodos selecionáveis. |
| `mobile/src/app/(abas)/dieta.tsx` | Busca os dados da data selecionada e conecta calendário, hidratação, refeições e totais. |
| `mobile/src/services/meal-photo-analysis.ts` | Redimensiona e comprime a foto, envia o campo multipart autenticado e normaliza os alimentos analisados pelo backend. |
| `mobile/src/services/fitness.ts` | Centraliza leitura e operações autenticadas de refeições/alimentos, incluindo edição e exclusão. |
| `mobile/src/services/openFoodFacts.ts` | Busca produtos no Search-a-licious do Open Food Facts, normaliza nutrientes por 100 g, limita cada chamada a 8 segundos, guarda resultados por 60 segundos e respeita intervalo mínimo entre buscas. |

### Treinos — `src/app/(abas)/treinos.tsx`

- Lista a ficha semanal e permite criar ficha e selecionar exercícios do catálogo.
- Consulta sessão do dia e mantém o fluxo de iniciar, pausar, retomar e encerrar.
- Registra, edita, conclui e exclui séries.
- Usa a última execução para sugerir carga e repetições, quando há histórico.
- Filtra catálogo por músculo, nome, equipamento e dificuldade.
- Consulta `/api/catalogo-exercicios/musculo/{musculo}` pelo serviço autenticado e envia filtros de nome, equipamento e dificuldade. O backend combina o catálogo JSON local com API Ninjas quando `NINJAS_API_KEY` está configurada. O segredo permanece no backend; sem ele, o app continua usando o catálogo local. Como a API Ninjas não aceita o grupo "ombros", esse grupo consulta o catálogo local sem gerar uma chamada inválida ao provedor.
- Inclui cronômetro da sessão, descanso, progresso e confirmação de exclusão.

### Evolução — `src/app/(abas)/evolucao.tsx`

- Consulta histórico real de pesos e medidas.
- Registra, edita e remove pesos; a data pode ser digitada no formato `DD/MM/AAAA`, e um peso já cadastrado para a data pode ser substituído após confirmação.
- Registra até 13 medidas corporais; permite informar a data, editar e excluir registros.
- Campos: cintura, braço, perna, gordura, tórax, quadril, pescoço, braço direito/esquerdo, perna direita/esquerda e panturrilha direita/esquerda.
- Fluxo dos dados: a tela busca os registros em `fitness.ts`; o componente valida os valores por `measurements.ts` e grava com POST/PUT/DELETE autenticados. Após salvar ou remover, invalida a consulta de evolução para atualizar o histórico.
- Mostra registros recentes e variação de peso.
- Exibe gráfico de peso em períodos de 7 e 30 dias.
- Gerencia fotos privadas com os endpoints autenticados da API: escolher ou tirar, pré-visualizar, salvar e remover.
- Reduz as imagens a JPEG no aparelho e aplica os limites do backend: seis fotos e 1,5 MB por imagem.

### Falha encontrada ao listar fotos no Render

- A API retornou `500` porque a consulta JPA selecionava `evolucao_fotos.pose`, coluna ausente no PostgreSQL publicado (`SQLState 42703`).
- A migração `V11__evolucao_corporal_expandida.sql` já declarava essa coluna, mas o Flyway não estava habilitado; em produção o Hibernate usa `ddl-auto=validate`.
- A correção adiciona Flyway somente ao perfil de produção, registra uma baseline `V12` para bancos existentes e aplica a migration `V13` idempotente para completar os campos da V11 sem reaplicar a sequência histórica.
- O banco do Render só recebe essa correção quando o backend com as mudanças é implantado. A migration ainda precisa ser validada em um ambiente de PostgreSQL antes do deploy.

### Início — `src/app/(abas)/inicio.tsx`

- Resume metas/macros, água, refeições, ficha e sessão do dia, e peso recente.
- Oferece registros rápidos de água e atalhos para as abas relacionadas.
- Usa consultas e gravações existentes; se ainda não há registro, mostra estado vazio.
- A consulta de cada bloco é independente para que uma falha parcial não esconda os outros dados.

## 6. Controllers do backend consultados

Os endpoints usados pelas telas pertencem principalmente a:

| Controller | Arquivo | Exemplos de recursos |
| --- | --- | --- |
| Usuário | `backend/app_fitness-main/src/main/java/com/appfitness/controller/UsuarioController.java` | `/usuarios/me`, metas e métricas. |
| Refeição | `backend/app_fitness-main/src/main/java/com/appfitness/controller/RefeicaoController.java` | `/refeicoes/dia` e operações de refeição/alimento. |
| Hidratação | `backend/app_fitness-main/src/main/java/com/appfitness/controller/AguaRegistroController.java` | `/agua`. |
| Relatórios | `backend/app_fitness-main/src/main/java/com/appfitness/controller/RelatorioController.java` | `/relatorios/consolidado?dias=7|30|90`, série diária de calorias, água e peso. |
| Treino | `backend/app_fitness-main/src/main/java/com/appfitness/controller/TreinoController.java` | `/treinos`, treino por dia e exercícios da ficha. |
| Série | `backend/app_fitness-main/src/main/java/com/appfitness/controller/SerieController.java` | Sessões, séries e última execução. |
| Sessão | `backend/app_fitness-main/src/main/java/com/appfitness/controller/SessaoTreinoController.java` | Ciclo de execução e resumo da sessão. |
| Evolução | `backend/app_fitness-main/src/main/java/com/appfitness/controller/EvolucaoController.java` | `/evolucao/pesos`, `/medidas` e fotos. |
| Migrações do banco | `backend/app_fitness-main/src/main/resources/db/migration/` e `application.properties` | Flyway é ativado em produção; bases existentes usam baseline V12 e recebem V13. |

As regras de autorização e persistência continuam no backend. O cliente mobile não deve confiar apenas em filtros visuais para proteger dados.

## 7. Método para migrar uma nova tela

1. **Inventariar:** localizar a tela web, seus componentes, hooks, utilitários e regras.
2. **Confirmar o contrato:** ler controller, DTO e serviço backend. Registrar rota, campos, estados e erros HTTP reais.
3. **Mapear o fluxo do usuário:** listar entrada, carregamento, estados vazios, edição, sucesso, falha e retorno.
4. **Desenhar para mobile:** priorizar toque, rolagem, leitura, acessibilidade e teclado virtual.
5. **Conectar dados reais:** usar `services/`, tipos explícitos e cache React Query. Não adicionar mocks quando a API já fornece os dados.
6. **Tratar falhas:** mostrar mensagens compreensíveis e permitir repetir consultas que falharam.
7. **Validar:** TypeScript, lint e exportação Expo; quando o aparelho estiver conectado, conferir também no telefone.
8. **Registrar a etapa:** atualizar este guia com os caminhos alterados, decisões, validações e limitações.

## 8. Ambiente de desenvolvimento e comandos

Abra a pasta `mobile/` no terminal para executar comandos do aplicativo:

```powershell
Set-Location "C:\Users\robed\Downloads\Pós Digital PUC-RIO\Projeto_Spring\fullstack-system-fitness\mobile"
npm run typecheck
npm run lint
npx expo export --platform android
```

O último comando gera um bundle exportado. Ele não cria, por si só, um APK instalável.

Para confirmar a conexão USB com Android:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices
```

Para usar o USB como caminho local do Expo Go, o ADB encaminha a porta do computador para o telefone:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse tcp:8082 tcp:8082
npx expo start --localhost --port 8082 --go
```

Para abrir o Expo Go pela rede Wi-Fi, conecte computador e telefone à mesma rede e inicie:

```powershell
npx expo start --lan --port 8082 --go
```

Nesta máquina, o endereço anunciado nesta sessão é `exp://192.168.15.146:8082`. Se o ADB não listar o telefone, abra esse endereço pelo Expo Go; o endpoint local `/status` confirma `packager-status:running`.

Para conferir as telas no navegador do computador (útil quando não há aparelho/emulador conectado), inicie uma sessão web separada:

```powershell
npx expo start --web --port 8083
```

Abra `http://localhost:8083`. A prévia web ajuda a revisar a interface e os fluxos, mas não substitui a validação nativa de Android, SecureStore, teclado e permissões.

O histórico de validação em aparelho físico está registrado por data na seção 9. O ADB pode não listar o telefone em todas as sessões; confirme com `adb devices` antes de usar `adb reverse`.

## 9. Validações registradas

Na retomada do trabalho mobile em 3 de dezembro de 2026:

- `npm run typecheck`: passou.
- `npm run lint`: passou sem avisos após padronizar um tipo no resumo da tela Início.
- `npx expo export --platform android`: passou.
- `npm test -- --runInBand`: 6 suítes e 40 testes passaram. Os testes de autenticação cobrem a repetição automática de timeout, a preservação dos tokens e a tentativa manual.
- ADB reconheceu o Samsung SM-A075M e iniciou a versão Expo Go pelo encaminhamento USB da porta 8082.
- A restauração inicial demorou porque o Render exibiu `Application Loading` e `Service waking up`. Após o serviço iniciar, o app validou a sessão e abriu a tela Início no telefone.
- O navegador do próprio telefone também chegou à API. A rota protegida respondeu sem autenticação e a sessão do app, com os tokens já guardados no dispositivo, foi validada separadamente pelo fluxo normal. Nenhum token foi lido ou exibido, e nenhum dado de teste foi gravado.
- O endereço público resolveu DNS e aceitou conexão TCP/443; isso ainda não confirma a restauração com a conta autenticada.
- A restauração de sessão repete uma vez erros transitórios de rede/timeout, mantendo os tokens; respostas HTTP como `401` não são repetidas. O botão de nova tentativa continua disponível.
- No computador, `GET /usuarios/me` sem token respondeu `401` em menos de um segundo: a API estava acessível, mas essa verificação não valida a sessão da conta.
- O ADB segue reconhecendo o telefone físico. O aviso de instalação AEHD se refere apenas à aceleração dos emuladores virtuais e não bloqueia a execução pelo USB.
- A prévia web local respondeu `200` em `http://localhost:8083`; o fluxo autenticado foi confirmado no Android físico.
- Etapa Dieta — calendário: no Samsung, selecionar sexta-feira mudou o resumo para aquela data; a seleção foi restaurada para hoje.
- Etapa Dieta — gráfico: a primeira prévia mostrou apenas carboidratos. A auditoria do DTO identificou que o backend envia proteína e gordura no singular; o parser foi corrigido. A tela atual mostrou 99,2 g de proteínas, 217,0 g de carboidratos e 26,0 g de gorduras (342,2 g no total).
- Etapa Dieta — ações: o menu de gerenciamento e o menu por alimento foram abertos no Samsung para inspeção visual. O formulário de edição foi fechado sem salvar. Nenhuma refeição ou alimento foi alterado/excluído durante essa inspeção.
- `npm run typecheck`, `npm run lint` e `npx expo export --platform android` passaram após a implementação atual. Não foram executados testes Jest nesta etapa.
- O guia está em `mobile/docs/GUIA_DIDATICO_TRANSICAO_MOBILE.md`.
- Não foi feito commit nem push.
- Não foram gravados dados de teste no aparelho.

Na etapa de análises e histórico da Dieta, em 5 de dezembro de 2026:

- `npm run typecheck`: passou.
- `npm run lint`: passou sem avisos.
- `npx expo export --platform android`: passou; bundle Android gerado em `mobile/dist/`.
- O gráfico semanal e o histórico usam o relatório consolidado existente. Para preencher os macros do histórico, o mobile consulta as refeições diárias com no máximo cinco chamadas simultâneas; falhas parciais aparecem como macros indisponíveis e têm ação de atualização.
- O Samsung SM-A075M foi reconhecido pelo ADB. Não fiz gravações de refeições, água ou peso para validar os gráficos.
- Não foram executados testes automatizados nesta etapa.
- Não foi feito commit nem push.

### Relatórios mobile

- A tela usa o endpoint real GET /relatorios/consolidado com os períodos aceitos pelo backend: 7, 30 ou 90 dias.
- O parser em mobile/src/features/relatorios/report.ts valida datas, indicadores, série diária e volume por grupo muscular antes de exibir a resposta.
- Os cartões comparam as métricas atuais com o período anterior; os gráficos mostram calorias diárias e pesos registrados.
- O CSV é criado no cache do aparelho e compartilhado como arquivo. O PDF é renderizado a partir de HTML com expo-print e compartilhado pelo menu nativo.
- O acesso começa no cartão de apresentação da tela Início. A tela não adiciona um sexto botão à barra, que mantém as cinco áreas principais.
- A função do backend está em backend/app_fitness-main/src/main/java/com/appfitness/controller/RelatorioController.java. A tela web correspondente está em frontend/src/pages/Dashboard/Relatorios/.

## 10. Integração de catálogos externos — 11 de dezembro de 2026

### Alimentos

1. A tela `mobile/src/app/(abas)/dieta.tsx` inicia as duas buscas juntas: Open Food Facts e a busca do sistema.
2. `mobile/src/services/openFoodFacts.ts` consulta o Search-a-licious do Open Food Facts. Ele converte os nutrientes para uma base de 100 g; a tela recalcula os valores para a porção selecionada e salva pelo endpoint autenticado de alimentos da refeição.
3. `mobile/src/services/fitness.ts` chama `/api/alimentos/buscar`. No backend, `AlimentoBuscaController` consulta primeiro o catálogo local e usa Gemini como alternativa. A chave do Gemini fica somente no backend.
4. Cada fonte apresenta seus resultados e erros separadamente. Se uma busca externa falhar, os resultados da outra continuam acessíveis.

### Exercícios

1. A tela `mobile/src/app/(abas)/treinos.tsx` consulta o catálogo pelo método `buscarCatalogoExercicios` em `mobile/src/services/fitness.ts`.
2. `CatalogoExercicioController` encaminha a busca para `CatalogoLocalService`, que mantém em memória o JSON local e combina resultados externos sem duplicar exercícios por nome.
3. `ApiNinjasExercicioService` chama `https://api.api-ninjas.com/v1/exercises` pelo backend. A API retorna até cinco correspondências por consulta; o catálogo local continua disponível como complemento e fallback.
4. Configure `NINJAS_API_KEY` nas variáveis do serviço backend no Render e publique o backend para habilitar a busca externa em produção. A chave local em `backend/app_fitness-main/.env` não é enviada ao Render nem ao aplicativo.
5. O provedor não aceita o grupo muscular "ombros". Nesse caso o backend consulta apenas o catálogo local, sem enviar uma chamada inválida.

### Retomada e validação

- A compilação Java do backend passou com Java 21 (`maven.test.skip=true`); testes automatizados não foram executados nesta retomada.
- A API pública do Render respondeu `401` à consulta não autenticada do catálogo depois de acordar. Isso confirma que o host voltou a responder, mas não valida uma consulta autenticada nem confirma que o backend com API Ninjas já foi publicado.
- A primeira chamada expirou aos 25 segundos durante o despertar da instância gratuita. Faça a primeira tentativa no telefone e aguarde até a API responder; se a falha persistir, tente de novo após o serviço estar acordado.
- Na última captura do Render enviada, o serviço estava ligado à branch `fix/deploy-render`; o workspace local está na branch `chore/limpeza-estrutural`. As alterações locais precisam chegar à branch configurada no Render antes de publicar. Nenhum commit ou push foi feito nesta retomada.
- Próxima validação funcional: após publicar o backend com `NINJAS_API_KEY`, abrir Treinos no Android, consultar um grupo suportado como peitoral, buscar por nome, testar equipamento/dificuldade e adicionar o resultado à ficha. Em Dieta, consultar um alimento em ambas as fontes e conferir a conversão da porção antes de gravar.

### Análise de prato por foto — 13 de dezembro de 2026

1. A tela `mobile/src/app/(abas)/dieta.tsx` abre a câmera ou a galeria pelo `expo-image-picker`, mostra a prévia e permite revisar os alimentos antes de salvá-los.
2. `mobile/src/services/meal-photo-analysis.ts` reduz a imagem para JPEG, adiciona o arquivo ao `FormData` com o campo `foto` e chama `POST /refeicoes/analisar-foto` pelo cliente autenticado. O Axios deixa o runtime do Android definir o boundary multipart; a aplicação não fixa manualmente o cabeçalho.
3. `backend/app_fitness-main/src/main/java/com/appfitness/controller/RefeicaoController.java` recebe `@RequestParam("foto") MultipartFile` na rota autenticada `POST /refeicoes/analisar-foto` e valida o formato.
4. `GeminiVisionService` envia a imagem ao Gemini usando `GEMINI_MODEL` ou `gemini-3.5-flash-lite`. Falhas do provedor retornam 502; uma resposta válida sem alimentos retorna 422 com orientação para tirar uma foto mais nítida. A falha antiga no branch de produção virava `200 []`, escondendo indisponibilidade do modelo como “nenhum alimento reconhecido”.
5. As alterações deste ajuste estão no workspace. O Render segue ligado a `fix/deploy-render`; o código local está em `chore/limpeza-estrutural`. A correção do backend ainda não foi publicada e o telefone continuará usando a versão antiga até o backend receber a atualização.

## 11. Perfil, horários das refeições e hidratação — 15 de dezembro de 2026

### Perfil e segurança

- `mobile/src/app/(abas)/perfil.tsx` apresenta foto da conta, permite escolher uma imagem na galeria ou tirar uma foto, mostra a prévia e envia somente depois da confirmação em “Salvar foto de perfil”. A imagem é recortada para quadrado e reduzida antes do envio; o usuário pode descartar a seleção ou remover a foto salva.
- `mobile/src/services/profile-photo.ts` consulta, envia e remove a foto pelos endpoints autenticados `GET /usuarios/me/foto`, `PUT /usuarios/me/foto` e `DELETE /usuarios/me/foto`. O upload usa `multipart/form-data` com o campo `foto`.
- `backend/app_fitness-main/src/main/java/com/appfitness/controller/UsuarioController.java` limita essas operações ao usuário da sessão. `UsuarioService.java` valida o conteúdo JPEG/PNG, tamanho e dimensões antes de gravar.
- `backend/app_fitness-main/src/main/resources/db/migration/V15__add_usuario_foto_perfil.sql` adiciona `usuarios.foto_perfil_src`. `Usuario.getFotoPerfilSrc()` tem `@JsonIgnore` para impedir que a imagem seja copiada para a resposta comum de `/usuarios/me`.
- As configurações exibem os controles já existentes para trocar a senha, exportar dados, excluir conta e sair, junto com as regras de autenticação e confirmação. Não há fluxo de alteração de e-mail no aplicativo.
- “Objetivos” é um painel recolhível em Perfil; fechado, ele ainda mostra o objetivo atual. Abrir a seção permite editar e salvar junto ao restante do perfil.

### Horários e água

- `mobile/src/features/dieta/meal-time.ts` contém sugestões de 08:00 (café da manhã), 12:00 (almoço), 16:00 (lanche) e 20:00 (jantar), máscara `HH:mm` e validação de horário.
- `mobile/src/app/(abas)/dieta.tsx` apresenta os horários sugeridos ao criar refeição. A pessoa pode escolher um atalho ou digitar outro; o campo continua opcional. Criação e edição rejeitam horários fora de `00:00–23:59`.
- O cartão de água usa fundo e botões mais discretos, conserva os atalhos 200, 300 e 500 ml e oferece “Adicionar quantidade manual”. A gravação usa `POST /agua` com `diaReferencia`, `quantidadeMl` e `origem: manual`; a validação respeita o limite do serviço backend (1 a 5.000 ml por registro).
- O formulário manual valida mililitros antes de enviar, informa erros na tela e atualiza o resumo do dia após a resposta da API.

### Validação desta etapa

- `npm run typecheck`: passou.
- `npm run lint`: passou sem erros ou avisos.
- `npx expo export --platform android`: passou; o Metro agrupou 4.103 módulos e gerou o bundle Android em `mobile/dist/`.
- `mvn -q -DskipTests compile` com Java 21: passou. Não foram executados testes automatizados nesta etapa.
- A validação visual no Samsung ainda está pendente. A alteração de foto exige que a migration V15 seja aplicada no banco antes de funcionar em produção.
- Nenhum commit ou push foi feito.

### Validação da retomada — 13 de dezembro de 2026

- `npm test -- --runInBand`: 13 suítes e 63 testes passaram; dois testes cobrem compressão, envio multipart e parsing da resposta da análise de foto (`src/services/meal-photo-analysis.test.ts`).
- `npm run typecheck` e `npm run lint`: passaram. `npx expo install --check` confirmou que as dependências estão alinhadas ao Expo SDK 58; `jest-expo` foi movido para `devDependencies` e atualizado para `58.0.16`.
- `npx expo export --platform android` passou antes do alinhamento final de dependências. O Metro foi reiniciado com cache limpo e está ativo em `exp://192.168.15.146:8082`; a rota `/status` respondeu `packager-status:running` pela rede local.
- `mvn test` com Java 21: 65 testes passaram, sem falhas ou erros.
- A validação com PostgreSQL local encontrou e corrigiu dois bloqueios: faltava `spring-boot-starter-flyway` para registrar o auto-config do Flyway no Spring Boot 4, e `usuarios.peso/altura` usavam `numeric(5,2)` enquanto `Usuario` declara `Double`. A migration V14 alinha os tipos; em banco temporário vazio, V1–V14 foram aplicadas, o Hibernate validou o schema, o backend iniciou e `/actuator/health` retornou `UP`. O banco temporário foi removido ao fim.
- O Samsung apareceu no ADB e depois desconectou. Mesmo assim, o Expo Go acessou o Metro por Wi‑Fi e o bundle Android compilou 2.162 módulos; a primeira compilação limpa levou cerca de 201 segundos.
- A chamada inicial ao Render expirou durante o despertar da instância. Depois, `/actuator/health` respondeu `200`; sem JWT, `/usuarios/me` respondeu `401`, conforme esperado. O `POST /auth/login` do telefone também retornou `401`; o mobile e o DTO Spring usam os campos `email` e `password`, então a confirmação de login depende das credenciais da conta, sem compartilhá-las no chat.
- O usuário confirmou que conseguiu entrar e chegou ao onboarding. Um `POST /usuarios -> 409` do Metro corresponde a e-mail já cadastrado; onboarding agora é o próximo teste manual, incluindo seletor de nascimento, teclado numérico e persistência das métricas.
- As chaves Gemini e API Ninjas estão configuradas no `.env` local, mas sua presença/configuração no Render não foi confirmada. Nenhum valor de chave foi registrado neste guia.
- O workspace continua na branch `chore/limpeza-estrutural`, com mudanças locais sem commit. `fix/deploy-render` é ancestral do `HEAD`, mas o Render ainda precisa receber as alterações locais na branch que acompanha. Nenhum commit, push ou deploy foi feito.

## 11. Vocabulário rápido

- **Rota:** caminho de navegação que abre uma tela, como `/treinos`.
- **Controller:** ponto de entrada HTTP no Spring Boot.
- **DTO:** formato dos dados que entram ou saem da API.
- **Service:** aplicação das regras de negócio no backend ou chamada de domínio no mobile.
- **Repository:** acesso do backend ao banco de dados.
- **Query/cache:** carregamento e reaproveitamento de dados no cliente.
- **Estado vazio:** resposta correta quando ainda não existe registro do usuário.
- **Export Expo:** bundle de JavaScript/assets para a plataforma; não equivale a APK/AAB instalado.

## 12. Retomada de 14 de dezembro de 2026

- A inspeção atual encontrou as rotas de Início, Dieta, Treinos, Evolução, Relatórios e Perfil em `mobile/src/app/(abas)/`, além de autenticação e configurações fora da barra inferior.
- O projeto usa Expo SDK 58, Expo Router, React Query, cliente Axios autenticado e armazenamento seguro. A seleção de imagens usa `expo-image-picker`; análise de prato usa `meal-photo-analysis.ts`.
- O conteúdo desta guia foi revisado para refletir as implementações atuais de Dieta, Treinos, Perfil, Evolução e Relatórios, inclusive a posição do gráfico de macronutrientes abaixo das refeições.
- Nesta retomada o ADB não listou aparelho conectado. O Expo Go compilou 4.282 módulos; o servidor responde por Wi-Fi em `exp://192.168.15.146:8082`, confirmado por `/status`.
- `npm run typecheck`, `npm run lint`, `npm test -- --runInBand` (13 suítes e 63 testes) e `npx expo export --platform android` passaram nesta retomada. A exportação verifica o bundle Android, mas não substitui a conferência visual em aparelho.
- `mvn test` passou com Java 21: 70 testes, sem falhas ou erros. A primeira tentativa usou o `JAVA_HOME` padrão do computador (Java 17) e não conseguiu executar classes compiladas para Java 21; o teste foi repetido com o JDK 21 disponível, sem alterar a configuração global do computador.
- A primeira verificação GET `/actuator/health` no Render excedeu 45 segundos durante o despertar da instância; a repetição respondeu HTTP 200 com `status: UP`. A API ficou acessível nesta retomada, mas o telefone ainda precisa confirmar a restauração da sessão autenticada.
- A pasta `mobile/` aparece como não rastreada no Git neste workspace. As alterações estão presentes localmente; para registrá-las no histórico do projeto, será necessário adicioná-las e criar commit.
