import { useState } from 'react'
import {
  Plus,
  Search,
  CalendarDays,
  Users,
  X,
  Megaphone,
  MoreVertical,
  Pencil,
  Trash2,
  Eye,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import AdminLayout from '../layouts/AdminLayout'
import './Campaigns.css'



export default function Campaigns({
  admin,
  onLogout,
  campaigns,
  setCampaigns,
}) {
    const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [activeMenu, setActiveMenu] = useState(null)
  const [selectedCampaign, setSelectedCampaign] = useState(null)

  const [form, setForm] = useState({
    name: '',
    description: '',
    start_date: '',
    end_date: '',
  })

  const filteredCampaigns = campaigns.filter((campaign) =>
    campaign.name.toLowerCase().includes(search.toLowerCase())
  )

  // Open create modal
  const openCreateModal = () => {
    setEditingId(null)

    setForm({
      name: '',
      description: '',
      start_date: '',
      end_date: '',
    })

    setShowModal(true)
  }

  // Open edit modal
  const openEditModal = (campaign) => {
    setEditingId(campaign.id)

    setForm({
      name: campaign.name,
      description: campaign.description,
      start_date: campaign.start_date,
      end_date: campaign.end_date,
    })

    setShowModal(true)
    setActiveMenu(null)
  }

  // Create or update campaign
  const handleSubmit = (e) => {
    e.preventDefault()

    if (form.end_date < form.start_date) {
      alert('End date cannot be earlier than start date.')
      return
    }

    if (editingId) {
      setCampaigns((prev) =>
        prev.map((campaign) =>
          campaign.id === editingId
            ? { ...campaign, ...form }
            : campaign
        )
      )
    } else {
      const newCampaign = {
  id: Date.now(),
  ...form,
  participants: 0,
  assignedParticipants: [],
  status: 'Draft',
}

      setCampaigns((prev) => [newCampaign, ...prev])
    }

    closeModal()
  }

  // Close modal
  const closeModal = () => {
    setShowModal(false)
    setEditingId(null)

    setForm({
      name: '',
      description: '',
      start_date: '',
      end_date: '',
    })
  }

  // Delete campaign
  const handleDelete = (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this campaign?'
    )

    if (!confirmed) return

    setCampaigns((prev) =>
      prev.filter((campaign) => campaign.id !== id)
    )

    setActiveMenu(null)
  }

  // Change campaign status
  const handleStatusChange = (id, status) => {
    setCampaigns((prev) =>
      prev.map((campaign) =>
        campaign.id === id
          ? { ...campaign, status }
          : campaign
      )
    )

    setActiveMenu(null)
  }

  // View campaign details
const handleView = (campaign) => {
  navigate(`/campaigns/${campaign.id}`)
}

  return (
    <AdminLayout admin={admin} onLogout={onLogout}>
      <div className="campaign-page">

        {/* Header */}
        <div className="campaign-heading">
          <div>
            <h1>Campaigns</h1>
            <p>
              Create and manage your security awareness campaigns.
            </p>
          </div>

          <button
            className="primary-button"
            onClick={openCreateModal}
          >
            <Plus size={18} />
            Create Campaign
          </button>
        </div>

        {/* Summary */}
        <div className="campaign-summary">

          <div className="campaign-summary-card">
            <div className="summary-icon blue">
              <Megaphone size={21} />
            </div>

            <div>
              <span>Total Campaigns</span>
              <h2>{campaigns.length}</h2>
            </div>
          </div>

          <div className="campaign-summary-card">
            <div className="summary-icon green">
              <CalendarDays size={21} />
            </div>

            <div>
              <span>Active Campaigns</span>
              <h2>
                {campaigns.filter(
                  (c) => c.status === 'Active'
                ).length}
              </h2>
            </div>
          </div>

          <div className="campaign-summary-card">
            <div className="summary-icon purple">
              <Users size={21} />
            </div>

            <div>
              <span>Total Participants</span>
              <h2>
                {campaigns.reduce(
                  (sum, c) => sum + Number(c.participants),
                  0
                )}
              </h2>
            </div>
          </div>

        </div>

        {/* Campaign Table */}
        <div className="campaign-table-card">

          <div className="campaign-table-header">
            <div>
              <h3>All Campaigns</h3>
              <p>
                Manage your security awareness activities.
              </p>
            </div>

            <div className="campaign-search">
              <Search size={17} />

              <input
                type="text"
                placeholder="Search campaigns..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="campaign-table-wrapper">
            <table className="campaign-table">

              <thead>
                <tr>
                  <th>Campaign Name</th>
                  <th>Duration</th>
                  <th>Participants</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredCampaigns.map((campaign) => (
                  <tr key={campaign.id}>

                    <td>
                      <div className="campaign-name-cell">
                        <strong>{campaign.name}</strong>
                        <span>{campaign.description}</span>
                      </div>
                    </td>

                    <td>
                      <div className="campaign-date">
                        {campaign.start_date}
                        <span>to</span>
                        {campaign.end_date}
                      </div>
                    </td>

                    <td>
                      <div className="participant-count">
                        <Users size={16} />
                        {campaign.participants}
                      </div>
                    </td>

                    <td>
                      <span
                        className={`campaign-status ${campaign.status.toLowerCase()}`}
                      >
                        {campaign.status}
                      </span>
                    </td>

                    <td>
                      <div className="campaign-action-wrapper">

                        <button
                          className="icon-button"
                          title="More options"
                          onClick={() =>
                            setActiveMenu(
                              activeMenu === campaign.id
                                ? null
                                : campaign.id
                            )
                          }
                        >
                          <MoreVertical size={19} />
                        </button>

                        {activeMenu === campaign.id && (
                          <div className="campaign-dropdown">

                            <button
                              onClick={() => handleView(campaign)}
                            >
                              <Eye size={15} />
                              View Details
                            </button>

                            <button
                              onClick={() => openEditModal(campaign)}
                            >
                              <Pencil size={15} />
                              Edit Campaign
                            </button>

                            <div className="dropdown-divider" />

                            <div className="dropdown-label">
                              Change Status
                            </div>

                            {['Draft', 'Active', 'Completed'].map(
                              (status) => (
                                <button
                                  key={status}
                                  className={
                                    campaign.status === status
                                      ? 'selected-status'
                                      : ''
                                  }
                                  onClick={() =>
                                    handleStatusChange(
                                      campaign.id,
                                      status
                                    )
                                  }
                                >
                                  {status}
                                </button>
                              )
                            )}

                            <div className="dropdown-divider" />

                            <button
                              className="delete-action"
                              onClick={() =>
                                handleDelete(campaign.id)
                              }
                            >
                              <Trash2 size={15} />
                              Delete Campaign
                            </button>

                          </div>
                        )}

                      </div>
                    </td>

                  </tr>
                ))}

                {filteredCampaigns.length === 0 && (
                  <tr>
                    <td
                      colSpan="5"
                      className="empty-campaign"
                    >
                      No campaigns found.
                    </td>
                  </tr>
                )}

              </tbody>
            </table>
          </div>
        </div>

        {/* Create / Edit Modal */}
        {showModal && (
          <div className="modal-overlay">

            <div className="campaign-modal">

              <div className="modal-header">
                <div>
                  <h2>
                    {editingId
                      ? 'Edit Campaign'
                      : 'Create Campaign'}
                  </h2>

                  <p>
                    Manage your campaign information.
                  </p>
                </div>

                <button
                  className="icon-button"
                  type="button"
                  onClick={closeModal}
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit}>

                <label>
                  Campaign Name

                  <input
                    type="text"
                    placeholder="e.g. Email Security Awareness"
                    value={form.name}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        name: e.target.value,
                      })
                    }
                    required
                  />
                </label>

                <label>
                  Description

                  <textarea
                    placeholder="Describe the campaign..."
                    value={form.description}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        description: e.target.value,
                      })
                    }
                    rows="3"
                  />
                </label>

                <div className="date-inputs">

                  <label>
                    Start Date

                    <input
                      type="date"
                      value={form.start_date}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          start_date: e.target.value,
                        })
                      }
                      required
                    />
                  </label>

                  <label>
                    End Date

                    <input
                      type="date"
                      value={form.end_date}
                      min={form.start_date || undefined}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          end_date: e.target.value,
                        })
                      }
                      required
                    />
                  </label>

                </div>

                <div className="modal-actions">

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={closeModal}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="primary-button"
                  >
                    {editingId ? 'Save Changes' : 'Create Campaign'}
                  </button>

                </div>

              </form>
            </div>
          </div>
        )}

        {/* View Details Modal */}
        {selectedCampaign && (
          <div className="modal-overlay">

            <div className="campaign-modal">

              <div className="modal-header">
                <div>
                  <h2>Campaign Details</h2>
                  <p>Campaign information overview.</p>
                </div>

                <button
                  className="icon-button"
                  onClick={() => setSelectedCampaign(null)}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="campaign-details">

                <div>
                  <span>Campaign Name</span>
                  <strong>{selectedCampaign.name}</strong>
                </div>

                <div>
                  <span>Description</span>
                  <strong>
                    {selectedCampaign.description || '-'}
                  </strong>
                </div>

                <div>
                  <span>Start Date</span>
                  <strong>{selectedCampaign.start_date}</strong>
                </div>

                <div>
                  <span>End Date</span>
                  <strong>{selectedCampaign.end_date}</strong>
                </div>

                <div>
                  <span>Participants</span>
                  <strong>{selectedCampaign.participants}</strong>
                </div>

                <div>
                  <span>Status</span>
                  <strong>{selectedCampaign.status}</strong>
                </div>

              </div>

              <div className="modal-actions">
                <button
                  className="secondary-button"
                  onClick={() => setSelectedCampaign(null)}
                >
                  Close
                </button>
              </div>

            </div>
          </div>
        )}

      </div>
    </AdminLayout>
  )
}