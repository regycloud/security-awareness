import api, { setCsrfToken } from './api'

const USE_MOCK_AUTH = import.meta.env.VITE_USE_MOCK_AUTH === 'true'

// Login
export const login = async (username, password) => {
  if (USE_MOCK_AUTH) {
    if (!username || !password) {
      throw new Error('Username and password are required')
    }

    const admin = {
      id: 1,
      username,
    }

    localStorage.setItem('mock_admin', JSON.stringify(admin))

    return {
      status: 'success',
      admin,
    }
  }

  const response = await api.post('/auth/login.php', {
    username,
    password,
  })

  // Store CSRF token in memory
  setCsrfToken(response.data.csrf_token)

  return response.data
}

// Get current authenticated user
export const getCurrentUser = async () => {
  if (USE_MOCK_AUTH) {
    const admin = JSON.parse(
      localStorage.getItem('mock_admin') || 'null'
    )

    return {
      authenticated: !!admin,
      admin,
    }
  }

  const response = await api.get('/auth/me.php')

  // Restore CSRF token after browser refresh
  if (response.data.authenticated) {
    setCsrfToken(response.data.csrf_token)
  }

  return response.data
}

// Logout
export const logout = async () => {
  if (USE_MOCK_AUTH) {
    localStorage.removeItem('mock_admin')
    setCsrfToken(null)

    return { status: 'success' }
  }

  try {
    const response = await api.post('/auth/logout.php')
    return response.data
  } finally {
    setCsrfToken(null)
  }
}