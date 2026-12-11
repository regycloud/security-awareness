import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Users,
  Search,
  Plus,
  X,
  Trash2,
  CalendarDays,
  UserPlus,
} from 'lucide-react'

import AdminLayout from '../layouts/AdminLayout'
import './CampaignDetails.css'

export default function CampaignDetails({
  admin,
  onLogout,
  campaigns,
  setCampaigns,
  participants,
}) {
  const { id } = useParams()
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])

  const campaign = campaigns.find(
    (item) => item.id === Number(id)
  )

  if (!campaign) {
    return (
      <AdminLayout admin={admin} onLogout={onLogout}>
        <div className="campaign-details-page">
          <h2>Campaign not found</h2>
          <button
            className="secondary-button"
            onClick={() => navigate('/campaigns')}
          >
            Back to Campaigns
          </button>
        </div>
      </AdminLayout>
    )
  }

  const assignedIds = campaign.assignedParticipants || []

  const assignedEmployees = participants.filter((person) =>
    assignedIds.includes(person.id)
  )

  const availableEmployees = participants.filter((person) => {
    const keyword = search.toLowerCase()

    const matchesSearch =
      person.employee_name.toLowerCase().includes(keyword) ||
      person.employee_id.toLowerCase().includes(keyword) ||
      person.department.toLowerCase().includes(keyword)

    return (
      !assignedIds.includes(person.id) &&
      matchesSearch
    )
  })

  const toggleEmployee = (employeeId) => {
    setSelectedIds((prev) =>
      prev.includes(employeeId)
        ? prev.filter((id) => id !== employeeId)
        : [...prev, employeeId]
    )
  }

  const handleAssign = () => {
    const remainingSlots = 50 - assignedIds.length

    if (selectedIds.length > remainingSlots) {
      alert(`Only ${remainingSlots} participant slots remaining.`)
      return
    }

    setCampaigns((prev) =>
      prev.map((item) =>
        item.id === campaign.id
          ? {
              ...item,
              assignedParticipants: [
                ...assignedIds,
                ...selectedIds,
              ],
              participants: assignedIds.length + selectedIds.length,
            }
          : item
      )
    )

    setSelectedIds([])
    setSearch('')
    setShowAssignModal(false)
  }

  const handleRemove = (employeeId) => {
    const confirmed = window.confirm(
      'Remove this employee from the campaign?'
    )

    if (!confirmed) return

    const updatedIds = assignedIds.filter(
      (id) => id !== employeeId
    )

    setCampaigns((prev) =>
      prev.map((item) =>
        item.id === campaign.id
          ? {
              ...item,
              assignedParticipants: updatedIds,
              participants: updatedIds.length,
            }
          : item
      )
    )
  }

  return (
    <AdminLayout admin={admin} onLogout={onLogout}>
      <div className="campaign-details-page">

        {/* Back Button */}
        <button
          className="back-button"
          onClick={() => navigate('/campaigns')}
        >
          <ArrowLeft size={17} />
          Back to Campaigns
        </button>

        {/* Campaign Header */}
        <div className="campaign-detail-header">

          <div>
            <div className="detail-title-row">
              <h1>{campaign.name}</h1>

              <span
                className={`campaign-status ${campaign.status.toLowerCase()}`}
              >
                {campaign.status}
              </span>
            </div>

            <p>{campaign.description || 'No description provided.'}</p>
          </div>

          <button
            className="primary-button"
            onClick={() => setShowAssignModal(true)}
            disabled={assignedIds.length >= 50}
          >
            <UserPlus size={18} />
            Assign Participants
          </button>

        </div>

        {/* Campaign Information */}
        <div className="campaign-detail-summary">

          <div className="detail-summary-card">
            <CalendarDays size={21} />

            <div>
              <span>Start Date</span>
              <strong>{campaign.start_date}</strong>
            </div>
          </div>

          <div className="detail-summary-card">
            <CalendarDays size={21} />

            <div>
              <span>End Date</span>
              <strong>{campaign.end_date}</strong>
            </div>
          </div>

          <div className="detail-summary-card">
            <Users size={21} />

            <div>
              <span>Assigned Participants</span>
              <strong>{assignedIds.length} / 50</strong>
            </div>
          </div>

        </div>

        {/* Assigned Participants */}
        <div className="assigned-participants-card">

          <div className="assigned-header">
            <div>
              <h3>Assigned Participants</h3>
              <p>
                Employees participating in this campaign.
              </p>
            </div>

            <span className="assigned-count">
              {assignedIds.length} Employees
            </span>
          </div>

          <div className="assigned-table-wrapper">

            <table className="assigned-table">

              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Employee Name</th>
                  <th>Department</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {assignedEmployees.map((person) => (
                  <tr key={person.id}>

                    <td>
                      <strong>{person.employee_id}</strong>
                    </td>

                    <td>
                      <div className="assigned-person">
                        <div className="participant-avatar">
                          {person.employee_name.charAt(0).toUpperCase()}
                        </div>

                        {person.employee_name}
                      </div>
                    </td>

                    <td>{person.department || '-'}</td>

                    <td>
                      <button
                        className="remove-participant-button"
                        title="Remove participant"
                        onClick={() => handleRemove(person.id)}
                      >
                        <Trash2 size={16} />
                        Remove
                      </button>
                    </td>

                  </tr>
                ))}

                {assignedEmployees.length === 0 && (
                  <tr>
                    <td colSpan="4" className="empty-assigned">
                      No participants assigned yet.
                    </td>
                  </tr>
                )}

              </tbody>

            </table>

          </div>
        </div>

        {/* Assign Participants Modal */}
        {showAssignModal && (
          <div className="modal-overlay">

            <div className="assign-modal">

              <div className="modal-header">
                <div>
                  <h2>Assign Participants</h2>
                  <p>Select employees for this campaign.</p>
                </div>

                <button
                  className="icon-button"
                  onClick={() => {
                    setShowAssignModal(false)
                    setSelectedIds([])
                    setSearch('')
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="assign-search">
                <Search size={17} />

                <input
                  placeholder="Search employee..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="assign-selection-info">
                <span>
                  {selectedIds.length} selected
                </span>

                <span>
                  {50 - assignedIds.length} slots available
                </span>
              </div>

              <div className="assign-employee-list">

                {availableEmployees.map((person) => (
                  <label
                    key={person.id}
                    className="assign-employee-item"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(person.id)}
                      onChange={() => toggleEmployee(person.id)}
                    />

                    <div className="participant-avatar">
                      {person.employee_name.charAt(0).toUpperCase()}
                    </div>

                    <div className="assign-employee-info">
                      <strong>{person.employee_name}</strong>
                      <span>
                        {person.employee_id} · {person.department}
                      </span>
                    </div>

                  </label>
                ))}

                {availableEmployees.length === 0 && (
                  <div className="empty-assignment">
                    No available employees found.
                  </div>
                )}

              </div>

              <div className="modal-actions">

                <button
                  className="secondary-button"
                  onClick={() => {
                    setShowAssignModal(false)
                    setSelectedIds([])
                    setSearch('')
                  }}
                >
                  Cancel
                </button>

                <button
                  className="primary-button"
                  onClick={handleAssign}
                  disabled={selectedIds.length === 0}
                >
                  <Plus size={17} />
                  Assign Selected
                </button>

              </div>

            </div>
          </div>
        )}

      </div>
    </AdminLayout>
  )
}