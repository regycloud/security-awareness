import api from './api'

const resendCampaignEmailBatch = async (payload) => {
  const response = await api.post(
    '/campaign_email_settings/resend.php',
    payload
  )

  return response.data
}

export const resendCampaignEmails = async (
  campaignId,
  onProgress
) => {
  let jobId = null
  let totalSent = 0
  let totalFailed = 0
  let totalProcessed = 0
  let totalRecipients = 0
  let batchCount = 0
  let totalUnknown = 0
  let hasMore = true
  let finalStatus = 'processing'

  while (hasMore) {
    batchCount++

    // Maximum 50 recipients, 5 per batch.
    if (batchCount > 10) {
      throw new Error('Maximum resend batch limit reached.')
    }

    const payload = jobId
      ? { job_id: jobId }
      : { campaign_id: Number(campaignId) }

    const result = await resendCampaignEmailBatch(payload)

    if (result.status !== 'success') {
      throw new Error(
        result.message || 'Campaign resend failed.'
      )
    }

    const data = result.data || {}

    if (data.job_id) {
      jobId = Number(data.job_id)
    }

    totalSent += Number(data.sent || 0)
    totalFailed += Number(data.failed || 0)
    totalUnknown += Number(data.unknown || 0)
    totalProcessed += Number(data.processed || 0)

    totalRecipients = Number(
      data.total_recipients || totalRecipients
    )

    finalStatus = data.job_status || finalStatus
    hasMore = data.has_more === true

    if (typeof onProgress === 'function') {
      onProgress({
        jobId,
        sent: totalSent,
        failed: totalFailed,
        processed: totalProcessed,
        remaining: Number(data.remaining_pending || 0),
        totalRecipients,
        jobStatus: finalStatus,
      })
    }

    if (data.processed === 0 && hasMore) {
      throw new Error(
        'No resend progress detected. Please check the resend job.'
      )
    }
  }

  return {
    jobId,
    sent: totalSent,
    failed: totalFailed,
    unknown: totalUnknown,
    processed: totalProcessed,
    totalRecipients,
    jobStatus: finalStatus,
  }
}