import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from 'react-router-dom'

import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Campaigns from './pages/Campaigns'
import Participants from './pages/Participants'
import CampaignDetails from './pages/CampaignDetails'
import Reports from './pages/Reports'
import Simulation from './pages/Simulation'
import EmailTemplates from './pages/EmailTemplates'
import AuditLogs from './pages/AuditLogs'

import { getCurrentUser, logout } from './services/auth'
import { getCampaigns } from './services/campaigns'
import { getParticipants } from './services/participants'

// Protected route
function ProtectedRoute({ admin, children }) {
  if (!admin) {
    return <Navigate to="/login" replace />
  }

  return children
}

// Main application content
function AppContent() {
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)

  const [campaigns, setCampaigns] = useState([])
  const [campaignsLoading, setCampaignsLoading] = useState(true)

  const [participants, setParticipants] = useState([])
  const [participantsLoading, setParticipantsLoading] = useState(true)

  const navigate = useNavigate()

  // Load admin session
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

  // Load campaigns from MySQL
  useEffect(() => {
    if (!admin) {
      setCampaignsLoading(false)
      return
    }

    const loadCampaigns = async () => {
      try {
        setCampaignsLoading(true)

        const data = await getCampaigns()

        setCampaigns(data)
      } catch (error) {
        console.error('Failed to load campaigns:', error)
        alert('Failed to load campaigns from database.')
      } finally {
        setCampaignsLoading(false)
      }
    }

    loadCampaigns()
  }, [admin])

  // Load participants from MySQL
  useEffect(() => {
    if (!admin) {
      setParticipantsLoading(false)
      return
    }

    const loadParticipants = async () => {
      try {
        setParticipantsLoading(true)

        const data = await getParticipants()

        setParticipants(data)
      } catch (error) {
        console.error('Failed to load participants:', error)
        alert('Failed to load participants from database.')
      } finally {
        setParticipantsLoading(false)
      }
    }

    loadParticipants()
  }, [admin])

  // Handle login
  const handleLogin = (adminData) => {
    setAdmin(adminData)
    navigate('/')
  }

  // Handle logout
  const handleLogout = async () => {
    try {
      await logout()
    } finally {
      setAdmin(null)
      setCampaigns([])
      setParticipants([])
      navigate('/login')
    }
  }

  if (loading) {
    return <div>Loading...</div>
  }

  if (admin && (campaignsLoading || participantsLoading)) {
    return <div>Loading application data...</div>
  }

  return (
    <Routes>

      {/* Public simulation route */}
      <Route
        path="/simulation/email"
        element={<Simulation />}
      />

      {/* Admin login */}
      <Route
        path="/login"
        element={
          admin ? (
            <Navigate to="/" replace />
          ) : (
            <Login onLogin={handleLogin} />
          )
        }
      />

      {/* Dashboard */}
      <Route
        path="/"
        element={
          <ProtectedRoute admin={admin}>
            <Dashboard
              admin={admin}
              onLogout={handleLogout}
            />
          </ProtectedRoute>
        }
      />

      {/* Campaigns */}
      <Route
        path="/campaigns"
        element={
          <ProtectedRoute admin={admin}>
            <Campaigns
              admin={admin}
              onLogout={handleLogout}
              campaigns={campaigns}
              setCampaigns={setCampaigns}
            />
          </ProtectedRoute>
        }
      />

      {/* Campaign details */}
      <Route
        path="/campaigns/:id"
        element={
          <ProtectedRoute admin={admin}>
            <CampaignDetails
              admin={admin}
              onLogout={handleLogout}
              campaigns={campaigns}
              setCampaigns={setCampaigns}
              participants={participants}
            />
          </ProtectedRoute>
        }
      />

      {/* Participants */}
      <Route
        path="/participants"
        element={
          <ProtectedRoute admin={admin}>
            <Participants
              admin={admin}
              onLogout={handleLogout}
              participants={participants}
              setParticipants={setParticipants}
            />
          </ProtectedRoute>
        }
      />

      {/* Reports */}
      <Route
        path="/reports"
        element={
          <ProtectedRoute admin={admin}>
            <Reports
              admin={admin}
              onLogout={handleLogout}
              campaigns={campaigns}
              participants={participants}
            />
          </ProtectedRoute>
        }
      />

      {/* Email Templates */}
      <Route
        path="/email-templates"
        element={
          <ProtectedRoute admin={admin}>
            <EmailTemplates
              admin={admin}
              onLogout={handleLogout}
            />
          </ProtectedRoute>
        }
      />

      {/* Audit Logs */}
      <Route
        path="/audit-logs"
        element={
          <ProtectedRoute admin={admin}>
            <AuditLogs
              admin={admin}
              onLogout={handleLogout}
              campaigns={campaigns}
            />
          </ProtectedRoute>
        }
      />

      {/* Not found */}
      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />

    </Routes>
  )
}

// App entry point
function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  )
}

export default App