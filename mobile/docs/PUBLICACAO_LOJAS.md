# Publicação do System Fitness

## Android

O perfil `preview` gera um APK para instalação direta em aparelhos Android. O perfil `production` gera um AAB para o Google Play. Ambos usam a API pública do Render.

1. Entre na conta Expo e vincule o projeto com `npx eas-cli@latest init` dentro de `mobile`.
2. Gere uma versão de teste com `npx eas-cli@latest build --platform android --profile preview`.
3. Instale o APK e confira login, cadastro, dieta, treino, evolução e permissões de câmera e fotos.
4. Gere o pacote da loja com `npx eas-cli@latest build --platform android --profile production`. Guarde a chave de assinatura pelo serviço de credenciais escolhido.
5. Crie a conta de desenvolvedor no Play Console em https://play.google.com/console/. O cadastro inclui verificação de identidade e taxa de registro.
6. Crie o aplicativo com o identificador `com.saintphard.systemfitness`. Preencha a ficha com os arquivos de `store/google-play`, a política de privacidade, o link de exclusão e as capturas reais.
7. Complete classificação etária, acesso para revisão, declaração de apps de saúde e segurança dos dados. Use as informações reais do aplicativo e do ambiente de produção.
8. Envie o AAB para teste interno pelo Play Console. Depois da configuração inicial, também é possível usar `npx eas-cli@latest submit --platform android --profile internal`.
9. Quando elegível, prepare a versão de produção e envie para revisão no Play Console. O perfil `production` de envio está configurado para rascunho.

Contas pessoais criadas após 13 de novembro de 2023 podem precisar de teste fechado com pelo menos 12 participantes inscritos continuamente por 14 dias antes de solicitar acesso à produção. Consulte https://support.google.com/googleplay/android-developer/answer/14151465.

Novos aplicativos Android precisam atender ao nível de API exigido pela Google Play. Confira o alvo no resultado do build e a política em https://support.google.com/googleplay/android-developer/answer/11926878.

## iOS

A App Store recebe uma versão iOS assinada. A publicação exige uma conta no Apple Developer Program e um registro no App Store Connect. Consulte https://docs.expo.dev/submit/ios/ e https://developer.apple.com/programs/.

## Identidade visual

Os ícones são gerados por `python scripts/generate-brand-assets.py`. A imagem de destaque é gerada por `./scripts/generate-play-graphic.ps1` no Windows. Os arquivos finais ficam em `store/google-play`.
