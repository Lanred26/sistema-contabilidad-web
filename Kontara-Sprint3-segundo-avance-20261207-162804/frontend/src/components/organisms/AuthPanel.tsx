import { useState, type FormEvent } from 'react'
import Button from '../atoms/Button'
import Message from '../atoms/Message'
import { request } from '../../api/client'
import type { User } from '../../types'
export default function AuthPanel({
  onLogin,
}: {
  onLogin: (user: User) => void
}) {
  const [message, setMessage] = useState('')
  const [signupMessage, setSignupMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      const result = await request<{ user: User }>('/auth/sessions', {
        method: 'POST',
        body: JSON.stringify({
          email: data.get('email'),
          password: data.get('password'),
        }),
      })
      onLogin(result.user)
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function signup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSignupMessage('')
    const data = new FormData(event.currentTarget)
    const credentials = {
      email: data.get('email'),
      password: data.get('password'),
    }
    setBusy(true)
    try {
      await request('/auth/development-users', {
        method: 'POST',
        body: JSON.stringify({
          ...credentials,
          name: data.get('name'),
          companyName: data.get('companyName'),
        }),
      })
      const result = await request<{ user: User }>('/auth/sessions', {
        method: 'POST',
        body: JSON.stringify(credentials),
      })
      onLogin(result.user)
    } catch (error) {
      setSignupMessage((error as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="login-layout" aria-labelledby="login-title">
      <div className="login-intro">
        <p className="eyebrow">Tu negocio, en orden</p>
        <h1>Una vista clara de tus cuentas.</h1>
        <p>
          Registra movimientos, consulta tus cuentas y revisa tu utilidad o
          pérdida.
        </p>
        <div className="login-note">
          <span className="note-icon" aria-hidden="true">
            ✓
          </span>
          <span>Tu información se consulta directamente desde el sistema.</span>
        </div>
      </div>
      <div className="panel login-card">
        <p className="eyebrow">Bienvenido</p>
        <h2 id="login-title">Inicia sesión</h2>
        <p className="muted">Ingresa con tu correo y contraseña.</p>
        <form onSubmit={login} method="post">
          <label htmlFor="login-email">Correo electrónico</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            required
            maxLength={254}
            placeholder="nombre@empresa.com"
          />
          <label htmlFor="login-password">Contraseña</label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
            placeholder="Tu contraseña"
          />
          <Button className="button-wide" disabled={busy}>
            Entrar →
          </Button>
        </form>
        <Message text={message} />
        <details className="demo-details">
          <summary>¿Es tu primera vez? Crear acceso de prueba</summary>
          <form onSubmit={signup} method="post" className="signup-form">
            <label htmlFor="signup-name">Tu nombre</label>
            <input
              id="signup-name"
              name="name"
              autoComplete="name"
              required
              maxLength={160}
            />
            <label htmlFor="signup-company">Nombre de la empresa</label>
            <input
              id="signup-company"
              name="companyName"
              required
              maxLength={160}
            />
            <label htmlFor="signup-email">Correo electrónico</label>
            <input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
            <label htmlFor="signup-password">
              Contraseña (mínimo 12 caracteres)
            </label>
            <input
              id="signup-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={128}
            />
            <Button variant="secondary" className="button-wide" disabled={busy}>
              Crear acceso de prueba
            </Button>
            <Message text={signupMessage} />
          </form>
        </details>
      </div>
    </section>
  )
}
