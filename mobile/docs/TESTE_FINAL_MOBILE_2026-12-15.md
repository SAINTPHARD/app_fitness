# Teste final manual do mobile — 15/12/2026

## Ambiente

- Aparelho: Samsung SM-A075M, conectado por USB.
- Execução: Expo Go, Metro local na porta `8082`, conexão pelo encaminhamento USB do ADB (`exp://127.0.0.1:8082`).
- Conta: sessão autenticada já existente no aparelho.
- Escopo: navegação visual e abertura de formulários. Nenhuma refeição, água, peso, foto, treino ou alteração de perfil foi salva; não houve exclusão, logout, envio ou compartilhamento de arquivos.

## Resultado por página

| Página | Resultado | Observações |
| --- | --- | --- |
| Início | **Abriu** | Saudação, metas de calorias/macros, água e lista de refeições carregaram. Sem erro visível durante a inspeção. |
| Dieta | **Abriu parcialmente validada** | Calendário e metas carregaram. O cartão de água e o formulário de quantidade manual abriram; cancelei sem salvar. Os atalhos rápidos de 200/300/500 ml aparecem desalinhados, em blocos grandes, e precisam de ajuste visual. Não validei salvar água, refeições, análise por foto/galeria nem gráfico de macros nesta rodada. |
| Treinos | **Abriu** | A semana e o dia selecionado apareceram. A conta não tinha ficha cadastrada para esse dia, então não criei uma ficha de teste. Não foi possível validar séries ou concluir treino sem alterar dados. |
| Evolução | **Abriu com erro de API** | A página de peso carregou, mas `GET /evolucao/fotos` retornou **500** e gerou erro no Expo. O histórico de peso estava vazio. Não salvei peso nem medidas. |
| Perfil | **Abriu com erro de API** | Dados pessoais e corporais apareceram; a seção Objetivos recolheu e expandiu corretamente. Sem foto cadastrada, `GET /usuarios/me/foto` retornou **404** e foi mostrado como erro no console. Não testei câmera/galeria nem salvei o perfil. |
| Relatórios | **Abriu** | Indicadores, gráficos e estados vazios foram exibidos. Peso/treinos mostraram dados insuficientes ou zero; há histórico insuficiente para avaliar essas métricas. A exportação CSV/PDF não foi concluída nesta rodada. |
| Configurações / segurança | **Falhou — bloqueante** | Ao abrir pelo Perfil, o Expo exibiu Render Error: `[expo-router]: You are passing an array of styles to a child of <Slot>`. Em seguida, o app caiu na tela “Não foi possível iniciar”. O botão “Tentar novamente” recuperou a tela Início. Não alterei tema, senha ou conta. |
| Boas-vindas, Login, Cadastro e Onboarding | **Não testadas** | A sessão já estava autenticada e o fluxo não foi acessado para evitar sair da conta ou alterar os dados do usuário. |

## Correções aplicadas após a rodada

1. **Configurações:** o estilo do `Pressable` passado ao `Link asChild` agora é achatado com `StyleSheet.flatten`, evitando que o `<Slot>` receba um array.
2. **Fotos da Evolução:** o log do Render identificou `column fp1_0.pose does not exist`. A migração Flyway V13 existente inclui a coluna `pose`, completa valores antigos e torna a coluna obrigatória; a correção depende de essa migração ser incluída no próximo deploy do backend.
3. **Foto do Perfil:** um HTTP 404 somente nessa consulta opcional passa a representar “sem foto”; o cliente também deixa de registrar esse 404 esperado no LogBox. Outros erros continuam visíveis.
4. **Água na Dieta:** os atalhos 200, 300 e 500 ml agora têm ícone e texto alinhados em chips compactos, que podem quebrar linha em telas estreitas.

## Validação ainda pendente

- Reabrir Configurações e conferir o estado sem foto no Samsung com a nova versão do app.
- Implantar o backend com a migração V13 e confirmar que `GET /evolucao/fotos` deixa de retornar 500.
- Repetir o foco em um campo numérico no telefone. O componente usa o teclado nativo padrão, sem configuração que o desative; a captura isolada não permite identificar a causa, então não foi alterado sem reprodução.
- Validar gravação de água, fluxos completos de dieta/foto, treino, exportações, autenticação e perfil. Esses fluxos não foram executados nesta rodada para evitar gravações ou mudanças em dados reais.

## Conclusão desta rodada

O app iniciou no Samsung pelo Expo Go e as páginas principais acessíveis abriram. As correções acima estão no código, mas ainda não foram retestadas no telefone; a de Evolução também exige deploy do backend. Portanto, a rodada continua pendente de validação prática e dos fluxos listados acima.
