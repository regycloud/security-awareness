import { useEffect, useState } from 'react'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import { getCurrentUser } from './services/auth'

function App() {
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const checkSession = async () => {
      try {
        const result = await getCurrentUser()

        if (result.authenticated) {
          setAdmin(result.admin)
        }
      } catch {
        setAdmin(null)
      } finally {
        setLoading(false)
      }
    }

    checkSession()
  }, [])

  if (loading) return <div>Loading...</div>

  return admin ? (
    <Dashboard admin={admin} onLogout={() => setAdmin(null)} />
  ) : (
    <Login onLogin={setAdmin} />
  )
}

export default App