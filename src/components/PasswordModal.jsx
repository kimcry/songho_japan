import { useEffect, useState } from 'react'
import { Loader2, Lock } from 'lucide-react'
import Modal from './Modal'

/**
 * 비밀번호 입력 모달.
 * onSubmit(password)가 에러를 던지면 메시지를 보여주고, 성공하면 부모가 닫습니다.
 */
export default function PasswordModal({
  open,
  onClose,
  onSubmit,
  title,
  description,
  confirmLabel = '확인',
  danger = false,
  numericPin = true,
}) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setValue('')
      setError('')
      setBusy(false)
    }
  }, [open])

  const valid = numericPin ? /^\d{4}$/.test(value) : value.length > 0

  async function handleSubmit(e) {
    e.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setError('')
    try {
      await onSubmit(value)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={title} busy={busy}>
      <form onSubmit={handleSubmit} className="space-y-4 p-5 pb-safe">
        {description && <p className="text-sm leading-relaxed text-zinc-600">{description}</p>}
        <label className="block">
          <span className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-zinc-700">
            <Lock size={14} /> {numericPin ? '4자리 비밀번호' : '비밀번호'}
          </span>
          <input
            autoFocus
            type="password"
            inputMode={numericPin ? 'numeric' : 'text'}
            autoComplete="off"
            maxLength={numericPin ? 4 : 50}
            value={value}
            onChange={(e) => setValue(numericPin ? e.target.value.replace(/\D/g, '') : e.target.value)}
            className="w-full rounded-xl border border-zinc-300 px-4 py-3 text-center text-2xl tracking-[0.6em] outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            placeholder="••••"
          />
        </label>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={!valid || busy}
          className={`flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-bold text-white disabled:opacity-40 ${
            danger ? 'bg-red-600 active:bg-red-700' : 'bg-indigo-700 active:bg-indigo-800'
          }`}
        >
          {busy && <Loader2 size={18} className="animate-spin" />}
          {confirmLabel}
        </button>
      </form>
    </Modal>
  )
}
