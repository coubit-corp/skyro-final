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
