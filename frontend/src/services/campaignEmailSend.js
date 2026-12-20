import api from './api'

// Process one batch of campaign email deliveries
export const sendCampaignEmailBatch = async (campaignId) => {
  const response = await api.post(
    '/campaign_email_settings/send.php',
    {
      campaign_id: Number(campaignId),
    }
  )

  return response.data
}

// Process all remaining pending batches
export const sendCampaignEmails = async (
  campaignId,
  onProgress
) => {
  let totalSent = 0
  let totalFailed = 0
  let totalProcessed = 0

  let hasMore = true

  while (hasMore) {
    const result = await sendCampaignEmailBatch(campaignId)

    if (result.status !== 'success') {
      throw new Error(result.message || 'Campaign sending failed.')
    }

    const data = result.data || {}

    totalSent += Number(data.sent || 0)
    totalFailed += Number(data.failed || 0)
    totalProcessed += Number(data.processed || 0)

    hasMore = data.has_more === true

    if (onProgress) {
      onProgress({
        sent: totalSent,
        failed: totalFailed,
        processed: totalProcessed,
        remaining: Number(data.remaining_pending || 0),
      })
    }

    if (data.processed === 0 && hasMore) {
      throw new Error('No delivery progress detected.')
    }
  }

  return {
    sent: totalSent,
    failed: totalFailed,
    processed: totalProcessed,
  }
}