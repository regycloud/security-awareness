import { useMemo, useState } from 'react'
import {
  Mail,
  Eye,
  MousePointerClick,
  FileText,
  Flag,
  TrendingUp,
  Users,
  Activity,
} from 'lucide-react'

import AdminLayout from '../layouts/AdminLayout'
import './Reports.css'

// Generate temporary demo activity data.
// These statuses are NOT real tracking events.
function generateDemoActivity(employee, index) {
  return {
    ...employee,
    opened: index % 5 !== 3,
    clicked: index % 3 === 0,
    interacted: index % 4 === 0,
    reported: index % 5 === 1,
  }
}

// Resolve assigned participants into employee records.
function resolveEmployees(campaign, participants) {
  const assigned = campaign?.assignedParticipants || []

  return assigned
    .map((item) => {
      if (typeof item === 'object' && item !== null) {
        return (
          participants.find(
            (person) =>
              person.id === item.id ||
              person.employee_id === item.employee_id
          ) || item
        )
      }

      return participants.find(
        (person) =>
          String(person.id) === String(item) ||
          person.employee_id === String(item)
      )
    })
    .filter(Boolean)
}

function Reports({ admin, onLogout, campaigns = [], participants = [] }) {
  const [selectedCampaign, setSelectedCampaign] = useState('all')

  // Filter campaigns
  const filteredCampaigns = useMemo(() => {
    if (selectedCampaign === 'all') {
      return campaigns
    }

    return campaigns.filter(
      (campaign) => String(campaign.id) === selectedCampaign
    )
  }, [campaigns, selectedCampaign])

  // Build employee activity list
  const employeeActivity = useMemo(() => {
    const employees = []

    filteredCampaigns.forEach((campaign) => {
      const assignedEmployees = resolveEmployees(
        campaign,
        participants
      )

      assignedEmployees.forEach((employee, index) => {
        const activity = generateDemoActivity(
          employee,
          index
        )

        employees.push({
          ...activity,
          campaignName: campaign.name,
          campaignId: campaign.id,
        })
      })
    })

    return employees
  }, [filteredCampaigns, participants])

  // Calculate statistics
  const stats = useMemo(() => {
    const total = employeeActivity.length

    const opened = employeeActivity.filter(
      (employee) => employee.opened
    ).length

    const clicked = employeeActivity.filter(
      (employee) => employee.clicked
    ).length

    const interacted = employeeActivity.filter(
      (employee) => employee.interacted
    ).length

    const reported = employeeActivity.filter(
      (employee) => employee.reported
    ).length

    return {
      sent: total,
      opened,
      clicked,
      interacted,
      reported,
      openRate: total ? Math.round((opened / total) * 100) : 0,
      clickRate: total ? Math.round((clicked / total) * 100) : 0,
      interactionRate: total
        ? Math.round((interacted / total) * 100)
        : 0,
      noActivity: employeeActivity.filter(
        (employee) =>
          !employee.opened &&
          !employee.clicked &&
          !employee.interacted &&
          !employee.reported
      ).length,
    }
  }, [employeeActivity])

  const statCards = [
    {
      title: 'Assigned Employees',
      value: stats.sent,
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
      value: stats.interacted,
      icon: FileText,
      color: 'green',
      description: 'Demo form interactions',
    },
    {
      title: 'Reported Emails',
      value: stats.reported,
      icon: Flag,
      color: 'red',
      description: 'Reported as suspicious',
    },
  ]

  return (
    <AdminLayout admin={admin} onLogout={onLogout}>
      <div className="reports-page">

        {/* Header */}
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

        {/* Demo Data Notice */}
        <div className="report-note">
          <Activity size={16} />
          <span>
            Demo mode: activity statuses are simulated.
            No real email tracking events have been collected yet.
          </span>
        </div>

        {/* Statistics */}
        <div className="reports-stats">
          {statCards.map((stat) => {
            const Icon = stat.icon

            return (
              <div
                className="report-stat-card"
                key={stat.title}
              >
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
                  <strong>{stats.interactionRate}%</strong>
                </div>

                <div className="engagement-track">
                  <div
                    className="engagement-fill green"
                    style={{ width: `${stats.interactionRate}%` }}
                  />
                </div>
              </div>

            </div>

            <div className="report-note">
              <Eye size={16} />
              <span>
                Email open tracking may be affected by email
                client privacy settings and automated image loading.
              </span>
            </div>
          </div>

          <div className="report-panel">
            <div className="report-panel-header">
              <div>
                <h3>Awareness Summary</h3>
                <p>Campaign response summary</p>
              </div>

              <Users size={20} />
            </div>

            <div className="awareness-summary">
              <div>
                <span>Employees who opened email</span>
                <strong>{stats.opened}</strong>
              </div>

              <div>
                <span>Employees who clicked link</span>
                <strong>{stats.clicked}</strong>
              </div>

              <div>
                <span>Employees who interacted</span>
                <strong>{stats.interacted}</strong>
              </div>

              <div>
                <span>Employees who reported email</span>
                <strong>{stats.reported}</strong>
              </div>

              <div>
                <span>Employees with no activity</span>
                <strong>{stats.noActivity}</strong>
              </div>
            </div>
          </div>

        </div>

        {/* Employee Activity Table */}
        <div className="report-panel employee-report-panel">

          <div className="report-panel-header">
            <div>
              <h3>Employee Activity</h3>
              <p>
                Individual campaign interaction records
              </p>
            </div>

            <span className="report-record-count">
              {employeeActivity.length} records
            </span>
          </div>

          <div className="report-table-wrapper">
            <table className="report-table">

              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Campaign</th>
                  <th>Email Opened</th>
                  <th>Link Clicked</th>
                  <th>Form Interaction</th>
                  <th>Reported</th>
                </tr>
              </thead>

              <tbody>
                {employeeActivity.length > 0 ? (
                  employeeActivity.map((employee, index) => (
                    <tr key={`${employee.campaignId}-${employee.id}-${index}`}>
                      <td>
                        <div className="report-employee">
                          <strong>
                            {employee.employee_name || employee.name}
                          </strong>

                          <small>
                            {employee.employee_id || employee.id}
                          </small>
                        </div>
                      </td>

                      <td>{employee.department || '-'}</td>

                      <td>{employee.campaignName}</td>

                      <td>
                        <span
                          className={`report-status ${
                            employee.opened ? 'success' : 'muted'
                          }`}
                        >
                          {employee.opened ? 'Opened' : 'Not recorded'}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`report-status ${
                            employee.clicked ? 'warning' : 'muted'
                          }`}
                        >
                          {employee.clicked ? 'Clicked' : 'No click'}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`report-status ${
                            employee.interacted ? 'warning' : 'muted'
                          }`}
                        >
                          {employee.interacted
                            ? 'Interacted'
                            : 'No interaction'}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`report-status ${
                            employee.reported ? 'success' : 'muted'
                          }`}
                        >
                          {employee.reported
                            ? 'Reported'
                            : 'Not reported'}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="report-empty">
                      No participants assigned to this campaign yet.
                    </td>
                  </tr>
                )}
              </tbody>

            </table>
          </div>
        </div>

      </div>
    </AdminLayout>
  )
}

export default Reports