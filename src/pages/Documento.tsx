import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { LEGAL_UPDATED_AT, SUPPORT_EMAIL } from '../lib/legal'

/** Páginas públicas (sem login): o link delas vai nas lojas e no cadastro. */
function DocumentPage({ title, children }: { title: string; children: ReactNode }) {
  const navigate = useNavigate()
  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-4 py-6">
      <header className="mb-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
          className="tap gap-1.5 text-sm font-semibold text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Voltar
        </button>
        <Logo />
      </header>
      <article className="space-y-4 text-sm leading-relaxed [&_h2]:pt-3 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        <p className="text-muted">Atualizado em {LEGAL_UPDATED_AT}.</p>
        {children}
      </article>
    </div>
  )
}

const Email = () => (
  <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary">
    {SUPPORT_EMAIL}
  </a>
)

export function Privacidade() {
  return (
    <DocumentPage title="Política de privacidade">
      <p>
        A Skyro ajuda a pessoa a registrar a rotina (sono, água, treinos, refeições, hábitos e como está se sentindo) e a
        compartilhar esses registros com os profissionais de saúde que ela escolher. Esta política explica quais dados
        tratamos, para quê e como você controla tudo isso, de acordo com a Lei Geral de Proteção de Dados (LGPD, Lei nº
        13.709/2018).
      </p>

      <h2>Dados que tratamos</h2>
      <ul>
        <li>Conta: nome, e-mail, senha (guardada de forma cifrada) e, se você quiser, telefone e foto de perfil.</li>
        <li>
          Rotina e saúde: registros diários, treinos, corridas, refeições e fotos de refeição, hábitos, planos e
          evolução. São dados pessoais sensíveis, tratados com o seu consentimento.
        </li>
        <li>Conversas: mensagens com profissionais, posts e comentários na comunidade e conversas com a assistente.</li>
        <li>Profissionais: dados de cadastro, registro no conselho (CRN, CRP, CREF ou CREFITO), fotos e vídeos do perfil.</li>
        <li>
          Localização: usada só quando você abre "Perto de você", para mostrar profissionais próximos. Não guardamos o
          histórico da sua localização.
        </li>
      </ul>

      <h2>Para que usamos</h2>
      <ul>
        <li>Fazer o app funcionar: guardar seus registros e mostrar sua evolução.</li>
        <li>Compartilhar a sua rotina com os profissionais que você autorizou, e só com eles.</li>
        <li>Gerar resumos da semana e da conversa com a assistente, que você revisa antes de enviar.</li>
        <li>Conferir o registro profissional antes de um perfil aparecer para as pessoas.</li>
        <li>Manter a segurança da conta e responder aos seus pedidos de suporte.</li>
      </ul>
      <p>Não vendemos seus dados, não mostramos anúncios e não rastreamos você em outros apps ou sites.</p>

      <h2>Com quem compartilhamos</h2>
      <ul>
        <li>Profissionais que você autorizou. Você pode tirar a autorização a qualquer momento, e o acesso acaba na hora.</li>
        <li>Supabase: hospedagem do banco de dados, dos arquivos e do login.</li>
        <li>
          Anthropic (IA Claude): recebe só o texto necessário para gerar os resumos e as respostas da assistente, com o
          primeiro nome. Esses dados não são usados para treinar modelos.
        </li>
        <li>OpenStreetMap: mapas e busca de endereços em "Perto de você".</li>
      </ul>
      <p>
        Alguns desses serviços ficam fora do Brasil. A transferência segue as garantias previstas na LGPD. Também podemos
        compartilhar dados quando a lei ou uma ordem judicial exigir.
      </p>

      <h2>Seus direitos</h2>
      <p>
        Você pode ver e corrigir seus dados no próprio app, tirar o compartilhamento com qualquer profissional, apagar
        conversas e pedir uma cópia dos seus dados ou qualquer outro direito da LGPD pelo e-mail <Email />.
      </p>

      <h2 id="excluir-conta">Como excluir sua conta</h2>
      <p>
        No app, abra <strong>Configurações → Conta → Excluir minha conta</strong> e confirme. Sua conta e todos os dados
        ligados a ela (perfil, fotos, registros, planos, mensagens, posts e conversas) são apagados na hora e não podem ser
        recuperados. Se não conseguir entrar no app, peça a exclusão pelo e-mail <Email />, a partir do e-mail da conta.
        Cópias de segurança são apagadas automaticamente em até 90 dias.
      </p>

      <h2>Segurança e guarda</h2>
      <p>
        Os dados trafegam cifrados e cada pessoa só acessa o que é dela ou o que foi compartilhado com ela. Guardamos seus
        dados enquanto a conta existir.
      </p>

      <h2>Crianças</h2>
      <p>A Skyro é destinada a maiores de 18 anos.</p>

      <h2>Contato</h2>
      <p>
        Dúvidas sobre privacidade: <Email />. Se mudarmos esta política, avisaremos no app.
      </p>
    </DocumentPage>
  )
}

export function Termos() {
  return (
    <DocumentPage title="Termos de uso">
      <p>
        Ao criar uma conta ou usar a Skyro, você concorda com estes termos. Se não concordar, não use o app.
      </p>

      <h2>O que a Skyro é</h2>
      <p>
        Um app para registrar a rotina e compartilhar com profissionais de saúde escolhidos por você. A Skyro e a sua
        assistente <strong>não fazem diagnóstico, não prescrevem tratamento e não substituem</strong> a consulta com um
        profissional. Em emergência, ligue 192 (SAMU). Se estiver em sofrimento, o CVV atende pelo 188, a qualquer hora.
      </p>

      <h2>Sua conta</h2>
      <ul>
        <li>Você precisa ter 18 anos ou mais e informar dados verdadeiros.</li>
        <li>Você é responsável por manter a sua senha em segredo.</li>
        <li>Você pode excluir a sua conta quando quiser em Configurações → Conta.</li>
      </ul>

      <h2>Profissionais</h2>
      <p>
        Quem se cadastra como profissional declara ter registro ativo no conselho da sua área e segue o código de ética da
        profissão. A orientação dada é de responsabilidade do profissional. A Skyro confere o registro antes de o perfil
        aparecer, mas não responde pelo atendimento.
      </p>

      <h2>Uso correto</h2>
      <ul>
        <li>Não publique conteúdo ofensivo, falso, ilegal ou que exponha outras pessoas.</li>
        <li>Não tente acessar dados de outras pessoas nem atrapalhar o funcionamento do app.</li>
        <li>Podemos remover conteúdo e suspender contas que descumpram estes termos. Você pode denunciar posts no app.</li>
      </ul>

      <h2>Seu conteúdo</h2>
      <p>
        O que você registra e publica continua sendo seu. Você nos autoriza a guardar e mostrar esse conteúdo só para
        fazer o app funcionar, conforme a <Link to="/privacidade" className="font-semibold text-primary">Política de privacidade</Link>.
      </p>

      <h2>Limitações</h2>
      <p>
        Trabalhamos para o app funcionar sempre, mas ele pode ficar fora do ar ou ter falhas. Na medida permitida pela
        lei, não respondemos por decisões tomadas só com base no app.
      </p>

      <h2>Mudanças e contato</h2>
      <p>
        Podemos atualizar estes termos e avisaremos no app. Estes termos seguem a lei brasileira. Contato: <Email />.
      </p>
    </DocumentPage>
  )
}
