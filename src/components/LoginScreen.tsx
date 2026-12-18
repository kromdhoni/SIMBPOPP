import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { AppSettings } from '../lib/settings'

export function LoginScreen({
  onLogin, settings,
}: { onLogin: (email: string, password: string) => Promise<void>; settings: AppSettings }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onLogin(email, password)
    } catch (err: any) {
      setError(err.message || 'Login gagal.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="login-wrap">
      <div className="login-card">
        <img src="/logo.png" alt="Logo BPOPP YPM" className="login-logo" />
        <h2>{settings.appName}</h2>
        <p className="login-sub">{settings.schoolName} · Sistem Administrasi BPOPP</p>
        <form onSubmit={submit}>
          <div className="field">
            <label>Email</label>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
              placeholder="nama@sekolah.id" autoComplete="username" />
          </div>
          <div className="field">
            <label>Kata sandi</label>
            <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
              placeholder="••••••••" autoComplete="current-password" />
          </div>
          {error && (
            <div className="notice" style={{ marginBottom: 12 }}>
              <AlertTriangle size={16} /><span>{error}</span>
            </div>
          )}
          <button className="btn primary full" disabled={busy}>{busy ? 'Memproses...' : 'Masuk'}</button>
        </form>
        <small className="login-hint">
          Gunakan akun yang didaftarkan admin sekolah pada Firebase Authentication.
        </small>
      </div>
    </div>
  )
}