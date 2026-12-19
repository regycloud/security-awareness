import api from './api'

export const getCampaignEmailAuditLogs = async ({
  page = 1,
  limit = 20,
  campaignId = '',
  eventType = '',
  eventStatus = '',
} = {}) => {
  const params = {
    page,
    limit,
  }

  if (campaignId) {
    params.campaign_id = campaignId
  }

  if (eventType) {
    params.event_type = eventType
  }

  if (eventStatus) {
    params.event_status = eventStatus
  }

  const response = await api.get(
    '/campaign_email_audit_logs/index.php',
    { params }
  )

  if (response.data.status !== 'success') {
    throw new Error(
      response.data.message || 'Failed to retrieve audit logs.'
    )
  }

  return response.data.data
}