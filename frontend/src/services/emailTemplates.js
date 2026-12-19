import api from './api'

// Get all email templates
export const getEmailTemplates = async () => {
  const response = await api.get('/email_templates/index.php')
  return response.data.data
}

// Get email template by ID
export const getEmailTemplate = async (id) => {
  const response = await api.get(
    '/email_templates/index.php',
    {
      params: { id },
    }
  )

  return response.data.data
}

// Create email template
export const createEmailTemplate = async (template) => {
  const response = await api.post(
    '/email_templates/index.php',
    template
  )

  return response.data.data
}

// Update email template
export const updateEmailTemplate = async (id, template) => {
  const response = await api.put(
    '/email_templates/index.php',
    {
      id,
      ...template,
    }
  )

  return response.data
}

// Archive email template
export const archiveEmailTemplate = async (id) => {
  const response = await api.delete(
    '/email_templates/index.php',
    {
      data: { id },
    }
  )

  return response.data
}