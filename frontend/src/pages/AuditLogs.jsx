import { useCallback, useEffect, useState } from 'react'
import {
  RefreshCw,
  ShieldCheck,
  ShieldX,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Activity,
  Clock,
  FileText,
} from 'lucide-react'

import AdminLayout from '../layouts/AdminLayout'
import { getCampaignEmailAuditLogs } from '../services/campaignEmailAuditLogs'
import './AuditLogs.css'

const eventLabels = {
  configuration_saved: 'Configuration Saved',
  approved: 'Configuration Approved',
  rejected: 'Configuration Rejected',
  dry_run: 'Dry-Run Executed',
  send_started: 'Email Sending Started',
  send_completed: 'Email Sending Completed',
  send_failed: 'Email Sending Failed',
}

const statusLabels = {
  success: 'Success',
  failed: 'Failed',
  blocked: 'Blocked',
}

function formatDate(value) {
  if (!value) return '-'

  const date = new Date(value.replace(' ', 'T') + 'Z')

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  })
}

function AuditLogs({ admin, onLogout, campaigns = [] }) {
  const [logs, setLogs] = useState([])
  const [pagination, setPagination] = useState({
    current_page: 1,
    per_page: 20,
    total_records: 0,
    total_pages: 0,
  })

  const [campaignId, setCampaignId] = useState('all')
  const [eventType, setEventType] = useState('all')
  const [eventStatus, setEventStatus] = useState('all')

  const [page, setPage] = useState(1)
  const [expandedLog, setExpandedLog] = useState(null)

  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchLogs = useCallback(async () => {
    setIsLoading(true)
    setError('')

    try {
      const data = await getCampaignEmailAuditLogs({
        page,
        limit: 20,
        campaignId: campaignId === 'all' ? '' : campaignId,
        eventType: eventType === 'all' ? '' : eventType,
        eventStatus: eventStatus === 'all' ? '' : eventStatus,
      })

      setLogs(data.logs || [])
      setPagination(data.pagination || {
        current_page: 1,
        per_page: 20,
        total_records: 0,
        total_pages: 0,
      })
    } catch (err) {
      console.error('Audit Logs API Error:', err)

      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to load audit logs.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [page, campaignId, eventType, eventStatus])

  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  const handleFilterChange = (setter, value) => {
    setter(value)
    setPage(1)
    setExpandedLog(null)
  }

  const toggleDetails = (id) => {
    setExpandedLog((current) => current === id ? null : id)
  }

  const renderStatusIcon = (status) => {
    if (status === 'success') {
      return <ShieldCheck size={17} />
    }

    if (status === 'failed') {
      return <ShieldX size={17} />
    }

    return <ShieldAlert size={17} />
  }

  return (
    <AdminLayout admin={admin} onLogout={onLogout}>
      <div className="audit-logs-page">

        <div className="audit-logs-header">
          <div>
            <h1>Audit Logs</h1>
            <p>
              Monitor administrative activities and campaign email workflow.
            </p>
          </div>

          <button
            type="button"
            className="audit-refresh-button"
            onClick={fetchLogs}
            disabled={isLoading}
          >
            <RefreshCw
              size={16}
              className={isLoading ? 'audit-spin' : ''}
            />
            Refresh
          </button>
        </div>

        <div className="audit-summary-card">
          <div className="audit-summary-icon">
            <Activity size={22} />
          </div>

          <div>
            <span>Total Audit Records</span>
            <strong>
              {pagination.total_records}
            </strong>
          </div>
        </div>

        <div className="audit-filter-card">

          <div className="audit-filter-heading">
            <h3>Filter Activities</h3>
          </div>

          <div className="audit-filter-controls">

            <div className="audit-filter-group">
              <label>Campaign</label>

              <select
                value={campaignId}
                onChange={(e) =>
                  handleFilterChange(setCampaignId, e.target.value)
                }
              >
                <option value="all">All Campaigns</option>

                {campaigns.map((campaign) => (
                  <option
                    key={campaign.id}
                    value={campaign.id}
                  >
                    {campaign.campaign_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="audit-filter-group">
              <label>Activity</label>

              <select
                value={eventType}
                onChange={(e) =>
                  handleFilterChange(setEventType, e.target.value)
                }
              >
                <option value="all">All Activities</option>

                {Object.entries(eventLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="audit-filter-group">
              <label>Status</label>

              <select
                value={eventStatus}
                onChange={(e) =>
                  handleFilterChange(setEventStatus, e.target.value)
                }
              >
                <option value="all">All Statuses</option>

                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

          </div>
        </div>

        <div className="audit-table-card">

          <div className="audit-table-heading">
            <div>
              <h3>Activity History</h3>
              <p>
                Showing {logs.length} of {pagination.total_records} records
              </p>
            </div>
          </div>

          {error && (
            <div className="audit-error">
              <ShieldX size={18} />
              <span>{error}</span>
            </div>
          )}

          {isLoading ? (
            <div className="audit-empty-state">
              <RefreshCw size={24} className="audit-spin" />
              <p>Loading audit logs...</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="audit-empty-state">
              <FileText size={32} />
              <h3>No audit records found</h3>
              <p>
                Activities will appear here when audit events are recorded.
              </p>
            </div>
          ) : (
            <div className="audit-table-wrapper">
              <table className="audit-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Administrator</th>
                    <th>Campaign</th>
                    <th>Activity</th>
                    <th>Status</th>
                    <th>Details</th>
                  </tr>
                </thead>

                <tbody>
                  {logs.map((log) => (
                    <>
                      <tr key={log.id}>
                        <td>
                          <div className="audit-date">
                            <Clock size={14} />
                            {formatDate(log.created_at)}
                          </div>
                        </td>

                        <td>
                          {log.admin_username || 'System'}
                        </td>

                        <td>
                          {log.campaign_name || '-'}
                        </td>

                        <td>
                          <span className="audit-event-label">
                            {eventLabels[log.event_type] || log.event_type}
                          </span>
                        </td>

                        <td>
                          <span className={`audit-status ${log.event_status}`}>
                            {renderStatusIcon(log.event_status)}
                            {statusLabels[log.event_status] || log.event_status}
                          </span>
                        </td>

                        <td>
                          <button
                            type="button"
                            className="audit-detail-button"
                            onClick={() => toggleDetails(log.id)}
                          >
                            Details
                            {expandedLog === log.id ? (
                              <ChevronUp size={15} />
                            ) : (
                              <ChevronDown size={15} />
                            )}
                          </button>
                        </td>
                      </tr>

                      {expandedLog === log.id && (
                        <tr key={`${log.id}-details`}>
                          <td colSpan="6">
                            <div className="audit-detail-panel">
                              <strong>Activity Summary</strong>

                              <p>
                                {log.event_summary || 'No summary available.'}
                              </p>

                              <strong>Metadata</strong>

                              <pre>
                                {JSON.stringify(
                                  log.event_metadata || {},
                                  null,
                                  2
                                )}
                              </pre>

                              <span>
                                Audit ID: #{log.id}
                              </span>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!isLoading && pagination.total_pages > 1 && (
            <div className="audit-pagination">

              <span>
                Page {pagination.current_page} of {pagination.total_pages}
              </span>

              <div>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                >
                  <ChevronLeft size={17} />
                  Previous
                </button>

                <button
                  type="button"
                  disabled={page >= pagination.total_pages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                  <ChevronRight size={17} />
                </button>
              </div>

            </div>
          )}

        </div>

      </div>
    </AdminLayout>
  )
}

export default AuditLogs