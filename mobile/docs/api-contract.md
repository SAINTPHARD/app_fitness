# Contrato real da API

Fonte: `backend/app_fitness-main/src/main/java/com/appfitness/controller`, os tipos importados pelos métodos desses controllers, `SecurityConfig` e `GlobalExceptionHandler`. Os nomes de DTOs abaixo são os tipos efetivamente usados na assinatura; vários controllers retornam entidades JPA, não DTOs dedicados.

## Semântica comum de autenticação e erros

| Módulo | Método HTTP | Endpoint | Autenticação necessária | Request DTO | Response DTO | Status de sucesso | Status de ausência legítima | Status de erro | Observações |
|---|---|---|---|---|---|---|---|---|---|
| Autenticação | POST | `/auth/login` | Não | `LoginDTO` (`email`, `password`) | `TokenDTO` (`token`, `refreshToken`, `email`) | 200 | — | 400, 401, 500 | Credencial inválida resulta em 401. |
| Autenticação | POST | `/auth/refresh` | Não | `RefreshTokenDTO` (`refreshToken`) | `TokenDTO` | 200 | — | 401, 500 | Refresh ausente, inválido, expirado ou sem usuário resulta em 401. |
| Recuperação de senha | POST | `/auth/password/forgot` | Não | `PasswordResetRequestDTO` | Mapa `message` | 202 | — | 400, 500 | Resposta não confirma se o e-mail existe. |
| Recuperação de senha | POST | `/auth/password/reset` | Não | `PasswordResetConfirmDTO` | Mapa `message` | 200 | — | 400, 404, 500 | Exige token e nova senha conforme DTO. |
| Erros comuns | — | Rotas protegidas | Sim, JWT | Conforme rota | `ErroRespostaDTO` em exceções tratadas | — | — | 400, 401, 403, 404, 409, 500 | 400 validação/JSON/dados inválidos; 401 não autenticado; 403 proprietário/permissão; 404 recurso inexistente; 409 duplicidade/conflito/confirmação. Outros erros podem resultar em 500. |

As listas retornadas como `ResponseEntity<List<...>>` usam 200 e podem ter corpo `[]`. Um 204 tem semântica própria e não deve ser interpretado como lista vazia globalmente. O handler não converte 404 em coleção vazia.

## Usuário, perfil e metas

| Módulo | Método HTTP | Endpoint | Autenticação necessária | Request DTO | Response DTO | Status de sucesso | Status de ausência legítima | Status de erro | Observações |
|---|---|---|---|---|---|---|---|---|---|
| Cadastro | POST | `/usuarios` | Não | Entidade `Usuario` com `@Valid` | Entidade `Usuario` | 201 | — | 400, 409, 500 | O controller recebe a entidade `Usuario`. O mobile envia `nome`, `email` e `senha`. Nome e e-mail têm limite de 150 caracteres na migração inicial. `senha` é somente de escrita. |
| Perfil | GET | `/usuarios/{id}` | Sim | Path `id` | Entidade `Usuario` | 200 | — | 401, 403, 404 | Só permite consultar o próprio ID. |
| Perfil | GET | `/usuarios/me` | Sim | — | Entidade `Usuario` | 200 | — | 401, 404 | Endpoint real para perfil autenticado. |
| Perfil | PUT | `/usuarios/me` | Sim | Entidade `Usuario` | Entidade `Usuario` | 200 | — | 400, 401, 404, 409 | Atualiza usuário autenticado. |
| Métricas | PUT | `/usuarios/me/metricas` | Sim | Entidade `Usuario` | Entidade `Usuario` | 200 | — | 400, 401, 404 | Métricas são atualizadas por esta rota real. |
| Metas | GET | `/usuarios/me/metas` | Sim | — | `MetasUsuarioDTO` | 200 | — | 401, 404 | Campos incluem calorias, proteínas, carboidratos, gorduras e águaMl. |
| Metas | PUT | `/usuarios/me/metas` | Sim | `MetasUsuarioDTO` | `MetasUsuarioDTO` | 200 | — | 400, 401, 404 | Valida limites no DTO. |
| Usuário | PUT | `/usuarios/{id}` | Sim | Path `id`, entidade `Usuario` | Entidade `Usuario` | 200 | — | 400, 401, 403, 404, 409 | |
| Usuário | DELETE | `/usuarios/{id}` | Sim | Path `id`, `ConfirmarExclusaoContaDTO` | Sem corpo | 204 | — | 400, 401, 403, 404, 409 | Exclusão exige confirmação explícita no body. |
| Senha | PUT | `/usuarios/me/senha` | Sim | `AlterarSenhaDTO` | Sem corpo | 204 | — | 400, 401, 404 | |
| Conta | DELETE | `/usuarios/me` | Sim | `ConfirmarExclusaoContaDTO` | Sem corpo | 204 | — | 400, 401, 404, 409 | Exige confirmação explícita. |

## Hidratação e evolução

| Módulo | Método HTTP | Endpoint | Autenticação necessária | Request DTO | Response DTO | Status de sucesso | Status de ausência legítima | Status de erro | Observações |
|---|---|---|---|---|---|---|---|---|---|
| Água | GET | `/agua?data=YYYY-MM-DD` | Sim | Query `data` (`LocalDate`) | Lista de `AguaRegistro` | 200 | 200 com `[]` | 400, 401, 403 | Parâmetro `data` é obrigatório. |
| Água | POST | `/agua` | Sim | Entidade `AguaRegistro` com `@Valid` | Entidade `AguaRegistro` | 201 | — | 400, 401, 409 | |
| Água | PUT | `/agua/{id}` | Sim | Path `id`, entidade `AguaRegistro` | Entidade `AguaRegistro` | 200 | — | 400, 401, 403, 404, 409 | |
| Água | DELETE | `/agua/{id}` | Sim | Path `id` | Sem corpo | 204 | — | 401, 403, 404 | |
| Evolução | GET | `/evolucao/pesos` | Sim | — | Lista de `PesoRegistro` | 200 | 200 com `[]` | 401 | |
| Evolução | POST | `/evolucao/pesos` | Sim | Entidade `PesoRegistro` com `@Valid` | Entidade `PesoRegistro` | 201 | — | 400, 401, 409 | |
| Evolução | PUT | `/evolucao/pesos/{id}` | Sim | Path `id`, entidade `PesoRegistro` | Entidade `PesoRegistro` | 200 | — | 400, 401, 403, 404 | |
| Evolução | DELETE | `/evolucao/pesos/{id}` | Sim | Path `id` | Sem corpo | 204 | — | 401, 403, 404 | |
| Evolução | GET | `/evolucao/medidas` | Sim | — | Lista de `MedidaCorporal` | 200 | 200 com `[]` | 401 | |
| Evolução | POST | `/evolucao/medidas` | Sim | Entidade `MedidaCorporal` com `@Valid` | Entidade `MedidaCorporal` | 201 | — | 400, 401, 409 | |
| Evolução | PUT | `/evolucao/medidas/{id}` | Sim | Path `id`, entidade `MedidaCorporal` | Entidade `MedidaCorporal` | 200 | — | 400, 401, 403, 404 | |
| Evolução | DELETE | `/evolucao/medidas/{id}` | Sim | Path `id` | Sem corpo | 204 | — | 401, 403, 404 | |
| Evolução | GET | `/evolucao/fotos` | Sim | — | Lista de `FotoProgressoDTO` (metadados, sem imagem) | 200 | 200 com `[]` | 401 | |
| Evolução | POST | `/evolucao/fotos` | Sim | `data`, `pose`, `descricao` opcional e `src` como data URI JPEG/PNG/WebP | `FotoProgressoDTO` | 201 | — | 400, 401 | Backend limita cada imagem a 1,5 MB. |
| Evolução | PUT | `/evolucao/fotos/{id}` | Sim | Path `id`, entidade `FotoProgresso` | Entidade `FotoProgresso` | 200 | — | 400, 401, 403, 404 | |
| Evolução | DELETE | `/evolucao/fotos/{id}` | Sim | Path `id` | Sem corpo | 204 | — | 401, 403, 404 | |
| Evolução | GET | `/evolucao/fotos/{id}/imagem` | Sim | Path `id` | Bytes da imagem; tipo em Content-Type | 200 | — | 401, 403, 404 | Cache `private, no-store`. |

## Dieta, refeições e alimentos

| Módulo | Método HTTP | Endpoint | Autenticação necessária | Request DTO | Response DTO | Status de sucesso | Status de ausência legítima | Status de erro | Observações |
|---|---|---|---|---|---|---|---|---|---|
| Dieta | POST | `/dietas` | Sim | Entidade `Dieta` com `@Valid` | Entidade `Dieta` | 200 | — | 400, 401, 409 | O controller retorna a entidade; não define 201 explicitamente. |
| Dieta | GET | `/dietas` | Sim | — | Lista de `Dieta` | 200 | 200 com `[]` | 401 | |
| Dieta | GET | `/dietas/{id}` | Sim | Path `id` | Entidade `Dieta` | 200 | — | 401, 404 | |
| Dieta | PUT | `/dietas/{id}` | Sim | Path `id`, entidade `Dieta` | Entidade `Dieta` | 200 | — | 400, 401, 404 | |
| Dieta | DELETE | `/dietas/{id}` | Sim | Path `id` | Sem corpo | 200 | — | 401, 404 | Método do controller retorna `void`; confirmar o status efetivo do Spring em integração. |
| Refeição | POST | `/refeicoes` | Sim | Entidade `Refeicao` com `@Valid` | Entidade `Refeicao` | 201 | — | 400, 401, 409 | |
| Refeição | GET | `/refeicoes` | Sim | — | Lista de `Refeicao` | 200 | 200 com `[]` | 401 | |
| Refeição | GET | `/refeicoes/dia?data=YYYY-MM-DD` | Sim | Query `data` (`LocalDate`) | Lista de `Refeicao` | 200 | 200 com `[]` | 400, 401 | Parâmetro de data obrigatório. |
| Refeição | GET | `/refeicoes/{id}` | Sim | Path `id` | Entidade `Refeicao` | 200 | — | 401, 403, 404 | |
| Refeição | PUT | `/refeicoes/{id}` | Sim | Path `id`, entidade `Refeicao` | Entidade `Refeicao` | 200 | — | 400, 401, 403, 404, 409 | |
| Refeição | DELETE | `/refeicoes/{id}` | Sim | Path `id` | Sem corpo | 204 | — | 401, 403, 404 | |
| Refeição | PATCH | `/refeicoes/{id}/concluir` | Sim | Path `id` | Entidade `Refeicao` | 200 | — | 401, 403, 404 | |
| Alimento da refeição | POST | `/refeicoes/{idRefeicao}/alimentos` | Sim | `AlimentoRequestDTO` | Entidade `Refeicao` | 200 | — | 400, 401, 403, 404, 409 | |
| Alimento da refeição | PUT | `/refeicoes/{idRefeicao}/alimentos/{idAlimento}` | Sim | `AlimentoRequestDTO` | Entidade `Alimento` | 200 | — | 400, 401, 403, 404, 409 | |
| Alimento da refeição | DELETE | `/refeicoes/{idRefeicao}/alimentos/{idAlimento}` | Sim | Path IDs | Entidade `Refeicao` | 200 | — | 401, 403, 404 | |
| Análise por foto | POST | `/refeicoes/analisar-foto` | Sim | Multipart `foto` (`MultipartFile`) | Lista de `Alimento` | 200 | 200 com `[]` | 400, 401, 500 | Controller encaminha foto para serviço de análise; não executar na Fase 1. |
| Alimento | POST | `/alimentos/refeicao/{idRefeicao}` | Sim | Entidade `Alimento` | Entidade `Alimento` | 200 | — | 400, 401, 403, 404, 409 | |
| Alimento | GET | `/alimentos` | Sim | — | Lista de `Alimento` | 200 | 200 com `[]` | 401 | |
| Alimento | GET | `/alimentos/{id}` | Sim | Path `id` | Entidade `Alimento` | 200 | — | 401, 404 | |
| Alimento | PUT | `/alimentos/{id}` | Sim | Entidade `Alimento` | Entidade `Alimento` | 200 | — | 400, 401, 404, 409 | |
| Alimento | DELETE | `/alimentos/{id}` | Sim | Path `id` | Sem corpo | 204 | — | 401, 404 | |
| Busca de alimentos | GET | `/api/alimentos/buscar?query=...` | Sim | Query `query` | Lista de `AlimentoBuscaResponseDTO` | 200 | 200 com `[]` | 400, 401 | |
| Catálogo de exercícios | GET | `/api/catalogo-exercicios/musculo/{musculo}` | Sim | Path `musculo`; query opcional `name`, `equipment`, `difficulty` | Lista de `ExercicioExternoDTO` | 200 | Catálogo local combinado com API Ninjas quando `NINJAS_API_KEY` está configurada e o grupo é aceito pelo provedor; caso contrário, catálogo local | 401 | A chave fica somente no backend. A busca externa retorna até cinco resultados por consulta. Ombros usa apenas o catálogo local. |

## Treinos, sessões, séries e relatórios

| Módulo | Método HTTP | Endpoint | Autenticação necessária | Request DTO | Response DTO | Status de sucesso | Status de ausência legítima | Status de erro | Observações |
|---|---|---|---|---|---|---|---|---|---|
| Treino | POST | `/treinos` | Sim | Entidade `Treino` com `@Valid` | Entidade `Treino` | 201 | — | 400, 401, 409 | |
| Treino | GET | `/treinos` | Sim | — | Lista de `Treino` | 200 | 200 com `[]` | 401 | |
| Treino | GET | `/treinos/dia?diaSemana=...` | Sim | Query `diaSemana` | Entidade `Treino` | 200 | 204 | 400, 401 | 204 quando não há treino para o dia. |
| Treino | GET | `/treinos/{id}` | Sim | Path `id` | Entidade `Treino` | 200 | — | 401, 403, 404 | |
| Treino | PUT | `/treinos/{id}` | Sim | Entidade `Treino` | Entidade `Treino` | 200 | — | 400, 401, 403, 404, 409 | |
| Treino | DELETE | `/treinos/{id}` | Sim | Path `id` | Sem corpo | 204 | — | 401, 403, 404 | |
| Exercícios do treino | POST | `/treinos/{treinoId}/exercicios` | Sim | Entidade `Exercicio` com `@Valid` | Entidade `Exercicio` | 201 | — | 400, 401, 403, 404, 409 | |
| Exercício | GET | `/exercicios/{id}` | Sim | Path `id` | Entidade `Exercicio` | 200 | — | 401, 403, 404 | |
| Exercício | PUT | `/exercicios/{id}` | Sim | Entidade `Exercicio` | Entidade `Exercicio` | 200 | — | 400, 401, 403, 404, 409 | |
| Exercício | DELETE | `/exercicios/{id}` | Sim | Path `id` | Sem corpo | 204 | — | 401, 403, 404 | |
| Sessão | POST | `/treinos/{treinoId}/sessoes` | Sim | Path `treinoId`, query opcional `data` | `SessaoTreinoResponseDTO` | 201 | — | 400, 401, 403, 404, 409 | Cria ou obtém sessão da data. |
| Sessão | GET | `/treinos/{treinoId}/sessoes/hoje` | Sim | Path `treinoId` | `SessaoTreinoResponseDTO` | 200 | 204 | 401, 403, 404 | 204 quando não existe sessão hoje. |
| Sessão | GET | `/sessoes/{id}` | Sim | Path `id` | `SessaoTreinoResponseDTO` | 200 | — | 401, 403, 404 | |
| Sessão | PATCH | `/sessoes/{id}/iniciar`, `pausar`, `retomar`, `concluir` | Sim | Path `id` | `SessaoTreinoResponseDTO` | 200 | — | 400, 401, 403, 404, 409 | Quatro ações distintas no controller. |
| Sessão | GET | `/sessoes/{id}/resumo` | Sim | Path `id` | `ResumoSessaoDTO` | 200 | — | 401, 403, 404 | |
| Série | POST | `/sessoes/{sessaoId}/series` | Sim | `SerieRequestDTO` | `SerieResponseDTO` | 201 | — | 400, 401, 403, 404, 409 | |
| Série | PUT | `/series/{id}` | Sim | `SerieRequestDTO` | `SerieResponseDTO` | 200 | — | 400, 401, 403, 404, 409 | |
| Série | PATCH | `/series/{id}/concluir` | Sim | Path `id` | `SerieResponseDTO` | 200 | — | 400, 401, 403, 404, 409 | |
| Série | DELETE | `/series/{id}?confirmar=false` | Sim | Query `confirmar` (default false) | Sem corpo | 204 | — | 401, 403, 404, 409 | Excluir série concluída pode exigir confirmação; 409 quando necessário. |
| Série | GET | `/exercicios/{exercicioId}/ultima-execucao` | Sim | Path `exercicioId` | `UltimaExecucaoDTO` | 200 | — | 401, 403, 404 | |
| Relatório | GET | `/relatorios/consolidado?dias=30` | Sim | Query `dias` (default 30) | `RelatorioResponseDTO` | 200 | — | 400, 401 | DTO contém resumo agregado para período solicitado. |

## Divergências e capacidades ausentes

- O app de referência usa `GET /auth/me`; essa rota **não existe** no backend. O endpoint real de perfil é `GET /usuarios/me`.
- O app de referência consulta `GET /treinos` e `GET /dietas`. Ambos existem, porém não substituem as consultas diárias reais `GET /treinos/dia?diaSemana=...` e `GET /refeicoes/dia?data=...`.
- Não há endpoint agregado específico de Home; existe o relatório `GET /relatorios/consolidado?dias=...`.
- Erros HTTP não devem ser convertidos em arrays vazios. Só respostas de lista com 200 e corpo `[]` representam uma coleção vazia.
- Os controllers retornam entidades JPA em várias rotas e os DTOs disponíveis não são usados de forma uniforme. Consumidores devem mapear campos depois de validar cada assinatura/entidade real.
- O mobile usa as rotas de cadastro, login, refresh, perfil autenticado, métricas e metas. No onboarding, a confirmação das metas precede a atualização das métricas. A API não possui logout. A saída remove a sessão e o cache em memória da conta.
