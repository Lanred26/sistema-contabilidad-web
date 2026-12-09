export type Role = 'ADMIN' | 'ACCOUNTANT' | 'VIEWER'
export type AccountType =
  | 'ASSET'
  | 'LIABILITY'
  | 'EQUITY'
  | 'REVENUE'
  | 'EXPENSE'
export interface CompanyMembership {
  company_id: string
  role: Role
}
export interface User {
  id: string
  email: string
  name: string
  companies: CompanyMembership[]
}
export interface Member {
  id: string
  userId: string
  email: string
  name: string
  role: Role
  active: boolean
}
export interface Account {
  id: string
  code: string
  name: string
  type: AccountType
  subtype: string | null
  active: boolean
  balance?: string
  system?: boolean
  created_at?: string
  updated_at?: string
}
export interface JournalLine {
  key: number
  accountId: string
  description: string
  debit: string
  credit: string
}
export interface LedgerMovement {
  entry_id: string
  entry_date: string
  description: string | null
  entry_description: string
  debit: string
  credit: string
  balance: string
}
export interface Ledger {
  account: Account
  from: string
  to: string
  openingBalance: string
  closingBalance: string
  movements: LedgerMovement[]
}
export interface TrialBalanceAmounts {
  openingDebit: string
  openingCredit: string
  periodDebit: string
  periodCredit: string
  closingDebit: string
  closingCredit: string
}
export interface TrialBalanceRow extends TrialBalanceAmounts {
  account: Account
}
export interface TrialBalance {
  from: string
  to: string
  rows: TrialBalanceRow[]
  totals: TrialBalanceAmounts
  balanced: boolean
}
export interface StatementSection {
  account: Account
  amount: string
}
export interface FinancialStatements {
  from: string
  to: string
  incomeStatement: {
    revenue: StatementSection[]
    expenses: StatementSection[]
    totalRevenue: string
    totalExpenses: string
    netIncome: string
  }
  balanceSheet: {
    assets: StatementSection[]
    liabilities: StatementSection[]
    equity: StatementSection[]
    totalAssets: string
    totalLiabilities: string
    registeredEquity: string
    accumulatedResult: string
    totalEquity: string
    totalLiabilitiesAndEquity: string
    difference: string
    balanced: boolean
  }
}
export interface MonthlyResults {
  year: number
  months: {
    month: number
    revenue: string
    expenses: string
    netIncome: string
  }[]
}
export type Page = 'overview' | 'accounts' | 'journal' | 'ledger' | 'reports' | 'team'
export const accountTypes: Record<AccountType, string> = {
  ASSET: 'Activo',
  LIABILITY: 'Pasivo',
  EQUITY: 'Capital',
  REVENUE: 'Ingreso',
  EXPENSE: 'Gasto',
}
export const roleNames: Record<Role, string> = {
  ADMIN: 'Administrador',
  ACCOUNTANT: 'Contabilidad',
  VIEWER: 'Solo lectura',
}
export function localDate() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
}
export function decimalCents(value: string): bigint | null {
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(value)) return null
  const [whole, fraction = ''] = value.split('.')
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))
}
export function money(value: string | bigint): string {
  let cents: bigint

  if (typeof value === 'bigint') {
    cents = value
  } else {
    const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(value)
    if (!match) return '—'

    const whole = BigInt(match[2])
    const fraction = BigInt((match[3] ?? '').padEnd(2, '0'))
    cents = (whole * 100n + fraction) * (match[1] ? -1n : 1n)
  }

  const sign = cents < 0n ? '-' : ''
  const amount = cents < 0n ? -cents : cents
  return `${sign}$${(amount / 100n).toLocaleString('es-MX')}.${String(amount % 100n).padStart(2, '0')}`
}
