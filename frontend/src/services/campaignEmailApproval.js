import api from './api'

// Approve campaign email configuration
export const approveCampaignEmail = async (campaignId) => {
  const response = await api.post(
    '/campaign_email_settings/approval.php',
    {
      campaign_id: Number(campaignId),
      action: 'approve',
    }
  )

  return response.data
}

// Reject campaign email configuration
export const rejectCampaignEmail = async (
  campaignId,
  rejectionReason
) => {
  const response = await api.post(
    '/campaign_email_settings/approval.php',
    {
      campaign_id: Number(campaignId),
      action: 'reject',
      rejection_reason: rejectionReason,
    }
  )

  return response.data
}