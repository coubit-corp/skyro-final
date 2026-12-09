# Skyro

**Sua rotina, seus dados, todos os seus profissionais vendo o mesmo quadro.**

![Skyro: a pessoa registra a rotina, escolhe com quem compartilhar, e o profissional vê quem precisa de atenção](docs/screenshots/capa.png)

Projeto do **Hack Brasil 2026**, trilha 04 (Saúde & bem-estar).

> **Demo:** [skyro-final.vercel.app](https://skyro-final.vercel.app/) · **Vídeo:** [youtu.be/tUGil2gNyvY]([https://youtu.be/tUGil2gNyvY](https://youtu.be/Nh8DNH2lbVA)) · **Pitch:** [`docs/Skyro-Pitch-v2.pdf`](docs/Skyro-Pitch-v2.pdf)
>
> Para testar sem cadastro, use os botões **"Entrar como pessoa (demo)"** (Lucas) e **"Entrar como profissional (demo)"** (Ana, nutricionista) na tela de entrada. A conta **"Entrar como equipe (demo)"** aprova cadastros de profissionais.

---

## O problema

Quem começa a cuidar da saúde com um profissional só o encontra de tempos em tempos. **Entre uma consulta e outra, o profissional não sabe se a pessoa dormiu mal, faltou ao treino ou parou de beber água**, e ela perde o ritmo sem ninguém perceber.

Quando há mais de um profissional, piora: o nutricionista não sabe que a pessoa dormiu 5 horas, e o personal vê a falta no treino, mas não sabe por quê. **Cada um vê só um pedaço**, cada um no seu app.

## A solução

A Skyro é a **ponte entre a rotina que a pessoa registra no dia a dia e os profissionais que cuidam dela**.

1. **A pessoa registra a rotina:** sono, água, foco, treino, refeições e hábitos, com strike para manter o ritmo.
2. **Ela escolhe com quem compartilhar:** encontra profissionais perto dela, **dá consentimento explícito e pode revogar a qualquer momento**.
3. **O profissional vê quem precisa de atenção hoje**, o motivo, a regra que gerou o alerta e quem da equipe é o responsável.
4. **Ele age antes da próxima consulta:** manda uma dica, responde a um pedido de ajuste ou conversa pelo chat, direto no app da pessoa.

## Como funciona

A mesma entrada atende os dois lados: **"Para você"** (quem é acompanhado) e **"Para profissionais"**, com cadastro, recuperação de senha e contas de demonstração.

### Para a pessoa

| Início | Rotina | Plano | Treinos |
|---|---|---|---|
| ![Início](docs/screenshots/pessoa-inicio.png) | ![Rotina](docs/screenshots/pessoa-rotina.png) | ![Plano](docs/screenshots/pessoa-plano.png) | ![Treinos](docs/screenshots/pessoa-treinos.png) |
| Próximo passo, strike e dicas dos profissionais | Hábitos e registro de sono, água, foco e treino | O plano de cada profissional e o treino adaptado ao dia | Planos de corrida, bike, natação e Hyrox |

| Entrada | Profissionais | Compartilhar |
|---|---|---|
| ![Entrada](docs/screenshots/entrada.png) | ![Profissionais](docs/screenshots/pessoa-saude.png) | ![Consentimento](docs/screenshots/pessoa-consentimento.png) |
| Uma entrada para a pessoa e outra para o profissional | A equipe que acompanha a rotina e o mapa de quem está perto | Consentimento explícito, com a lista do que cada um vê |

- **Meu plano:** tudo o que a equipe preparou, em quatro abas (Treino, Nutrição, Mente e Fisio). Na nutrição, cada refeição é marcada como feita, substituída ou "não consegui", com o motivo e foto. Na fisioterapia, a pessoa registra a dor de 0 a 10.
- **Treino adaptado ao dia:** "Tenho 20 minutos", "Estou sem equipamento" ou "Hoje está difícil", dentro do que o personal liberou. A tela mostra exatamente o que muda e por quê.
- **Corrida, bike, natação e Hyrox:** um plano progressivo para cada esporte, com semanas mais leves para recuperar e o objetivo no fim (5, 10 ou 21 km; pedalar 40 ou 90 km; nadar 1 ou 2 km; completar ou baixar o tempo no Hyrox).
- **Meus treinos (com ou sem personal):** a pessoa monta os próprios treinos, registra cada série e vê a evolução e os recordes. A **biblioteca de exercícios** tem vídeo e passo a passo, e o mapa do corpo mostra os músculos trabalhados na semana.
- **Importar de outros apps:** treinos de musculação do **Hevy** (CSV) e corridas, pedais e natação do **Strava, Garmin** e outros (GPX ou TCX), sem duplicar nada.
- **"A rotina mudou?":** a pessoa pede um ajuste (trocar o dia, substituir algo, aliviar a semana) e o profissional responde com uma proposta.

### Para o profissional

| Hoje | Clientes | Ficha do cliente |
|---|---|---|
| ![Hoje](docs/screenshots/profissional-hoje.png) | ![Clientes](docs/screenshots/profissional-pacientes.png) | ![Ficha](docs/screenshots/profissional-ficha.png) |
| Começa por quem espera retorno: pedidos de ajuste e mensagens | Quem precisa de atenção, o motivo, a próxima ação e o responsável | O alerta com a regra e os registros que o dispararam |

- **Equipe do paciente:** cada profissional vê quem mais acompanha a pessoa, e a fila indica quem deve puxar a conversa (o personal para treinos perdidos, a nutricionista para água baixa).
- **Plano na ficha:** cada profissional monta a parte dele (treino, plano alimentar, respiração ou exercícios de fisio), libera as versões adaptadas do treino e vê quanto foi feito nos últimos 7 dias.
- **Resumo da semana** cruzando as áreas (escrito por IA quando ela está ligada; sem IA, montado pelas regras) e **dica** que chega no Início da pessoa.

![Ficha do cliente no computador](docs/screenshots/profissional-ficha-desktop.png)

### Também no app

- **Chat** entre a pessoa e cada profissional da equipe dela, com confirmação de leitura. Só conversa quem tem compartilhamento ativo; ao revogar, o profissional perde a conversa.
- **Comunidade e desafios:** posts, clubes e desafios semanais de treino entre amigos.
- **Vitrine do profissional:** formação, redes sociais, fotos e vídeos, ofertas e avaliações de quem já foi acompanhado.
- **Evolução:** XP e nível, Skyro Score da semana, conquistas e a história de treinos, refeições e ajustes.
- **Perto de você:** mapa com os profissionais por perto, para presencial ou online.
- **Configurações:** perfil, foto, importação de outros apps e tema claro, escuro ou automático.

## O que nos diferencia

Já existem apps em que um profissional acompanha o paciente (Dietbox na nutrição, MFIT no treino) e vitrines para encontrar profissionais (Doctoralia). **O que não encontramos foi um lugar em que vários profissionais enxergam a mesma rotina, com os dados pertencendo à pessoa.**

| | Rotina diária | Profissional acompanha | Vários profissionais | Dados da pessoa | IA entre áreas |
|---|:-:|:-:|:-:|:-:|:-:|
| Apps de uma especialidade (Dietbox, MFIT) | Uma área | ✓ | | | |
| Busca de profissionais (Doctoralia) | | | Busca | | |
| Apps de hábitos | ✓ | | | ✓ | |
| **Skyro** | **✓** | **✓** | **✓** | **✓** | **✓** |

_Pesquisa rápida da equipe, sem acesso aos apps por dentro. Detalhes em [`docs/Skyro-Analise-de-Mercado.pdf`](docs/Skyro-Analise-de-Mercado.pdf)._

## IA com responsabilidade

- **A IA não decide quem precisa de atenção.** Isso é feito por **regras fixas e explicáveis**, e a ficha mostra a regra e as datas dos registros que dispararam cada alerta:
  - dormiu menos de 6 horas;
  - faltou a 2 ou mais treinos na semana (dia sem registro não conta como falta);
  - bebeu menos de 50% da meta de água;
  - ficou 2 dias sem registrar.
- **A IA só escreve o resumo da semana para o profissional**, cruzando as áreas: "nos dias com menos de 6h de sono, faltou aos treinos".
- **Não diagnostica, não prescreve e não fala com o paciente.** Quem decide é o profissional.
- **Envia o mínimo:** só o primeiro nome e os números dos registros. A chave da IA fica no servidor, nunca no celular.
- **Sem IA, o app funciona igual:** se ela estiver desligada ou falhar, aparece um resumo montado pelas regras.

## Privacidade (LGPD)

- **Consentimento explícito e por profissional**, com a lista do que ele vai ver. A pessoa **revoga quando quiser**, e o acesso cai na hora.
- **Garantido pelo banco, não só pela tela:** o profissional não consegue ler a rotina de quem não compartilhou com ele.
- **Ninguém se dá selo de "verificado":** o registro do conselho fica "em verificação" até a equipe Skyro conferir na consulta do conselho e aprovar. Se recusar, o profissional vê o motivo e sai da busca até corrigir. Cada decisão fica registrada (quem, quando e o quê).
- **Foto só se a pessoa quiser:** o padrão é um avatar ilustrado, gerado no próprio app. Quem envia uma foto tem a imagem recortada e reduzida no próprio aparelho antes do envio. As contas e os perfis da demo usam só ilustrações.
- **Telefone sempre privado:** fica numa tabela que só a própria conta lê. Nem o profissional que acompanha a pessoa enxerga.

## Arquitetura

```mermaid
flowchart LR
  P[App da pessoa<br/>React · PWA] -- registros --> DB[(Supabase<br/>Postgres + RLS)]
  PRO[Painel do profissional<br/>React · PWA] -- lê só quem compartilhou --> DB
  PRO -- pede resumo --> FN[Edge Function<br/>resumo-semanal]
  FN -- confere o compartilhamento --> DB
  FN -- primeiro nome + números --> AI[Modelo de linguagem<br/>via API]
  FN -- cache do resumo --> DB
```

| Camada | Tecnologia |
|---|---|
| App (pessoa e profissional) | React 19, TypeScript, Vite, Tailwind CSS; app nativo Android e iOS com Capacitor |
| Banco, login e regras de acesso | Supabase: Postgres, Auth e Row Level Security |
| Mapa e endereços | OpenStreetMap, Leaflet e Nominatim |
| IA | Modelo de linguagem via API, chamado por uma Supabase Edge Function |
| Publicação | Vercel |

## Qualidade

- **327 testes automáticos** cobrem as regras de alerta, o treino adaptado, os planos de corrida, bike, natação e Hyrox, a importação de arquivos, o strike, as datas, o resumo, o chat, a vitrine e o prompt da IA.
- **Regras de acesso do banco** testadas num Postgres local, em 20 arquivos de teste: quem pode ver, gravar e revogar o quê.
- **Acessibilidade (WCAG 2.1 AA):** contraste, rótulos e áreas de toque de 44 px. As telas de entrada passam na auditoria automática (axe) sem violações, nos temas claro e escuro, de 320 a 1280 px.
- **Testado em vários tamanhos de tela**, do iPhone SE ao iPad.

## Rodar localmente

Precisa do Node.js 22.12 ou mais novo (versões 23 e 25 não são suportadas).

```bash
npm install
```

Crie o arquivo `.env` a partir do modelo (no Mac e no Linux):

```bash
cp .env.example .env
```

No Windows, no PowerShell:

```powershell
Copy-Item .env.example .env
```

Preencha o `.env` com a URL e a publishable key do Supabase, rode as migrations e os seeds no SQL Editor e então:

```bash
npm run dev
```

Passo a passo (Supabase, contas demo, IA e publicação): [`docs/DESENVOLVIMENTO.md`](docs/DESENVOLVIMENTO.md).

### App Android e iOS

A Skyro é um app nativo (Capacitor). O APK de teste sai a cada PR no GitHub Actions; para rodar no emulador ou no celular e publicar nas lojas, veja [`docs/APP.md`](docs/APP.md).

```bash
npm run app:android
```

## Próximos passos

- **Validar com pessoas e profissionais reais:** entrevistas e preço da assinatura para profissionais.
- **Avisos pelo WhatsApp**, recompensas e integração direta com relógios (hoje a importação é por arquivo).
- **Mais especialidades** com o mesmo quadro compartilhado.

## Modelo de negócio (a validar)

- **Pessoa:** gratuito para registrar a rotina e compartilhar; Premium com recursos extras.
- **Profissional:** assinatura do painel, com alertas e resumos por IA.
- **Parcerias:** academias e clínicas, sempre identificadas como serviço.

_Valores e preços serão testados com os profissionais entrevistados._

## Equipe

Projeto da **Coubit**, feito por:

- Guilherme Carvalho de Oliveira
- Marcelo Molino Falvo
- Paulo Henrique de Andrade Colugnati

---

Versão de demonstração: perfis, avaliações e registros são fictícios. **A Skyro não substitui atendimento profissional e não faz diagnóstico.**
