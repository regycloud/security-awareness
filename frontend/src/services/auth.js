import api from './api'

const USE_MOCK_AUTH = import.meta.env.VITE_USE_MOCK_AUTH === 'true'

export const login = async (username, password) => {
  if (USE_MOCK_AUTH) {
    if (!username || !password) {
      throw new Error('Username and password are required')
    }

    const admin = {
      id: 1,
      username: username,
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

  return response.data
}

export const getCurrentUser = async () => {
  if (USE_MOCK_AUTH) {
    const admin = JSON.parse(localStorage.getItem('mock_admin') || 'null')

    return {
      authenticated: !!admin,
      admin,
    }
  }

  const response = await api.get('/auth/me.php')
  return response.data
}

export const logout = async () => {
  if (USE_MOCK_AUTH) {
    localStorage.removeItem('mock_admin')
    return { status: 'success' }
  }

  const response = await api.post('/auth/logout.php')
  return response.data
}