// Tipos das tabelas do Supabase, espelhando supabase/migrations.
// Ao mudar uma migration, atualize aqui também (ou gere com `supabase gen types`).

/** admin = equipe Skyro (só criado por SQL; aprova os registros de conselho) */
export type Role = 'person' | 'professional' | 'admin'
export type Specialty = 'nutricionista' | 'psicologo' | 'personal' | 'fisioterapeuta'
export type Modality = 'presencial' | 'online' | 'ambos'
export type HabitKind = 'treino' | 'agua' | 'foco' | 'sono' | 'outro'

export interface Profile {
  id: string
  full_name: string
  role: Role
  avatar_seed: string | null
  is_demo: boolean
  created_at: string
  /** Apresentação curta da pessoa (o profissional usa a bio de Professional). */
  bio: string
  /** Caminho da foto no bucket "avatars"; nulo = avatar ilustrado. */
  avatar_path: string | null
}

/** Nome e imagem de alguém, como vêm nos joins com profiles. */
export interface ProfileBrief {
  full_name: string
  avatar_seed: string | null
  avatar_path: string | null
}

export interface Professional {
  id: string
  specialty: Specialty
  bio: string
  registry: string | null
  verified: boolean
  tags: string[]
  city: string
  neighborhood: string | null
  lat: number | null
  lng: number | null
  modality: Modality
  rating: number | null
  reviews_count: number
  is_demo: boolean
  created_at: string
  /** Horários por dia: {"1": ["08:00", "18:00"]} (1 = segunda … 7 = domingo). */
  availability: Record<string, [string, string]>
  /** Motivo da recusa do registro, escrito pela equipe. Nulo = pendente ou aprovado. */
  rejection_reason: string | null
  /** Quando a equipe decidiu pela última vez. Nulo = nunca revisado. */
  reviewed_at: string | null
  /** Onde se formou (texto livre, até 200 caracteres). */
  education: string
  years_experience: number | null
  /** Ano de nascimento: a tela mostra só a idade. */
  birth_year: number | null
  /** Experiências, uma por linha (até 8). */
  experiences: string[]
  /** Links https das redes sociais (validados pelo banco). */
  social_links: SocialLinks
}

export type SocialNetwork = 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'linkedin' | 'site'
export type SocialLinks = Partial<Record<SocialNetwork, string>>

export type MediaKind = 'foto' | 'video' | 'link'
export type MediaProvider = 'youtube' | 'drive' | 'vimeo'

/** Item da galeria: arquivo no bucket "portfolio" ou vídeo do YouTube, Drive ou Vimeo. */
export interface ProfessionalMedia {
  id: string
  professional_id: string
  kind: MediaKind
  storage_path: string | null
  provider: MediaProvider | null
  external_id: string | null
  caption: string
  created_at: string
}

/** Avaliação de quem já compartilhou a rotina com o profissional. */
export interface ProfessionalReview {
  id: string
  professional_id: string
  person_id: string
  rating: number
  comment: string
  /** "Lucas M.", gravado pelo banco */
  author_name: string
  author_avatar_seed: string | null
  created_at: string
  updated_at: string
}

export interface RegistryReview {
  id: string
  professional_id: string
  reviewer_id: string | null
  decision: 'aprovado' | 'recusado'
  reason: string | null
  registry: string | null
  specialty: Specialty
  created_at: string
}

export interface Habit {
  id: string
  user_id: string
  name: string
  kind: HabitKind
  scheduled_time: string | null
  goal: string | null
  active: boolean
  created_at: string
}

export interface HabitCheck {
  habit_id: string
  user_id: string
  check_date: string
  created_at: string
}

export interface DailyLog {
  id: string
  user_id: string
  log_date: string
  sleep_hours: number | null
  water_liters: number | null
  water_goal_liters: number
  focus_minutes: number | null
  workout_planned: boolean
  workout_done: boolean
  mood: string | null
  /** Dor do dia, de 0 a 10 (fisioterapia). */
  pain_level: number | null
  created_at: string
  updated_at: string
}

export interface Share {
  id: string
  person_id: string
  professional_id: string
  created_at: string
  revoked_at: string | null
}

export interface Tip {
  id: string
  professional_id: string
  person_id: string
  body: string
  created_at: string
  read_at: string | null
}

/** Tipo de item do plano: cada especialidade monta o seu. */
export type PlanKind = 'treino' | 'refeicao' | 'respiracao' | 'fisio'

export interface PlanItem {
  id: string
  professional_id: string
  person_id: string
  kind: PlanKind
  title: string
  /** 1 = segunda … 7 = domingo */
  weekdays: number[]
  sets: number | null
  reps: string | null
  load: string | null
  /** "07:30:00" */
  meal_time: string | null
  foods: string | null
  duration_min: number | null
  notes: string | null
  video_url: string | null
  position: number
  created_at: string
  updated_at: string
  /** Refeição: calorias e macros opcionais (ausentes antes da migration de nutrição). */
  kcal?: number | null
  protein_g?: number | null
  carbs_g?: number | null
  fat_g?: number | null
  /** A pessoa vê calorias e macros desta refeição. */
  show_macros?: boolean
  /** Substituições sugeridas pela nutricionista. */
  alternatives?: string[]
}

export interface PlanNote {
  professional_id: string
  person_id: string
  note: string
  updated_at: string
}

export type PlanOutcome = 'feito' | 'substituido' | 'nao_consegui'

export interface PlanCheck {
  item_id: string
  person_id: string
  check_date: string
  created_at: string
  outcome: PlanOutcome
  note: string | null
  /** Versão adaptada do treino que a pessoa fez (null = a normal). */
  adaptation?: 'curto' | 'sem_equipamento' | 'leve' | null
  /** Foto do que a pessoa comeu: <pessoa>/<nutricionista>/<arquivo>.jpg no bucket meal-photos. */
  photo_path?: string | null
}

/** Mensagem entre a pessoa e um profissional com compartilhamento ativo. */
export interface Message {
  id: string
  person_id: string
  professional_id: string
  sender_id: string
  body: string
  created_at: string
  read_at: string | null
}

/** Conversa da pessoa com a assistente (IA) e o resumo para os profissionais. */
export interface AiCheckin {
  id: string
  person_id: string
  /** sem_registro = o app convidou porque a pessoa sumiu; pessoa = ela abriu sozinha */
  reason: 'sem_registro' | 'pessoa'
  days_without_log: number | null
  status: 'aberta' | 'concluida'
  summary: string | null
  problems: string[]
  helps: string[]
  /** a pessoa falou em risco à própria vida ou à saúde */
  urgent: boolean
  /** ia = escrito pela IA; roteiro = montado pelas respostas */
  summary_source: 'ia' | 'roteiro' | null
  created_at: string
  finished_at: string | null
}

export interface AiCheckinMessage {
  id: string
  role: 'assistant' | 'user'
  body: string
  created_at: string
}

/** Resumo enviado pela pessoa a um profissional. */
export interface AiCheckinReport {
  checkin_id: string
  professional_id: string
  sent_at: string
  read_at: string | null
}
