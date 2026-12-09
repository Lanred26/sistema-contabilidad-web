import { useEffect, useState, type FormEvent } from 'react'
import { request } from '../../api/client'
import type { Member, Role } from '../../types'
import { roleNames } from '../../types'
import Button from '../atoms/Button'
import Message from '../atoms/Message'

type Props = {
  companyId: string
  currentUserId: string
  onError: (error: unknown) => void
  notify: (message: string) => void
}

export default function TeamPanel({
  companyId,
  currentUserId,
  onError,
  notify,
}: Props) {
  const [members, setMembers] = useState<Member[]>([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('ACCOUNTANT')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    try {
      const response = await request<{ data: Member[] }>(
        `/companies/${companyId}/members`,
      )
      setMembers(response.data)
    } catch (error) {
      onError(error)
    }
  }

  useEffect(() => {
    void load()
  }, [companyId])

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')

    try {
      await request(`/companies/${companyId}/members`, {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), role }),
      })
      setEmail('')
      await load()
      notify('Integrante agregado a la empresa')
    } catch (error) {
      setMessage((error as Error).message)
      onError(error)
    } finally {
      setBusy(false)
    }
  }

  async function change(member: Member, changes: Partial<Pick<Member, 'role' | 'active'>>) {
    setBusy(true)
    setMessage('')

    try {
      await request(`/companies/${companyId}/members/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      })
      await load()
      notify('Acceso actualizado')
    } catch (error) {
      setMessage((error as Error).message)
      onError(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="panel panel-padding">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Equipo de la empresa</p>
            <h2>Administrar integrantes</h2>
            <p className="muted">
              Agrega una persona que ya tenga un acceso a Kontara. Solo un
              administrador puede cambiar permisos.
            </p>
          </div>
        </div>

        <form className="team-add" onSubmit={add}>
          <div>
            <label htmlFor="team-email">Correo de la persona</label>
            <input
              id="team-email"
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="persona@ejemplo.com"
            />
          </div>
          <div>
            <label htmlFor="team-role">Permiso</label>
            <select id="team-role" value={role}
              onChange={(event) => setRole(event.target.value as Role)}>
              <option value="ACCOUNTANT">Contabilidad</option>
              <option value="VIEWER">Solo lectura</option>
              <option value="ADMIN">Administrador</option>
            </select>
          </div>
          <Button disabled={busy}>Agregar integrante</Button>
        </form>
        <Message text={message} />
      </section>

      <section className="panel panel-padding team-list">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Accesos</p>
            <h2>Personas de la empresa</h2>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Permiso</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id}>
                  <td>{member.name}{member.userId === currentUserId ? ' (tú)' : ''}</td>
                  <td>{member.email}</td>
                  <td>
                    {member.userId === currentUserId ? roleNames[member.role] : (
                      <select
                        aria-label={`Permiso de ${member.name}`}
                        value={member.role}
                        disabled={busy || !member.active}
                        onChange={(event) => void change(member, { role: event.target.value as Role })}
                      >
                        <option value="ADMIN">Administrador</option>
                        <option value="ACCOUNTANT">Contabilidad</option>
                        <option value="VIEWER">Solo lectura</option>
                      </select>
                    )}
                  </td>
                  <td>{member.active ? 'Activo' : 'Desactivado'}</td>
                  <td>
                    {member.userId !== currentUserId && (
                      <button
                        type="button"
                        className="text-button"
                        disabled={busy}
                        onClick={() => void change(member, { active: !member.active })}
                      >
                        {member.active ? 'Desactivar' : 'Reactivar'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
