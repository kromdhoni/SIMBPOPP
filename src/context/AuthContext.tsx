import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth'
import { auth } from '../lib/firebase'

type AuthContextValue = {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export const useAuth = (): AuthContextValue | undefined => {
  return useContext(AuthContext)
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Jika Firebase tidak dikonfigurasi (mis. demo lokal), jangan pasang listener.
    if (!auth) {
      setIsLoading(false)
      return
    }
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser)
      setIsLoading(false)
    })
    return () => unsubscribe()
  }, [])

  const login = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase belum dikonfigurasi. Isi file .env lalu restart aplikasi.')
    try {
      await signInWithEmailAndPassword(auth, email, password)
    } catch (err: any) {
      throw new Error(pesanError(err))
    }
  }

  const register = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase belum dikonfigurasi. Isi file .env lalu restart aplikasi.')
    try {
      await createUserWithEmailAndPassword(auth, email, password)
    } catch (err: any) {
      throw new Error(pesanError(err))
    }
  }

  const logout = async () => {
    if (!auth) return
    try {
      await signOut(auth)
    } catch (err: any) {
      throw new Error(pesanError(err))
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

function pesanError(err: any): string {
  const code: string = err?.code || ''
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found'))
    return 'Email atau kata sandi salah.'
  if (code.includes('email-already-in-use')) return 'Email sudah terdaftar. Silakan masuk.'
  if (code.includes('weak-password')) return 'Kata sandi terlalu lemah (minimal 6 karakter).'
  if (code.includes('invalid-email')) return 'Format email tidak valid.'
  if (code.includes('too-many-requests')) return 'Terlalu banyak percobaan. Coba lagi nanti.'
  if (code.includes('network-request-failed')) return 'Koneksi internet bermasalah.'
  return err?.message || 'Terjadi kesalahan. Coba lagi.'
}
