import api from './api'

// Get all participants
export const getParticipants = async () => {
  const response = await api.get('/participants/index.php')
  return response.data.data
}

// Create participant
export const createParticipant = async (participant) => {
  const response = await api.post('/participants/index.php', participant)
  return response.data.data
}

// Update participant
export const updateParticipant = async (id, participant) => {
  const response = await api.put('/participants/index.php', {
    id,
    ...participant,
  })
  return response.data
}

// Delete participant
export const deleteParticipant = async (id) => {
  const response = await api.delete('/participants/index.php', {
    data: { id },
  })
  return response.data
}