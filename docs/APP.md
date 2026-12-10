# App nativo (Android e iOS)

A Skyro agora é um app instalável nas lojas, feito com o [Capacitor](https://capacitorjs.com): o mesmo
código React roda dentro de um app nativo. As pastas `android/` e `ios/` são os projetos nativos.

## Baixar o APK de teste (sem instalar nada)

Cada PR e cada push na `main` gera um APK pelo GitHub Actions (workflow **App Android**):
**Actions → App Android → (a execução) → Artifacts → `skyro-apk`**. Descompacte e instale o
`app-debug.apk` no Android (é preciso permitir "instalar apps desconhecidos").

Para o APK falar com o Supabase, cadastre uma vez em **Settings → Secrets and variables → Actions**:
`VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (os mesmos valores do `.env`).

## Configurar o Supabase (uma vez)

Em **Authentication → URL Configuration → Redirect URLs**, adicione:

```
com.coubit.skyro://**
```

Assim o link de "Esqueci minha senha" e o de confirmação de e-mail abrem o app em vez do site.

## Rodar no computador

Precisa do Node 22.12+ e de:

- **Android:** [Android Studio](https://developer.android.com/studio) (já vem com o SDK e o Java).
- **iOS:** um Mac com Xcode 16+.

```bash
npm run app:android
```

```bash
npm run app:ios
```

Os dois comandos compilam o app, copiam para o projeto nativo e abrem o Android Studio ou o Xcode;
lá, é só apertar ▶ com o celular conectado ou um emulador.

| Comando | O que faz |
|---|---|
| `npm run app:sync` | Compila o React e copia para `android/` e `ios/` (rode depois de mudar o código) |
| `npm run app:apk` | Gera o APK de teste em `android/app/build/outputs/apk/debug/` |
| `npm run app:aab` | Gera o pacote da Play Store em `android/app/build/outputs/bundle/release/` |
| `npm run app:assets` | Refaz ícones e tela de abertura a partir de `assets/` |

## Antes de publicar (uma vez)

1. **Banco limpo:** no SQL Editor do projeto de produção, rode `supabase/limpar_demo.sql`. Ele apaga as contas
   e os dados fictícios (Lucas, Ana, profissionais, posts, desafios). No fim ele mostra uma conferência: tudo deve vir 0.
2. **Sua conta de equipe:** crie sua conta pelo app e dê o papel de equipe a ela pelo comando que está no fim do
   `limpar_demo.sql`. Sem isso, ninguém aprova os cadastros de profissionais.
3. **Funções no Supabase:** publique `excluir-conta` (exclusão de conta pelo app, exigida pelas lojas) e
   `conversa-ia`. Veja `docs/DESENVOLVIMENTO.md`.
4. **E-mail de suporte:** troque `SUPPORT_EMAIL` em `src/lib/legal.ts` pelo e-mail real de atendimento. Ele aparece
   na Política de privacidade e nos Termos.
5. **E-mails de login:** em **Authentication → Sign In / Providers → Email**, deixe **Confirm email** ligado. Em
   **URL Configuration**, use o endereço do site em **Site URL** e mantenha `com.coubit.skyro://**` nas Redirect URLs.
   Para enviar muitos e-mails, configure um SMTP próprio em **Authentication → Emails → SMTP Settings** (o servidor
   padrão do Supabase manda poucos e-mails por hora).
6. **Conta para a revisão das lojas:** a Apple e o Google pedem um login para testar o app. Crie uma conta de pessoa
   (e, se quiser, uma de profissional já aprovada) com e-mail e senha seus, e informe na ficha do app.

### Links que as lojas pedem

| Campo | Endereço |
|---|---|
| Política de privacidade | `https://skyro-final.vercel.app/privacidade` |
| Termos de uso | `https://skyro-final.vercel.app/termos` |
| Exclusão de conta (Google Play) | `https://skyro-final.vercel.app/privacidade#excluir-conta` |

Os endereços só funcionam depois que esta versão estiver na `main` (a Vercel publica a `main`).

### Ficha de privacidade

O que declarar em **Segurança dos dados** (Play) e **Privacidade do app** (Apple): nome, e-mail, telefone (opcional),
fotos, dados de saúde e de condicionamento físico, conteúdo do usuário (mensagens e posts) e localização aproximada
(só para "Perto de você", não é guardada). Tudo ligado à conta, usado só para o app funcionar, sem rastreamento e sem
anúncios. Os dados trafegam cifrados e a pessoa pode excluir a conta no app. O iOS já leva esse resumo no arquivo
`ios/App/App/PrivacyInfo.xcprivacy`.

### Classificação

A Skyro é para maiores de 18 anos (está nos Termos). Na classificação de conteúdo, informe que há conteúdo gerado
por usuários (comunidade e mensagens), com denúncia de posts. O app é só para iPhone (não iPad) e só em retrato.

## Publicar nas lojas

**Play Store**

1. Crie a chave de assinatura (guarde o arquivo e as senhas, sem eles não dá para atualizar o app):
   ```bash
   keytool -genkey -v -keystore android/skyro-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias skyro
   ```
2. Crie `android/keystore.properties` (fica fora do git):
   ```
   storeFile=skyro-release.jks
   storePassword=...
   keyAlias=skyro
   keyPassword=...
   ```
3. Suba o `versionCode` e o `versionName` em `android/app/build.gradle` a cada versão.
4. `npm run app:aab` e envie o `.aab` no [Play Console](https://play.google.com/console).

**App Store**

1. No Xcode (`npm run app:ios`), em **Signing & Capabilities**, escolha o time da conta Apple Developer.
2. Suba a versão em **General → Identity**.
3. **Product → Archive → Distribute App**.

As duas lojas pedem política de privacidade (link público), capturas de tela e a classificação de
conteúdo. Como o app lida com dados de saúde, preencha com cuidado a seção de "Segurança dos dados"
(Play) e "Privacidade do app" (Apple).

## O que muda no app em relação ao site

- **Sem service worker:** a versão nova chega pela loja, não por atualização em segundo plano.
- **Botão voltar do Android** volta uma tela; na tela inicial, minimiza o app.
- **Barra de status** acompanha o tema claro/escuro, e o conteúdo respeita notch e barras do sistema.
- **Compartilhar convite** usa a folha de compartilhar do sistema; o link aponta para o endereço
  público (`VITE_PUBLIC_URL`, padrão `https://skyro-final.vercel.app`).
- **Permissões:** localização (Perto de você) e câmera (foto da refeição), pedidas só na hora do uso.

Identificador do app: `com.coubit.skyro` (em `capacitor.config.ts`). Mudar depois de publicar
cria um app novo nas lojas, então decida antes da primeira publicação.
