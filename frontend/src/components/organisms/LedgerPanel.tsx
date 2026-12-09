import { useState, type FormEvent } from 'react'
import type { Account, Ledger } from '../../types'
import { localDate, money } from '../../types'
import { request } from '../../api/client'
import Button from '../atoms/Button'
import Message from '../atoms/Message'
type Props = {
  companyId: string
  accounts: Account[]
  onError: (error: unknown) => void
}
export default function LedgerPanel({ companyId, accounts, onError }: Props) {
  const [accountId, setAccountId] = useState('')
  const [from, setFrom] = useState(`${new Date().getFullYear()}-01-01`)
  const [to, setTo] = useState(localDate)
  const [ledger, setLedger] = useState<Ledger | null>(null)
  const [message, setMessage] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setLedger(null)
    if (from > to) {
      setMessage('La fecha inicial debe ser anterior o igual a la fecha final.')
      return
    }
    try {
      const result = await request<{ data: Ledger }>(
        `/companies/${companyId}/accounts/${accountId}/ledger?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      )
      setLedger(result.data)
    } catch (error) {
      setMessage((error as Error).message)
      onError(error)
    }
  }
  return (
    <>
      <form className="panel panel-padding ledger-filter" onSubmit={submit}>
        <div>
          <p className="eyebrow">Consulta contable</p>
          <h2>Mayor auxiliar</h2>
          <p className="muted">
            Selecciona una cuenta y un periodo para ver sus movimientos.
          </p>
        </div>
        <div className="ledger-fields">
          <div>
            <label htmlFor="ledger-account">Cuenta</label>
            <select
              id="ledger-account"
              required
              value={accountId}
              onChange={(event) => setAccountId(event.target.value)}
            >
              <option value="">Selecciona una cuenta</option>
              {accounts
                .filter((account) => account.active)
                .map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.code} · {account.name}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label htmlFor="ledger-from">Desde</label>
            <input
              id="ledger-from"
              type="date"
              required
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="ledger-to">Hasta</label>
            <input
              id="ledger-to"
              type="date"
              required
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </div>
          <Button>Consultar</Button>
        </div>
      </form>
      <Message text={message} />
      {ledger && (
        <div className="panel panel-padding ledger-result">
          <div className="section-heading">
            <div>
              <p className="eyebrow">
                {from} — {to}
              </p>
              <h2>
                {ledger.account.code} · {ledger.account.name}
              </h2>
            </div>
          </div>
          <div className="stats-grid ledger-balances">
            <article className="balance-card">
              <small>Saldo inicial</small>
              <strong>{money(ledger.openingBalance)}</strong>
            </article>
            <article className="balance-card">
              <small>Saldo final</small>
              <strong>{money(ledger.closingBalance)}</strong>
            </article>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Concepto</th>
                  <th>Debe</th>
                  <th>Haber</th>
                  <th>Saldo</th>
                </tr>
              </thead>
              <tbody>
                {ledger.movements.map((movement, index) => (
                  <tr key={`${movement.entry_id}-${index}`}>
                    <td>{movement.entry_date.slice(0, 10)}</td>
                    <td>
                      {movement.description ||
                        movement.entry_description ||
                        '—'}
                    </td>
                    <td>{money(movement.debit)}</td>
                    <td>{money(movement.credit)}</td>
                    <td>{money(movement.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {ledger.movements.length === 0 && (
            <p className="empty-state">Sin movimientos en este periodo.</p>
          )}
        </div>
      )}
    </>
  )
}
