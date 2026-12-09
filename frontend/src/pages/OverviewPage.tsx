import { useEffect, useState } from 'react'
import type { Account, FinancialStatements, Page } from '../types'
import { accountTypes, localDate, money } from '../types'
import { request } from '../api/client'
export default function OverviewPage({
  companyId,
  accounts,
  navigate,
}: {
  companyId: string
  accounts: Account[]
  navigate: (page: Page) => void
}) {
  const [result, setResult] = useState<FinancialStatements | null>(null)

  useEffect(() => {
    let active = true
    const from = `${new Date().getFullYear()}-01-01`
    const to = localDate()
    request<{ data: FinancialStatements }>(
      `/companies/${companyId}/reports/statements?from=${from}&to=${to}`,
    )
      .then((response) => {
        if (active) setResult(response.data)
      })
      .catch(() => {
        if (active) setResult(null)
      })
    return () => {
      active = false
    }
  }, [companyId])

  const netIncome = Number(result?.incomeStatement.netIncome ?? '0')

  return (
    <>
      <div className="stats-grid">
        <article className="stat-card">
          <span className="stat-icon green" aria-hidden="true">
            ▤
          </span>
          <span className="stat-label">Cuentas registradas</span>
          <strong>{accounts.length}</strong>
          <small>En el catálogo de la empresa</small>
        </article>
        <article className="stat-card">
          <span className="stat-icon amber" aria-hidden="true">
            ＋
          </span>
          <span className="stat-label">Resultado del año</span>
          <strong className={netIncome < 0 ? 'loss-text' : 'profit-text'}>
            {result ? money(result.incomeStatement.netIncome) : '—'}
          </strong>
          <small>
            {netIncome < 0
              ? 'Pérdida'
              : netIncome > 0
                ? 'Utilidad'
                : 'Sin utilidad ni pérdida'}
            : ingresos menos gastos
          </small>
        </article>
        <article className="stat-card">
          <span className="stat-icon blue" aria-hidden="true">
            ≋
          </span>
          <span className="stat-label">Mayor</span>
          <strong>Movimientos por cuenta</strong>
          <small>Consulta saldos en un periodo</small>
        </article>
      </div>
      <div className="panel welcome-panel">
        <div>
          <p className="eyebrow">Tu espacio contable</p>
          <h2>Mantén tus operaciones al día.</h2>
          <p className="muted">
            Consulta tus cuentas, registra movimientos y revisa tu utilidad o
            pérdida en los estados financieros.
          </p>
          <button
            className="button button-primary"
            type="button"
            onClick={() => navigate('accounts')}
          >
            Abrir catálogo <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <span>₊</span>
          <span>≋</span>
          <span>✓</span>
        </div>
      </div>
      <div className="panel panel-padding">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Catálogo</p>
            <h2>Cuentas recientes</h2>
          </div>
          <button
            className="text-button"
            type="button"
            onClick={() => navigate('accounts')}
          >
            Ver todas →
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Nombre</th>
                <th>Tipo</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {accounts
                .filter((account) => account.active)
                .slice(0, 5)
                .map((account) => (
                  <tr key={account.id}>
                    <td>{account.code}</td>
                    <td>{account.name}</td>
                    <td>{accountTypes[account.type]}</td>
                    <td className="success">Activa</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {accounts.length === 0 && (
          <p className="empty-state">
            Aún no hay cuentas. Agrega la primera desde el catálogo.
          </p>
        )}
      </div>
    </>
  )
}
