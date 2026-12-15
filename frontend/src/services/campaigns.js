import api from './api'

// Get all campaigns
export const getCampaigns = async () => {
  const response = await api.get('/campaigns/index.php')
  return response.data.data
}

// Create campaign
export const createCampaign = async (campaign) => {
  const response = await api.post(
    '/campaigns/index.php',
    campaign
  )

  return response.data.data
}

// Update campaign
export const updateCampaign = async (id, campaign) => {
  const response = await api.put(
    '/campaigns/index.php',
    {
      id,
      ...campaign,
    }
  )

  return response.data
}

// Delete campaign
export const deleteCampaign = async (id) => {
  const response = await api.delete(
    '/campaigns/index.php',
    {
      data: { id },
    }
  )

  return response.data
}