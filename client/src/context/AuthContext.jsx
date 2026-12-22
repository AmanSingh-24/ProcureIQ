// React context providing authentication state and actions.
import { createContext } from 'react'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  return <AuthContext.Provider value={null}>{children}</AuthContext.Provider>
}
