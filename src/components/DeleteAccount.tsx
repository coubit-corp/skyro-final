import { Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { useAuth } from '../auth/auth-context'
import { supabase } from '../lib/supabase'
import { Modal } from './ui'

const WORD = 'EXCLUIR'

/** Excluir a conta pelo próprio app (exigido pela App Store e pelo Google Play). */
export function DeleteAccount() {
  const { signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()

  function close() {
    if (busy) return
    setOpen(false)
    setTyped('')
    setError(null)
  }

  async function confirm() {
    setBusy(true)
    setError(null)
    const { error } = await supabase.functions.invoke('excluir-conta', { body: { confirmacao: WORD } })
    if (error) {
      setError('Não deu para excluir a conta agora. Confira a internet e tente de novo.')
      setBusy(false)
      return
    }
    await signOut()
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="tap gap-1.5 text-sm font-semibold text-attention">
        <Trash2 className="h-4 w-4" aria-hidden="true" /> Excluir minha conta
      </button>
      <Modal open={open} onClose={close} title="Excluir sua conta?">
        <p className="text-sm text-muted">
          Apagamos sua conta e tudo o que está nela: perfil, fotos, registros, planos, mensagens, posts e conversas com a
          assistente. Os profissionais deixam de ver seus dados na hora. Não dá para desfazer.
        </p>
        <div className="space-y-1">
          <label htmlFor={inputId} className="text-sm font-semibold">
            Para confirmar, escreva {WORD}
          </label>
          <input
            id={inputId}
            className="input w-full"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-attention-soft px-3 py-2 text-sm text-attention">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={close} disabled={busy}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn bg-attention text-white"
            onClick={confirm}
            disabled={busy || typed.trim().toUpperCase() !== WORD}
          >
            {busy ? 'Excluindo…' : 'Excluir conta'}
          </button>
        </div>
      </Modal>
    </>
  )
}
