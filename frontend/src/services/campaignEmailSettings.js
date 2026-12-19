import api from './api'

// Get campaign email configuration
export const getCampaignEmailSettings = async (campaignId) => {
  const response = await api.get(
    '/campaign_email_settings/index.php',
    {
      params: {
        campaign_id: campaignId,
      },
    }
  )

  return response.data.data
}

// Save campaign email configuration
export const saveCampaignEmailSettings = async (configuration) => {
  const response = await api.post(
    '/campaign_email_settings/index.php',
    configuration
  )

  return response.data
}