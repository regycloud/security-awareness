import { useEffect, useMemo, useState } from 'react'
import {
  Eye,
  MousePointerClick,
  FileText,
  Flag,
  TrendingUp,
  Users,
  Activity,
  Upload,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  ListOrdered,
} from 'lucide-react'

import AdminLayout from '../layouts/AdminLayout'
import api from '../services/api'
import './Reports.css'

const eventLabels = {
  email_opened: 'Email Opened',
  link_clicked: 'Link Clicked',
  form_demo_interacted: 'Form Interaction',
  upload_demo_interacted: 'Upload Simulation',
  reported_email: 'Email Reported',
}

const behaviorStyles = {
  Defensive: 'defensive',
  'Reported After Click': 'reported-after',
  'High Interaction': 'high-risk',
  'Link Clicked': 'warning',
  'Opened Only': 'neutral',
  'No Interaction': 'muted',
  Unclassified: 'muted',
}

function formatDate(value) {
  if (!value) return '-'

  const date = new Date(value.replace(' ', 'T'))

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function Reports({ admin, onLogout, campaigns = [] }) {
  const [selectedCampaign, setSelectedCampaign] = useState('all')

  const [reportData, setReportData] = useState({
    summary: {},
    employees: [],
  })

  const [expandedEmployee, setExpandedEmployee] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isMounted = true

    const fetchReports = async () => {
      setIsLoading(true)
      setError('')

      try {
        const params =
          selectedCampaign === 'all'
            ? {}
            : { campaign_id: selectedCampaign }

        const response = await api.get('/reports/index.php', {
          params,
        })

        if (response.data.status !== 'success') {
          throw new Error(
            response.data.message || 'Failed to retrieve reports'
          )
        }

        if (isMounted) {
          setReportData(response.data.data)
        }
      } catch (err) {
        console.error('Reports API Error:', err)

        if (isMounted) {
          setError(
            err.response?.data?.message ||
              err.message ||
              'Unable to load reports.'
          )
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    fetchReports()

    return () => {
      isMounted = false
    }
  }, [selectedCampaign])

  const employees = reportData.employees || []
  const summary = reportData.summary || {}

  const stats = useMemo(() => {
    const total = Number(summary.assigned) || 0
    const opened = Number(summary.opened) || 0
    const clicked = Number(summary.clicked) || 0
    const form = Number(summary.form_interacted) || 0
    const upload = Number(summary.upload_interacted) || 0
    const reported = Number(summary.reported) || 0

    return {
      assigned: total,
      opened,
      clicked,
      form,
      upload,
      reported,
      openRate: total ? Math.round((opened / total) * 100) : 0,
      clickRate: total ? Math.round((clicked / total) * 100) : 0,
      formRate: total ? Math.round((form / total) * 100) : 0,
      reportedBefore: Number(summary.reported_before_click) || 0,
      reportedAfter: Number(summary.reported_after_click) || 0,
      noInteraction: Number(summary.no_interaction) || 0,
    }
  }, [summary])

  const statCards = [
    {
      title: 'Assigned Employees',
      value: stats.assigned,
      icon: Users,
      color: 'blue',
      description: 'Campaign participants',
    },
    {
      title: 'Emails Opened',
      value: stats.opened,
      icon: Eye,
      color: 'purple',
      description: `${stats.openRate}% open rate`,
    },
    {
      title: 'Links Clicked',
      value: stats.clicked,
      icon: MousePointerClick,
      color: 'orange',
      description: `${stats.clickRate}% click rate`,
    },
    {
      title: 'Form Interactions',
      value: stats.form,
      icon: FileText,
      color: 'green',
      description: `${stats.formRate}% interaction rate`,
    },
    {
      title: 'Reported Emails',
      value: stats.reported,
      icon: Flag,
      color: 'red',
      description: 'Reported as suspicious',
    },
  ]

  const renderStatus = (value, activeLabel, activeClass, inactiveLabel) => {
    const active = Number(value) === 1

    return (
      <span className={`report-status ${active ? activeClass : 'muted'}`}>
        {active ? activeLabel : inactiveLabel}
      </span>
    )
  }

  const getBehaviorLabel = (employee) => {
    return employee.behavior_category || 'Unclassified'
  }

  const toggleTimeline = (assignmentId) => {
    setExpandedEmployee((current) =>
      current === assignmentId ? null : assignmentId
    )
  }

  return (
    <AdminLayout admin={admin} onLogout={onLogout}>
      <div className="reports-page">

        <div className="reports-header">
          <div>
            <h1>Reports</h1>
            <p>
              Monitor campaign performance and employee awareness.
            </p>
          </div>

          <select
            value={selectedCampaign}
            onChange={(event) =>
              setSelectedCampaign(event.target.value)
            }
            className="reports-filter"
          >
            <option value="all">All Campaigns</option>

            {campaigns.map((campaign) => (
              <option
                key={campaign.id}
                value={String(campaign.id)}
              >
                {campaign.name}
              </option>
            ))}
          </select>
        </div>

        <div className="report-note">
          <Activity size={16} />
          <span>
            Reports are based on recorded campaign events.
            Email open tracking may be affected by automated image loading.
          </span>
        </div>

        {isLoading && (
          <div className="report-note">
            <RefreshCw size={16} />
            <span>Loading report data...</span>
          </div>
        )}

        {!isLoading && error && (
          <div className="report-note">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        {!isLoading && !error && (
          <>
            {/* Statistics */}
            <div className="reports-stats">
              {statCards.map((stat) => {
                const Icon = stat.icon

                return (
                  <div className="report-stat-card" key={stat.title}>
                    <div className={`report-stat-icon ${stat.color}`}>
                      <Icon size={21} />
                    </div>

                    <div className="report-stat-info">
                      <span>{stat.title}</span>
                      <h2>{stat.value}</h2>
                      <small>{stat.description}</small>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Overview */}
            <div className="reports-overview-grid">

              <div className="report-panel">
                <div className="report-panel-header">
                  <div>
                    <h3>Campaign Engagement</h3>
                    <p>Employee activity overview</p>
                  </div>

                  <TrendingUp size={20} />
                </div>

                <div className="engagement-list">

                  <div className="engagement-item">
                    <div className="engagement-label">
                      <span>Email Opened</span>
                      <strong>{stats.openRate}%</strong>
                    </div>

                    <div className="engagement-track">
                      <div
                        className="engagement-fill purple"
                        style={{ width: `${stats.openRate}%` }}
                      />
                    </div>
                  </div>

                  <div className="engagement-item">
                    <div className="engagement-label">
                      <span>Link Clicked</span>
                      <strong>{stats.clickRate}%</strong>
                    </div>

                    <div className="engagement-track">
                      <div
                        className="engagement-fill orange"
                        style={{ width: `${stats.clickRate}%` }}
                      />
                    </div>
                  </div>

                  <div className="engagement-item">
                    <div className="engagement-label">
                      <span>Form Interacted</span>
                      <strong>{stats.formRate}%</strong>
                    </div>

                    <div className="engagement-track">
                      <div
                        className="engagement-fill green"
                        style={{ width: `${stats.formRate}%` }}
                      />
                    </div>
                  </div>

                </div>

                <div className="report-note">
                  <Eye size={16} />
                  <span>
                    Email open tracking is indicative and may be affected
                    by email client privacy settings.
                  </span>
                </div>
              </div>

              <div className="report-panel">
                <div className="report-panel-header">
                  <div>
                    <h3>Behavior Summary</h3>
                    <p>Participant response analysis</p>
                  </div>

                  <ShieldCheck size={20} />
                </div>

                <div className="awareness-summary">
                  <div>
                    <span>Reported before clicking</span>
                    <strong className="summary-positive">
                      {stats.reportedBefore}
                    </strong>
                  </div>

                  <div>
                    <span>Reported after clicking</span>
                    <strong>{stats.reportedAfter}</strong>
                  </div>

                  <div>
                    <span>Form interactions</span>
                    <strong>{stats.form}</strong>
                  </div>

                  <div>
                    <span>Upload demo interactions</span>
                    <strong>{stats.upload}</strong>
                  </div>

                  <div>
                    <span>No recorded interaction</span>
                    <strong>{stats.noInteraction}</strong>
                  </div>
                </div>
              </div>

            </div>

            {/* Employee Activity */}
            <div className="report-panel employee-report-panel">
              <div className="report-panel-header">
                <div>
                  <h3>Employee Activity</h3>
                  <p>
                    Individual campaign behavior and interaction timeline
                  </p>
                </div>

                <span className="report-record-count">
                  {employees.length} records
                </span>
              </div>

              <div className="report-table-wrapper">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Department</th>
                      <th>Campaign</th>
                      <th>Behavior Category</th>
                      <th>Email Opened</th>
                      <th>Link Clicked</th>
                      <th>Form</th>
                      <th>Upload</th>
                      <th>Reported</th>
                      <th>Timeline</th>
                    </tr>
                  </thead>

                  <tbody>
                    {employees.length > 0 ? (
                      employees.map((employee) => {
                        const isExpanded =
                          expandedEmployee === employee.assignment_id

                        const behavior = getBehaviorLabel(employee)

                        return (
                          <>
                            <tr key={employee.assignment_id}>
                              <td>
                                <div className="report-employee">
                                  <strong>{employee.employee_name}</strong>
                                  <small>{employee.employee_id}</small>
                                </div>
                              </td>

                              <td>{employee.department || '-'}</td>

                              <td>{employee.campaign_name}</td>

                              <td>
                                <span
                                  className={`behavior-badge ${
                                    behaviorStyles[behavior] || 'muted'
                                  }`}
                                >
                                  {behavior}
                                </span>
                              </td>

                              <td>
                                {renderStatus(
                                  employee.opened,
                                  'Opened',
                                  'success',
                                  'Not recorded'
                                )}
                              </td>

                              <td>
                                {renderStatus(
                                  employee.clicked,
                                  'Clicked',
                                  'warning',
                                  'No click'
                                )}
                              </td>

                              <td>
                                {renderStatus(
                                  employee.form_interacted,
                                  'Yes',
                                  'warning',
                                  'No'
                                )}
                              </td>

                              <td>
                                {renderStatus(
                                  employee.upload_interacted,
                                  'Yes',
                                  'warning',
                                  'No'
                                )}
                              </td>

                              <td>
                                {renderStatus(
                                  employee.reported,
                                  'Reported',
                                  'success',
                                  'No'
                                )}
                              </td>

                              <td>
                                <button
                                  className="timeline-toggle"
                                  onClick={() =>
                                    toggleTimeline(employee.assignment_id)
                                  }
                                >
                                  <ListOrdered size={15} />
                                  {isExpanded ? 'Hide' : 'View'}
                                  {isExpanded ? (
                                    <ChevronUp size={14} />
                                  ) : (
                                    <ChevronDown size={14} />
                                  )}
                                </button>
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr
                                className="timeline-expanded-row"
                                key={`${employee.assignment_id}-timeline`}
                              >
                                <td colSpan="10">
                                  <div className="timeline-container">
                                    <div className="timeline-heading">
                                      <Clock size={17} />
                                      <div>
                                        <strong>Interaction Timeline</strong>
                                        <small>
                                          {employee.employee_name}
                                        </small>
                                      </div>
                                    </div>

                                    {employee.interaction_sequence?.length > 0 ? (
                                      <div className="interaction-timeline">
                                        {employee.interaction_sequence.map(
                                          (event, index) => (
                                            <div
                                              className="timeline-event"
                                              key={`${event.event_type}-${index}`}
                                            >
                                              <div className="timeline-marker" />

                                              <div className="timeline-event-content">
                                                <strong>
                                                  {eventLabels[event.event_type] ||
                                                    event.event_type}
                                                </strong>

                                                <small>
                                                  {formatDate(event.created_at)}
                                                </small>
                                              </div>
                                            </div>
                                          )
                                        )}
                                      </div>
                                    ) : (
                                      <p className="timeline-empty">
                                        No interaction events recorded.
                                      </p>
                                    )}

                                    {employee.reported_before_click && (
                                      <div className="timeline-insight positive">
                                        <ShieldCheck size={16} />
                                        <span>
                                          Email reported before any recorded link click.
                                        </span>
                                      </div>
                                    )}

                                    {employee.reported &&
                                      employee.clicked &&
                                      !employee.reported_before_click && (
                                        <div className="timeline-insight warning">
                                          <AlertTriangle size={16} />
                                          <span>
                                            Email was reported after a recorded link click.
                                          </span>
                                        </div>
                                      )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </>
                        )
                      })
                    ) : (
                      <tr>
                        <td colSpan="10" className="report-empty">
                          No participants assigned to this campaign yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  )
}

export default Reports