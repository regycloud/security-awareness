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

import { getCurrentUser, logout } from './services/auth'

// Shared mock data
const initialCampaigns = [
  {
    id: 1,
    name: 'Year-End Security Awareness',
    description: 'Year-end security awareness simulation.',
    start_date: '2026-12-19',
    end_date: '2027-01-04',
    participants: 50,
    status: 'Active',
    assignedParticipants: [],
  },
  {
    id: 2,
    name: 'Password Security Test',
    description: 'Password security awareness campaign.',
    start_date: '2026-11-01',
    end_date: '2026-11-15',
    participants: 35,
    status: 'Completed',
    assignedParticipants: [],
  },
  {
    id: 3,
    name: 'Suspicious Attachment Test',
    description: 'Email attachment awareness campaign.',
    start_date: '2026-10-01',
    end_date: '2026-10-10',
    participants: 40,
    status: 'Completed',
    assignedParticipants: [],
  },
]

const initialParticipants = [
  {
    id: 1,
    employee_id: 'PGAS001',
    employee_name: 'John Doe',
    department: 'Network Operations',
  },
  {
    id: 2,
    employee_id: 'PGAS002',
    employee_name: 'Jane Smith',
    department: 'Finance',
  },
  {
    id: 3,
    employee_id: 'PGAS003',
    employee_name: 'Michael Tan',
    department: 'IT Infrastructure',
  },
  {
    id: 4,
    employee_id: 'PGAS004',
    employee_name: 'Sarah Wilson',
    department: 'Human Resources',
  },
  {
    id: 5,
    employee_id: 'PGAS005',
    employee_name: 'David Lee',
    department: 'Network Operations',
  },
]

function ProtectedRoute({ admin, children }) {
  if (!admin) {
    return <Navigate to="/login" replace />
  }

  return children
}

function AppContent() {
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)

  // Shared application data
 // Shared application data with localStorage persistence
const [campaigns, setCampaigns] = useState(() => {
  try {
    const saved = localStorage.getItem('securetrack_campaigns')
    return saved ? JSON.parse(saved) : initialCampaigns
  } catch {
    return initialCampaigns
  }
})

const [participants, setParticipants] = useState(() => {
  try {
    const saved = localStorage.getItem('securetrack_participants')
    return saved ? JSON.parse(saved) : initialParticipants
  } catch {
    return initialParticipants
  }
})

  const navigate = useNavigate()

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

  // Save campaigns whenever data changes
useEffect(() => {
  localStorage.setItem(
    'securetrack_campaigns',
    JSON.stringify(campaigns)
  )
}, [campaigns])

// Save participants whenever data changes
useEffect(() => {
  localStorage.setItem(
    'securetrack_participants',
    JSON.stringify(participants)
  )
}, [participants])

  const handleLogin = (adminData) => {
    setAdmin(adminData)
    navigate('/')
  }

  const handleLogout = async () => {
    try {
      await logout()
    } finally {
      setAdmin(null)
      navigate('/login')
    }
  }

  if (loading) {
    return <div>Loading...</div>
  }

  return (
    <Routes>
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

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />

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
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  )
}

export default App