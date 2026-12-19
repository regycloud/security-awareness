import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Store CSRF token in memory
let csrfToken = null

export const setCsrfToken = (token) => {
  csrfToken = token || null
}

// Automatically attach CSRF token to state-changing requests
api.interceptors.request.use(
  (config) => {
    const method = config.method?.toLowerCase()

    const protectedMethods = [
      'post',
      'put',
      'patch',
      'delete',
    ]

    if (protectedMethods.includes(method) && csrfToken) {
      config.headers['X-CSRF-Token'] = csrfToken
    }

    return config
  },
  (error) => Promise.reject(error)
)

export default api