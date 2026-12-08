import { useState, type FormEvent } from 'react'
import type { Account } from '../../types'
import { accountTypes, decimalCents, localDate, money } from '../../types'
import { request } from '../../api/client'
import Button from '../atoms/Button'
import Message from '../atoms/Message'

type Props = {
  companyId: string
  accounts: Account[]
  onSaved: () => void
  onError: (error: unknown) => void
  notify: (message: string) => void
}

export default function JournalPanel({
  companyId,
  accounts,
  onSaved,
  onError,
  notify,
}: Props) {
  const [date, setDate] = useState(localDate)
  const [description, setDescription] = useState('')
  const [accountId, setAccountId] = useState('')
  const [counterpartId, setCounterpartId] = useState('')
  const [side, setSide] = useState<'DEBE' | 'HABER'>('DEBE')
  const [amount, setAmount] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const available = accounts.filter(
    (account) => account.active && !account.system,
  )
  const validAmount = (decimalCents(amount) ?? 0n) > 0n
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      !accountId ||
      !counterpartId ||
      accountId === counterpartId ||
      !validAmount
    ) {
      setMessage('Elige dos cuentas distintas y un importe mayor a cero.')
      return
    }

    setBusy(true)
    setMessage('')

    try {
      await request(`/companies/${companyId}/journal-entries`, {
        method: 'POST',
        body: JSON.stringify({
          date,
          description: description.trim(),
          lines: [
            side === 'DEBE'
              ? { accountId, debit: amount }
              : { accountId, credit: amount },
            side === 'DEBE'
              ? { accountId: counterpartId, credit: amount }
              : { accountId: counterpartId, debit: amount },
          ],
        }),
      })

      setDate(localDate())
      setDescription('')
      setAccountId('')
      setCounterpartId('')
      setAmount('')
      notify('Movimiento registrado correctamente')
      onSaved()
    } catch (error) {
      setMessage((error as Error).message)
      onError(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="panel form-panel" onSubmit={submit}>
      <div className="section-heading">
        <div>
          <p className="eyebrow">Registro contable</p>
          <h2>Registrar movimiento</h2>
          <p className="muted">
            Elige una cuenta, su contrapartida y el importe. La utilidad o
            pérdida aparecerá en el Estado de resultados.
          </p>
        </div>
      </div>

      <div className="form-grid">
        <div>
          <label htmlFor="movement-date">Fecha</label>
          <input
            id="movement-date"
            type="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="movement-description">Concepto</label>
          <input
            id="movement-description"
            maxLength={240}
            required
            placeholder="Ej. Pago de proveedor"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="movement-account">Cuenta</label>
          <select
            id="movement-account"
            required
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
          >
            <option value="">Selecciona una cuenta</option>
            {available.map((account) => (
              <option key={account.id} value={account.id}>
                {account.code} · {account.name} ({accountTypes[account.type]})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="movement-side">Lado de esta cuenta</label>
          <select
            id="movement-side"
            value={side}
            onChange={(event) =>
              setSide(event.target.value as 'DEBE' | 'HABER')
            }
          >
            <option value="DEBE">Debe</option>
            <option value="HABER">Haber</option>
          </select>
        </div>
        <div>
          <label htmlFor="movement-counterpart">Cuenta contrapartida</label>
          <select
            id="movement-counterpart"
            required
            value={counterpartId}
            onChange={(event) => setCounterpartId(event.target.value)}
          >
            <option value="">Selecciona otra cuenta</option>
            {available
              .filter((account) => account.id !== accountId)
              .map((account) => (
                <option key={account.id} value={account.id}>
                  {account.code} · {account.name} ({accountTypes[account.type]})
                </option>
              ))}
          </select>
        </div>
        <div>
          <label htmlFor="movement-amount">Importe</label>
          <input
            id="movement-amount"
            type="number"
            min="0.01"
            max="9999999999999.99"
            step="0.01"
            required
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
      </div>

      <p className="muted movement-summary">
        Se registrarán {money(amount || '0.00')} en Debe y Haber, cada uno en
        una cuenta distinta.
      </p>
      <Message text={message} />
      <div className="form-actions">
        <Button
          disabled={
            busy ||
            !validAmount ||
            !accountId ||
            !counterpartId ||
            accountId === counterpartId
          }
        >
          Registrar movimiento
        </Button>
      </div>
    </form>
  )
}
