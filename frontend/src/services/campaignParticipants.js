import api from './api'

// Get participants assigned to a campaign
export const getCampaignParticipants = async (campaignId) => {
  const response = await api.get(
    `/campaign_participants/index.php?campaign_id=${campaignId}`
  )

  return response.data.data
}

// Assign participants to a campaign
export const assignCampaignParticipants = async (
  campaignId,
  participantIds
) => {
  const response = await api.post('/campaign_participants/index.php', {
    campaign_id: campaignId,
    participant_ids: participantIds,
  })

  return response.data
}

// Remove participant from campaign
export const removeCampaignParticipant = async (
  campaignId,
  participantId
) => {
  const response = await api.delete('/campaign_participants/index.php', {
    data: {
      campaign_id: campaignId,
      participant_id: participantId,
    },
  })

  return response.data
}