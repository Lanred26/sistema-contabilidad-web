import { useState, type FormEvent } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { request } from '../../api/client'
import type {
  AccountType,
  FinancialStatements,
  MonthlyResults,
  TrialBalance,
} from '../../types'
import { accountTypes, localDate, money } from '../../types'
import Button from '../atoms/Button'
import Message from '../atoms/Message'

type Props = {
  companyId: string
  onError: (error: unknown) => void
}

const chartTypes: AccountType[] = [
  'ASSET',
  'LIABILITY',
  'EQUITY',
  'REVENUE',
  'EXPENSE',
]

export default function ReportsPanel({ companyId, onError }: Props) {
  const [from, setFrom] = useState(`${new Date().getFullYear()}-01-01`)
  const [to, setTo] = useState(localDate)
  const [report, setReport] = useState<TrialBalance | null>(null)
  const [statements, setStatements] = useState<FinancialStatements | null>(null)
  const [monthly, setMonthly] = useState<MonthlyResults | null>(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setReport(null)
    setStatements(null)
    setMonthly(null)

    if (from > to) {
      setMessage('La fecha inicial debe ser anterior o igual a la fecha final.')
      return
    }

    setLoading(true)

    try {
      const query = new URLSearchParams({ from, to })
      const [balanceResponse, statementsResponse, monthlyResponse] =
        await Promise.all([
          request<{ data: TrialBalance }>(
            `/companies/${companyId}/reports/trial-balance?${query}`,
          ),
          request<{ data: FinancialStatements }>(
            `/companies/${companyId}/reports/statements?${query}`,
          ),
          request<{ data: MonthlyResults }>(
            `/companies/${companyId}/reports/monthly?year=${to.slice(0, 4)}`,
          ),
        ])
      setReport(balanceResponse.data)
      setStatements(statementsResponse.data)
      setMonthly(monthlyResponse.data)
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'No se pudo generar el reporte.',
      )
      onError(error)
    } finally {
      setLoading(false)
    }
  }

  const chartData = chartTypes.map((type) => {
    const rows = report?.rows.filter((row) => row.account.type === type) ?? []

    return {
      type: accountTypes[type],
      debe: rows.reduce((sum, row) => sum + Number(row.periodDebit), 0),
      haber: rows.reduce((sum, row) => sum + Number(row.periodCredit), 0),
    }
  })
  const monthlyChart =
    monthly?.months.map((row) => ({
      mes: new Intl.DateTimeFormat('es-MX', { month: 'short' }).format(
        new Date(monthly.year, row.month - 1, 1),
      ),
      ingresos: Number(row.revenue),
      gastos: Number(row.expenses),
      resultado: Number(row.netIncome),
    })) ?? []
  const netIncome = Number(statements?.incomeStatement.netIncome ?? '0')

  return (
    <>
      <form className="panel panel-padding ledger-filter" onSubmit={submit}>
        <div>
          <p className="eyebrow">Reportes financieros</p>
          <h2>Estado de resultados</h2>
          <p className="muted">
            Consulta ingresos, gastos y la utilidad o pérdida del periodo.
          </p>
        </div>

        <div className="report-fields">
          <div>
            <label htmlFor="report-from">Desde</label>
            <input
              id="report-from"
              type="date"
              required
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="report-to">Hasta</label>
            <input
              id="report-to"
              type="date"
              required
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </div>
          <Button disabled={loading}>
            {loading ? 'Generando…' : 'Generar estados'}
          </Button>
        </div>
      </form>

      <Message text={message} />

      {report && (
        <>
          {statements && (
            <section
              className="panel panel-padding report-result"
              aria-label="Estado de resultados"
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">
                    {statements.from} — {statements.to}
                  </p>
                  <h2>Estado de resultados</h2>
                </div>
                <span
                  className={`result-badge ${netIncome < 0 ? 'loss' : 'profit'}`}
                >
                  {netIncome < 0
                    ? 'Pérdida'
                    : netIncome > 0
                      ? 'Utilidad'
                      : 'Sin utilidad ni pérdida'}
                  : {money(statements.incomeStatement.netIncome)}
                </span>
              </div>
              <div className="statement-columns">
                <div>
                  <h3>Ingresos</h3>
                  {statements.incomeStatement.revenue.map((row) => (
                    <div className="statement-line" key={row.account.id}>
                      <span>
                        {row.account.code} · {row.account.name}
                      </span>
                      <strong>{money(row.amount)}</strong>
                    </div>
                  ))}
                  <div className="statement-line statement-total">
                    <span>Total de ingresos</span>
                    <strong>
                      {money(statements.incomeStatement.totalRevenue)}
                    </strong>
                  </div>
                </div>
                <div>
                  <h3>Gastos</h3>
                  {statements.incomeStatement.expenses.map((row) => (
                    <div className="statement-line" key={row.account.id}>
                      <span>
                        {row.account.code} · {row.account.name}
                      </span>
                      <strong>{money(row.amount)}</strong>
                    </div>
                  ))}
                  <div className="statement-line statement-total">
                    <span>Total de gastos</span>
                    <strong>
                      {money(statements.incomeStatement.totalExpenses)}
                    </strong>
                  </div>
                </div>
              </div>
              <p className="report-chart-note">
                Resultado neto = ingresos menos gastos del periodo. Un valor
                negativo representa pérdida.
              </p>
            </section>
          )}

          {monthly && (
            <section
              className="panel panel-padding report-chart"
              aria-label="Resultado mensual"
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Comparativo {monthly.year}</p>
                  <h2>Utilidad y pérdida mes a mes</h2>
                </div>
              </div>
              <div className="report-chart-area">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={monthlyChart}
                    margin={{ top: 8, right: 10, left: 0, bottom: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="mes" />
                    <YAxis
                      width={75}
                      tickFormatter={(value: number) =>
                        value.toLocaleString('es-MX')
                      }
                    />
                    <Tooltip formatter={(value) => money(String(value ?? 0))} />
                    <Legend />
                    <Bar name="Ingresos" dataKey="ingresos" fill="#286448" />
                    <Bar name="Gastos" dataKey="gastos" fill="#d5a35c" />
                    <Bar
                      name="Utilidad / pérdida"
                      dataKey="resultado"
                      fill="#4d7398"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {statements && (
            <section
              className="panel panel-padding report-result"
              aria-label="Balance general"
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Al {statements.to}</p>
                  <h2>Balance general</h2>
                </div>
              </div>
              <div className="statement-columns">
                <div>
                  <h3>Activo</h3>
                  {statements.balanceSheet.assets.map((row) => (
                    <div className="statement-line" key={row.account.id}>
                      <span>{row.account.name}</span>
                      <strong>{money(row.amount)}</strong>
                    </div>
                  ))}
                  <div className="statement-line statement-total">
                    <span>Total activo</span>
                    <strong>
                      {money(statements.balanceSheet.totalAssets)}
                    </strong>
                  </div>
                </div>
                <div>
                  <h3>Pasivo y capital</h3>
                  {statements.balanceSheet.liabilities.map((row) => (
                    <div className="statement-line" key={row.account.id}>
                      <span>{row.account.name}</span>
                      <strong>{money(row.amount)}</strong>
                    </div>
                  ))}
                  {statements.balanceSheet.equity.map((row) => (
                    <div className="statement-line" key={row.account.id}>
                      <span>{row.account.name}</span>
                      <strong>{money(row.amount)}</strong>
                    </div>
                  ))}
                  <div className="statement-line">
                    <span>Resultado acumulado</span>
                    <strong>
                      {money(statements.balanceSheet.accumulatedResult)}
                    </strong>
                  </div>
                  <div className="statement-line statement-total">
                    <span>Total pasivo y capital</span>
                    <strong>
                      {money(statements.balanceSheet.totalLiabilitiesAndEquity)}
                    </strong>
                  </div>
                </div>
              </div>
            </section>
          )}

          <section
            className="panel panel-padding report-result"
            aria-label="Balanza de comprobación"
          >
            <div className="section-heading">
              <div>
                <p className="eyebrow">
                  {report.from} — {report.to}
                </p>
                <h2>Movimientos por cuenta</h2>
              </div>
              <div className="catalog-actions">
                <span
                  className={`balance-badge${report.balanced ? ' balanced' : ''}`}
                >
                  {report.balanced ? 'Balanza cuadrada' : 'Revisar balanza'}
                </span>
                <a
                  className="button button-secondary report-export"
                  href={`/api/v1/companies/${companyId}/reports/export?from=${encodeURIComponent(report.from)}&to=${encodeURIComponent(report.to)}`}
                >
                  Exportar Excel
                </a>
              </div>
            </div>

            <div className="table-wrap">
              <table className="report-table">
                <thead>
                  <tr>
                    <th rowSpan={2}>Cuenta</th>
                    <th colSpan={2}>Saldo inicial</th>
                    <th colSpan={2}>Movimientos</th>
                    <th colSpan={2}>Saldo final</th>
                  </tr>
                  <tr>
                    <th>Debe</th>
                    <th>Haber</th>
                    <th>Debe</th>
                    <th>Haber</th>
                    <th>Debe</th>
                    <th>Haber</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((row) => (
                    <tr key={row.account.id}>
                      <td>
                        {row.account.code} · {row.account.name}
                      </td>
                      <td>{money(row.openingDebit)}</td>
                      <td>{money(row.openingCredit)}</td>
                      <td>{money(row.periodDebit)}</td>
                      <td>{money(row.periodCredit)}</td>
                      <td>{money(row.closingDebit)}</td>
                      <td>{money(row.closingCredit)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th>Totales</th>
                    <td>{money(report.totals.openingDebit)}</td>
                    <td>{money(report.totals.openingCredit)}</td>
                    <td>{money(report.totals.periodDebit)}</td>
                    <td>{money(report.totals.periodCredit)}</td>
                    <td>{money(report.totals.closingDebit)}</td>
                    <td>{money(report.totals.closingCredit)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {report.rows.length === 0 && (
              <p className="empty-state">No hay cuentas registradas.</p>
            )}
          </section>

          {report.rows.length > 0 && (
            <section
              className="panel panel-padding report-chart"
              aria-label="Gráfica de movimientos"
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Visualización</p>
                  <h2>Movimientos del periodo por tipo de cuenta</h2>
                </div>
              </div>
              <div className="report-chart-area">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 10, left: 0, bottom: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="type" />
                    <YAxis
                      width={75}
                      tickFormatter={(value: number) =>
                        value.toLocaleString('es-MX')
                      }
                    />
                    <Tooltip />
                    <Legend />
                    <Bar
                      name="Debe"
                      dataKey="debe"
                      fill="#286448"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      name="Haber"
                      dataKey="haber"
                      fill="#d5a35c"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="report-chart-note">
                La tabla muestra los importes exactos; la gráfica resume los
                movimientos por tipo.
              </p>
            </section>
          )}
        </>
      )}
    </>
  )
}
