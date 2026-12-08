import { useState, type FormEvent } from 'react'
import type { Account, AccountType } from '../../types'
import { accountTypes, localDate, money } from '../../types'
import subtypes from '../../../../shared/subtipos-cuentas.json'
import { request } from '../../api/client'
import Button from '../atoms/Button'
import Message from '../atoms/Message'
type Props = {
  companyId: string
  accounts: Account[]
  canEdit: boolean
  reload: () => Promise<void>
  onError: (error: unknown) => void
  notify: (message: string) => void
}
export default function AccountsPanel({
  companyId,
  accounts,
  canEdit,
  reload,
  onError,
  notify,
}: Props) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [newType, setNewType] = useState<AccountType>('ASSET')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    const form = event.currentTarget
    const data = new FormData(form)
    setBusy(true)
    try {
      await request(`/companies/${companyId}/accounts`, {
        method: 'POST',
        body: JSON.stringify({
          code: String(data.get('code')).trim(),
          name: String(data.get('name')).trim(),
          type: data.get('type'),
          subtype: String(data.get('subtype')).trim(),
          openingBalance: String(data.get('openingBalance') ?? '0.00').trim(),
          openingDate: String(data.get('openingDate')),
        }),
      })
      form.reset()
      setNewType('ASSET')
      setOpen(false)
      await reload()
      notify('Cuenta agregada al catálogo')
    } catch (error) {
      setMessage((error as Error).message)
      onError(error)
    } finally {
      setBusy(false)
    }
  }
  async function deactivate(account: Account) {
    if (
      !window.confirm(
        `¿Desactivar la cuenta ${account.code} · ${account.name}?`,
      )
    )
      return
    try {
      await request(`/companies/${companyId}/accounts/${account.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: false }),
      })
      await reload()
      notify('Cuenta desactivada')
    } catch (error) {
      onError(error)
    }
  }
  return (
    <>
      <div className="panel panel-padding">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Catálogo contable</p>
            <h2>Tus cuentas</h2>
            <p className="muted">
              Organiza activos, pasivos, capital, ingresos y gastos.
            </p>
          </div>
          <div className="catalog-actions">
            <a
              className="button button-secondary report-export"
              href={`/api/v1/companies/${companyId}/accounts/export`}
            >
              Exportar Excel
            </a>
            {canEdit && (
              <Button type="button" onClick={() => setOpen(true)}>
                ＋ Nueva cuenta
              </Button>
            )}
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Nombre</th>
                <th>Tipo</th>
                <th>Subtipo</th>
                <th>Saldo actual</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id}>
                  <td>{account.code}</td>
                  <td>{account.name}</td>
                  <td>
                    <span className="type-pill">
                      {accountTypes[account.type]}
                    </span>
                  </td>
                  <td>{account.subtype || '—'}</td>
                  <td>{money(account.balance ?? '0.00')}</td>
                  <td>
                    <span
                      className={`state-pill${account.active ? '' : ' inactive'}`}
                    >
                      {account.active ? 'Activa' : 'Inactiva'}
                    </span>
                  </td>
                  <td>
                    {canEdit && account.active && !account.system && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => deactivate(account)}
                      >
                        Desactivar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {accounts.length === 0 && (
          <p className="empty-state">
            No hay cuentas todavía. Usa “Nueva cuenta” para comenzar.
          </p>
        )}
      </div>
      {open && (
        <form className="panel form-panel" onSubmit={submit}>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Nueva cuenta</p>
              <h2>Agregar al catálogo</h2>
            </div>
            <button
              className="icon-button"
              type="button"
              aria-label="Cerrar formulario"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>
          <div className="form-grid">
            <div>
              <label htmlFor="account-code">Código</label>
              <input
                id="account-code"
                name="code"
                required
                maxLength={32}
                pattern="[A-Za-z0-9.\-]+"
                placeholder="1100"
              />
            </div>
            <div>
              <label htmlFor="account-name">Nombre</label>
              <input
                id="account-name"
                name="name"
                required
                maxLength={160}
                placeholder="Bancos"
              />
            </div>
            <div>
              <label htmlFor="account-type">Tipo de cuenta</label>
              <select
                id="account-type"
                name="type"
                required
                value={newType}
                onChange={(event) =>
                  setNewType(event.target.value as AccountType)
                }
              >
                {(Object.keys(accountTypes) as AccountType[]).map((type) => (
                  <option key={type} value={type}>
                    {accountTypes[type]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="account-subtype">Subtipo</label>
              <select
                id="account-subtype"
                name="subtype"
                key={newType}
                required
                defaultValue=""
              >
                <option value="" disabled>
                  Selecciona un subtipo
                </option>
                {subtypes[newType].map((subtype) => (
                  <option key={subtype} value={subtype}>
                    {subtype}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="account-opening-balance">Saldo inicial</label>
              <input
                id="account-opening-balance"
                name="openingBalance"
                type="number"
                min="0"
                max="9999999999999.99"
                step="0.01"
                defaultValue="0.00"
                required
                disabled={newType === 'REVENUE' || newType === 'EXPENSE'}
              />
              {(newType === 'REVENUE' || newType === 'EXPENSE') && (
                <p className="muted">Ingresos y gastos comienzan en cero.</p>
              )}
            </div>
            <div>
              <label htmlFor="account-opening-date">
                Fecha del saldo inicial
              </label>
              <input
                id="account-opening-date"
                name="openingDate"
                type="date"
                defaultValue={localDate()}
                required
              />
            </div>
          </div>
          <Message text={message} />
          <div className="form-actions">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button disabled={busy}>Guardar cuenta</Button>
          </div>
        </form>
      )}
    </>
  )
}
