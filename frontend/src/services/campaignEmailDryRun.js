import api from './api'

// Run campaign email dry-run validation
export const runCampaignEmailDryRun = async (campaignId) => {
  const response = await api.post(
    '/campaign_email_settings/dry_run.php',
    {
      campaign_id: Number(campaignId),
    }
  )

  return response.data
}