import { useEffect, useState } from 'react'
import {
  Plus,
  Search,
  FileText,
  MoreVertical,
  Pencil,
  Eye,
  Archive,
  X,
  Mail,
} from 'lucide-react'

import AdminLayout from '../layouts/AdminLayout'

import {
  getEmailTemplates,
  getEmailTemplate,
  createEmailTemplate,
  updateEmailTemplate,
  archiveEmailTemplate,
} from '../services/emailTemplates'

import './EmailTemplates.css'

export default function EmailTemplates({ admin, onLogout }) {
  const [templates, setTemplates] = useState([])
  const [search, setSearch] = useState('')

  const [loading, setLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  const [showModal, setShowModal] = useState(false)
  const [showPreview, setShowPreview] = useState(false)

  const [editingId, setEditingId] = useState(null)
  const [activeMenu, setActiveMenu] = useState(null)

  const [selectedTemplate, setSelectedTemplate] = useState(null)

  const [form, setForm] = useState({
    template_name: '',
    subject: '',
    body_html: '',
    body_text: '',
    status: 'draft',
  })

  // Load templates
  const loadTemplates = async () => {
    try {
      setLoading(true)

      const data = await getEmailTemplates()

      setTemplates(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Failed to load email templates:', error)

      alert(
        error.response?.data?.message ||
        'Failed to load email templates.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTemplates()
  }, [])

  // Filter templates
  const filteredTemplates = templates.filter((template) => {
    const searchValue = search.toLowerCase().trim()

    return (
      template.template_name?.toLowerCase().includes(searchValue) ||
      template.subject?.toLowerCase().includes(searchValue)
    )
  })

  // Open create modal
  const openCreateModal = () => {
    setEditingId(null)

    setForm({
      template_name: '',
      subject: '',
      body_html: '',
      body_text: '',
      status: 'draft',
    })

    setShowModal(true)
  }

  // Open edit modal
  const openEditModal = async (template) => {
    try {
      const detail = await getEmailTemplate(template.id)

      setEditingId(template.id)

      setForm({
        template_name: detail.template_name || '',
        subject: detail.subject || '',
        body_html: detail.body_html || '',
        body_text: detail.body_text || '',
        status: detail.status || 'draft',
      })

      setShowModal(true)
      setActiveMenu(null)
    } catch (error) {
      console.error('Failed to load template:', error)
      alert('Failed to load template details.')
    }
  }

  // Close modal
  const closeModal = () => {
    if (isSaving) return

    setShowModal(false)
    setEditingId(null)
  }

  // Save template
  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!form.template_name.trim()) {
      alert('Template name is required.')
      return
    }

    if (!form.subject.trim()) {
      alert('Email subject is required.')
      return
    }

    if (!form.body_html.trim()) {
      alert('HTML email body is required.')
      return
    }

    try {
      setIsSaving(true)

      if (editingId !== null) {
        await updateEmailTemplate(editingId, form)
        alert('Email template updated successfully.')
      } else {
        await createEmailTemplate(form)
        alert('Email template created successfully.')
      }

      setShowModal(false)
      setEditingId(null)

      await loadTemplates()
    } catch (error) {
      console.error('Email template save error:', error)

      alert(
        error.response?.data?.message ||
        'Failed to save email template.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  // Archive template
  const handleArchive = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to archive this template?'
    )

    if (!confirmed) return

    try {
      await archiveEmailTemplate(id)

      setActiveMenu(null)

      await loadTemplates()

      alert('Email template archived successfully.')
    } catch (error) {
      console.error('Archive template error:', error)

      alert(
        error.response?.data?.message ||
        'Failed to archive email template.'
      )
    }
  }

  // Open preview
  const openPreview = async (template) => {
    try {
      const detail = await getEmailTemplate(template.id)

      setSelectedTemplate(detail)
      setShowPreview(true)
      setActiveMenu(null)
    } catch (error) {
      console.error('Preview error:', error)
      alert('Failed to load template preview.')
    }
  }

  return (
    <AdminLayout admin={admin} onLogout={onLogout}>

      <div className="email-template-page">

        {/* Header */}
        <div className="email-template-heading">

          <div>
            <h1>Email Templates</h1>

            <p>
              Create and manage approved security awareness email templates.
            </p>
          </div>

          <button
            className="primary-button"
            onClick={openCreateModal}
          >
            <Plus size={18} />
            Create Template
          </button>

        </div>

        {/* Summary */}
        <div className="email-template-summary">

          <div className="template-summary-card">
            <div className="template-summary-icon blue">
              <FileText size={21} />
            </div>

            <div>
              <span>Total Templates</span>
              <h2>{templates.length}</h2>
            </div>
          </div>

          <div className="template-summary-card">
            <div className="template-summary-icon green">
              <Mail size={21} />
            </div>

            <div>
              <span>Active Templates</span>
              <h2>
                {
                  templates.filter(
                    (item) => item.status === 'active'
                  ).length
                }
              </h2>
            </div>
          </div>

          <div className="template-summary-card">
            <div className="template-summary-icon orange">
              <Archive size={21} />
            </div>

            <div>
              <span>Archived Templates</span>
              <h2>
                {
                  templates.filter(
                    (item) => item.status === 'archived'
                  ).length
                }
              </h2>
            </div>
          </div>

        </div>

        {/* Template Table */}
        <div className="email-template-table-card">

          <div className="email-template-table-header">

            <div>
              <h3>All Email Templates</h3>

              <p>
                Manage your email template library.
              </p>
            </div>

            <div className="email-template-search">
              <Search size={17} />

              <input
                type="text"
                placeholder="Search templates..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

            </div>

          </div>

          <div className="email-template-table-wrapper">

            <table className="email-template-table">

              <thead>
                <tr>
                  <th>Template Name</th>
                  <th>Email Subject</th>
                  <th>Status</th>
                  <th>Created At</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>

                {loading ? (

                  <tr>
                    <td colSpan="5" className="template-empty">
                      Loading templates...
                    </td>
                  </tr>

                ) : filteredTemplates.length === 0 ? (

                  <tr>
                    <td colSpan="5" className="template-empty">
                      No email templates found.
                    </td>
                  </tr>

                ) : (

                  filteredTemplates.map((template) => (

                    <tr key={template.id}>

                      <td>
                        <div className="template-name-cell">

                          <div className="template-file-icon">
                            <FileText size={18} />
                          </div>

                          <strong>
                            {template.template_name}
                          </strong>

                        </div>
                      </td>

                      <td>{template.subject}</td>

                      <td>
                        <span
                          className={`template-status ${template.status}`}
                        >
                          {template.status}
                        </span>
                      </td>

                      <td>
                        {template.created_at
                          ? new Date(
                              template.created_at
                            ).toLocaleDateString()
                          : '-'}
                      </td>

                      <td>

                        <div className="template-action-wrapper">

                          <button
                            type="button"
                            className="icon-button"
                            title="More options"
                            onClick={() =>
                              setActiveMenu(
                                activeMenu === template.id
                                  ? null
                                  : template.id
                              )
                            }
                          >
                            <MoreVertical size={19} />
                          </button>

                          {activeMenu === template.id && (

                            <div className="template-dropdown">

                              <button
                                type="button"
                                onClick={() =>
                                  openPreview(template)
                                }
                              >
                                <Eye size={15} />
                                Preview
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  openEditModal(template)
                                }
                              >
                                <Pencil size={15} />
                                Edit Template
                              </button>

                              {template.status !== 'archived' && (
                                <>
                                  <div className="dropdown-divider" />

                                  <button
                                    type="button"
                                    className="archive-action"
                                    onClick={() =>
                                      handleArchive(template.id)
                                    }
                                  >
                                    <Archive size={15} />
                                    Archive Template
                                  </button>
                                </>
                              )}

                            </div>

                          )}

                        </div>

                      </td>

                    </tr>

                  ))

                )}

              </tbody>

            </table>

          </div>

        </div>

        {/* Create / Edit Modal */}
        {showModal && (

          <div className="modal-overlay">

            <div className="email-template-modal">

              <div className="modal-header">

                <div>
                  <h2>
                    {editingId !== null
                      ? 'Edit Email Template'
                      : 'Create Email Template'}
                  </h2>

                  <p>
                    Configure your approved awareness email template.
                  </p>
                </div>

                <button
                  type="button"
                  className="icon-button"
                  onClick={closeModal}
                  disabled={isSaving}
                >
                  <X size={20} />
                </button>

              </div>

              <form onSubmit={handleSubmit}>

                <label>
                  Template Name

                  <input
                    type="text"
                    maxLength="150"
                    placeholder="Example: Security Awareness Notice"
                    value={form.template_name}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        template_name: e.target.value,
                      })
                    }
                    required
                  />
                </label>

                <label>
                  Email Subject

                  <input
                    type="text"
                    maxLength="255"
                    placeholder="Enter email subject"
                    value={form.subject}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        subject: e.target.value,
                      })
                    }
                    required
                  />
                </label>

                <label>
                  HTML Email Body

                  <textarea
                    className="template-code-editor"
                    placeholder="Enter HTML email content..."
                    value={form.body_html}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        body_html: e.target.value,
                      })
                    }
                    rows="12"
                    required
                  />
                </label>

                <label>
                  Plain Text Version

                  <textarea
                    placeholder="Enter plain text email content..."
                    value={form.body_text}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        body_text: e.target.value,
                      })
                    }
                    rows="5"
                  />
                </label>

                <label>
                  Template Status

                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value,
                      })
                    }
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="archived">Archived</option>
                  </select>
                </label>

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
                        : 'Create Template'}
                  </button>

                </div>

              </form>

            </div>

          </div>

        )}

        {/* Preview Modal */}
        {showPreview && selectedTemplate && (

          <div className="modal-overlay">

            <div className="email-preview-modal">

              <div className="modal-header">

                <div>
                  <h2>Email Preview</h2>
                  <p>{selectedTemplate.template_name}</p>
                </div>

                <button
                  type="button"
                  className="icon-button"
                  onClick={() => {
                    setShowPreview(false)
                    setSelectedTemplate(null)
                  }}
                >
                  <X size={20} />
                </button>

              </div>

              <div className="preview-subject">
                <strong>Subject:</strong>
                <span>{selectedTemplate.subject}</span>
              </div>

              <iframe
                title="Email Template Preview"
                className="email-preview-frame"
                sandbox=""
                srcDoc={selectedTemplate.body_html}
              />

            </div>

          </div>

        )}

      </div>

    </AdminLayout>
  )
}