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
import {
  createCampaign,
  updateCampaign,
  deleteCampaign,
} from '../services/campaigns'

import './Campaigns.css'

export default function Campaigns({
  admin,
  onLogout,
  campaigns = [],
  setCampaigns,
}) {
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [activeMenu, setActiveMenu] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  const [form, setForm] = useState({
    name: '',
    description: '',
    start_date: '',
    end_date: '',
  })

  // Ensure campaigns is always an array
  const campaignList = Array.isArray(campaigns) ? campaigns : []

  // Filter campaigns
  const filteredCampaigns = campaignList.filter((campaign) => {
    const campaignName = String(
      campaign.name ?? campaign.campaign_name ?? ''
    ).toLowerCase()

    const searchValue = search.toLowerCase().trim()

    return campaignName.includes(searchValue)
  })

  // Open campaign details
  const handleView = (campaign) => {
    setActiveMenu(null)
    navigate(`/campaigns/${campaign.id}`)
  }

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
      name: campaign.name ?? campaign.campaign_name ?? '',
      description: campaign.description ?? '',
      start_date: campaign.start_date ?? '',
      end_date: campaign.end_date ?? '',
    })

    setShowModal(true)
    setActiveMenu(null)
  }

  // Close modal
  const closeModal = () => {
    if (isSaving) return

    setShowModal(false)
    setEditingId(null)

    setForm({
      name: '',
      description: '',
      start_date: '',
      end_date: '',
    })
  }

  // Create or update campaign
  const handleSubmit = async (e) => {
    e.preventDefault()

    if (form.end_date < form.start_date) {
      alert('End date cannot be earlier than start date.')
      return
    }

    try {
      setIsSaving(true)

      if (editingId !== null) {
        const existingCampaign = campaignList.find(
          (campaign) => campaign.id === editingId
        )

        await updateCampaign(editingId, {
          ...form,
          status: existingCampaign?.status || 'Draft',
        })

        setCampaigns((prev) =>
          prev.map((campaign) =>
            campaign.id === editingId
              ? {
                  ...campaign,
                  ...form,
                }
              : campaign
          )
        )

        alert('Campaign updated successfully.')
      } else {
        const newCampaign = await createCampaign({
          ...form,
          status: 'Draft',
        })

        setCampaigns((prev) => [
          newCampaign,
          ...prev,
        ])

        alert('Campaign created successfully.')
      }

      setShowModal(false)
      setEditingId(null)

      setForm({
        name: '',
        description: '',
        start_date: '',
        end_date: '',
      })
    } catch (error) {
      console.error('Campaign save error:', error)

      alert(
        error.response?.data?.message ||
        'Failed to save campaign. Please try again.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  // Delete campaign
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this campaign?'
    )

    if (!confirmed) return

    try {
      await deleteCampaign(id)

      setCampaigns((prev) =>
        prev.filter((campaign) => campaign.id !== id)
      )

      setActiveMenu(null)

      alert('Campaign deleted successfully.')
    } catch (error) {
      console.error('Campaign delete error:', error)

      alert(
        error.response?.data?.message ||
        'Failed to delete campaign. Please try again.'
      )
    }
  }

  // Change campaign status
  const handleStatusChange = async (id, status) => {
    const campaign = campaignList.find(
      (item) => item.id === id
    )

    if (!campaign) return

    try {
      await updateCampaign(id, {
        name: campaign.name ?? campaign.campaign_name ?? '',
        description: campaign.description ?? '',
        start_date: campaign.start_date,
        end_date: campaign.end_date,
        status,
      })

      setCampaigns((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, status }
            : item
        )
      )

      setActiveMenu(null)
    } catch (error) {
      console.error('Campaign status error:', error)

      alert(
        error.response?.data?.message ||
        'Failed to update campaign status.'
      )
    }
  }

  // Handle row click
  const handleRowClick = (campaign) => {
    if (activeMenu !== null) return
    handleView(campaign)
  }

  // Handle keyboard navigation
  const handleRowKeyDown = (e, campaign) => {
    if (e.key === 'Enter') {
      handleView(campaign)
    }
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
              <h2>{campaignList.length}</h2>
            </div>
          </div>

          <div className="campaign-summary-card">
            <div className="summary-icon green">
              <CalendarDays size={21} />
            </div>

            <div>
              <span>Active Campaigns</span>
              <h2>
                {
                  campaignList.filter(
                    (campaign) => campaign.status === 'Active'
                  ).length
                }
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
                {
                  campaignList.reduce(
                    (sum, campaign) =>
                      sum + Number(campaign.participants || 0),
                    0
                  )
                }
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
                {filteredCampaigns.map((campaign) => {
                  const campaignName =
                    campaign.name ?? campaign.campaign_name ?? ''

                  const campaignStatus =
                    campaign.status ?? 'Draft'

                  return (
                    <tr
                      key={campaign.id}
                      className="campaign-clickable-row"
                      onClick={() => handleRowClick(campaign)}
                      onKeyDown={(e) =>
                        handleRowKeyDown(e, campaign)
                      }
                      tabIndex={0}
                      role="link"
                      aria-label={`View details for ${campaignName}`}
                    >

                      <td>
                        <div className="campaign-name-cell">
                          <strong
                            className="campaign-name-link"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleView(campaign)
                            }}
                          >
                            {campaignName}
                          </strong>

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
                          {campaign.participants || 0}
                        </div>
                      </td>

                      <td>
                        <span
                          className={`campaign-status ${String(
                            campaignStatus
                          ).toLowerCase()}`}
                        >
                          {campaignStatus}
                        </span>
                      </td>

                      <td>
                        <div className="campaign-action-wrapper">

                          <button
                            type="button"
                            className="icon-button"
                            title="More options"
                            onClick={(e) => {
                              e.stopPropagation()

                              setActiveMenu(
                                activeMenu === campaign.id
                                  ? null
                                  : campaign.id
                              )
                            }}
                          >
                            <MoreVertical size={19} />
                          </button>

                          {activeMenu === campaign.id && (
                            <div
                              className="campaign-dropdown"
                              onClick={(e) => e.stopPropagation()}
                            >

                              <button
                                type="button"
                                onClick={() => handleView(campaign)}
                              >
                                <Eye size={15} />
                                View Details
                              </button>

                              <button
                                type="button"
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
                                    type="button"
                                    key={status}
                                    className={
                                      campaignStatus === status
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
                                type="button"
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
                  )
                })}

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
                    {editingId !== null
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
                  disabled={isSaving}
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
                    disabled={isSaving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="primary-button"
                    disabled={isSaving}
                  >
                    {isSaving
                      ? 'Saving...'
                      : editingId !== null
                        ? 'Save Changes'
                        : 'Create Campaign'}
                  </button>

                </div>

              </form>
            </div>
          </div>
        )}

      </div>
    </AdminLayout>
  )
}