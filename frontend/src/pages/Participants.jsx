import { useState } from 'react'
import {
  Plus,
  Search,
  Users,
  Pencil,
  Trash2,
  X,
  MoreVertical,
} from 'lucide-react'

import AdminLayout from '../layouts/AdminLayout'
import {
  createParticipant,
  updateParticipant,
  deleteParticipant,
} from '../services/participants'

import './Participants.css'

export default function Participants({
  admin,
  onLogout,
  participants,
  setParticipants,
}) {
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [activeMenu, setActiveMenu] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const emptyForm = {
    employee_id: '',
    employee_name: '',
    email: '',
    department: '',
  }

  const [form, setForm] = useState(emptyForm)

  const filteredParticipants = participants.filter((person) => {
    const keyword = search.toLowerCase()

    return (
      (person.employee_id || '').toLowerCase().includes(keyword) ||
      (person.employee_name || '').toLowerCase().includes(keyword) ||
      (person.email || '').toLowerCase().includes(keyword) ||
      (person.department || '').toLowerCase().includes(keyword)
    )
  })

  const openCreateModal = () => {
    setEditingId(null)
    setForm(emptyForm)
    setShowModal(true)
  }

  const openEditModal = (person) => {
    setEditingId(person.id)

    setForm({
      employee_id: person.employee_id || '',
      employee_name: person.employee_name || '',
      email: person.email || '',
      department: person.department || '',
    })

    setActiveMenu(null)
    setShowModal(true)
  }

  const closeModal = () => {
    if (isSaving) return

    setShowModal(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (isSaving) return

    const employeeId = form.employee_id.trim()
    const employeeName = form.employee_name.trim()
    const email = form.email.trim().toLowerCase()
    const department = form.department.trim()

    if (!employeeId || !employeeName || !email) {
      alert('Please complete all required fields.')
      return
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!emailRegex.test(email) || email.length > 254) {
      alert('Please enter a valid email address.')
      return
    }

    const duplicateEmployeeId = participants.some(
      (person) =>
        person.employee_id.toLowerCase() === employeeId.toLowerCase() &&
        String(person.id) !== String(editingId)
    )

    if (duplicateEmployeeId) {
      alert('Employee ID already exists.')
      return
    }

    const duplicateEmail = participants.some(
      (person) =>
        (person.email || '').toLowerCase() === email &&
        String(person.id) !== String(editingId)
    )

    if (duplicateEmail) {
      alert('Email address already exists.')
      return
    }

    if (!editingId && participants.length >= 50) {
      alert('Maximum participant limit is 50 employees.')
      return
    }

    const participantData = {
      employee_id: employeeId,
      employee_name: employeeName,
      email,
      department,
    }

    try {
      setIsSaving(true)

      if (editingId) {
        await updateParticipant(editingId, participantData)

        setParticipants((prev) =>
          prev.map((person) =>
            String(person.id) === String(editingId)
              ? {
                  ...person,
                  ...participantData,
                }
              : person
          )
        )

        alert('Employee updated successfully.')
      } else {
        const newParticipant = await createParticipant(participantData)

        setParticipants((prev) => [...prev, newParticipant])

        alert('Employee added successfully.')
      }

      setShowModal(false)
      setEditingId(null)
      setForm(emptyForm)

    } catch (error) {
      console.error('Failed to save participant:', error)

      const message =
        error.response?.data?.message ||
        'Failed to save employee. Please try again.'

      alert(message)

    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this employee? Their campaign assignments and tracking events will also be deleted.'
    )

    if (!confirmed) return

    try {
      setDeletingId(id)

      await deleteParticipant(id)

      setParticipants((prev) =>
        prev.filter((person) => String(person.id) !== String(id))
      )

      setActiveMenu(null)

      alert('Employee deleted successfully.')

    } catch (error) {
      console.error('Failed to delete participant:', error)

      const message =
        error.response?.data?.message ||
        'Failed to delete employee. Please try again.'

      alert(message)

    } finally {
      setDeletingId(null)
    }
  }

  return (
    <AdminLayout admin={admin} onLogout={onLogout}>
      <div className="participants-page">

        <div className="participants-heading">
          <div>
            <h1>Participants</h1>
            <p>
              Manage employees who can participate in awareness campaigns.
            </p>
          </div>

          <button
            className="primary-button"
            onClick={openCreateModal}
            disabled={participants.length >= 50}
          >
            <Plus size={18} />
            Add Employee
          </button>
        </div>

        <div className="participant-summary">

          <div className="participant-summary-card">
            <div className="summary-icon blue">
              <Users size={21} />
            </div>

            <div>
              <span>Total Employees</span>
              <h2>{participants.length}</h2>
            </div>
          </div>

          <div className="participant-summary-card">
            <div className="summary-icon green">
              <Users size={21} />
            </div>

            <div>
              <span>Available Slots</span>
              <h2>{50 - participants.length}</h2>
            </div>
          </div>

          <div className="participant-summary-card">
            <div className="summary-icon purple">
              <Users size={21} />
            </div>

            <div>
              <span>Maximum Capacity</span>
              <h2>50</h2>
            </div>
          </div>

        </div>

        <div className="participants-table-card">

          <div className="participants-table-header">
            <div>
              <h3>Employee Directory</h3>
              <p>
                {participants.length} of 50 employees registered.
              </p>
            </div>

            <div className="participant-search">
              <Search size={17} />

              <input
                type="text"
                placeholder="Search employees..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="participants-table-wrapper">
            <table className="participants-table">

              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Employee Name</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredParticipants.map((person) => (
                  <tr key={person.id}>

                    <td>
                      <strong>{person.employee_id}</strong>
                    </td>

                    <td>
                      <div className="participant-name-cell">
                        <div className="participant-avatar">
                          {(person.employee_name || '?')
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <span>{person.employee_name}</span>
                      </div>
                    </td>

                    <td>{person.email || '-'}</td>

                    <td>{person.department || '-'}</td>

                    <td>
                      <div className="participant-action-wrapper">

                        <button
                          className="icon-button"
                          title="More options"
                          disabled={deletingId !== null}
                          onClick={() =>
                            setActiveMenu(
                              activeMenu === person.id
                                ? null
                                : person.id
                            )
                          }
                        >
                          <MoreVertical size={19} />
                        </button>

                        {activeMenu === person.id && (
                          <div className="participant-dropdown">

                            <button
                              onClick={() => openEditModal(person)}
                            >
                              <Pencil size={15} />
                              Edit Employee
                            </button>

                            <button
                              className="delete-action"
                              disabled={deletingId === person.id}
                              onClick={() => handleDelete(person.id)}
                            >
                              <Trash2 size={15} />
                              Delete Employee
                            </button>

                          </div>
                        )}

                      </div>
                    </td>

                  </tr>
                ))}

                {filteredParticipants.length === 0 && (
                  <tr>
                    <td colSpan="5" className="empty-participants">
                      No employees found.
                    </td>
                  </tr>
                )}

              </tbody>
            </table>
          </div>

        </div>

        {showModal && (
          <div className="modal-overlay">

            <div className="participant-modal">

              <div className="modal-header">
                <div>
                  <h2>
                    {editingId ? 'Edit Employee' : 'Add Employee'}
                  </h2>

                  <p>
                    Enter employee information below.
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
                  Employee ID

                  <input
                    type="text"
                    placeholder="e.g. PGAS006"
                    value={form.employee_id}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        employee_id: e.target.value,
                      })
                    }
                    required
                    disabled={isSaving}
                  />
                </label>

                <label>
                  Employee Name

                  <input
                    type="text"
                    placeholder="Enter employee name"
                    value={form.employee_name}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        employee_name: e.target.value,
                      })
                    }
                    required
                    disabled={isSaving}
                  />
                </label>

                <label>
                  Corporate Email

                  <input
                    type="email"
                    placeholder="employee@company.com"
                    value={form.email}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        email: e.target.value,
                      })
                    }
                    maxLength={254}
                    required
                    disabled={isSaving}
                  />
                </label>

                <label>
                  Department

                  <input
                    type="text"
                    placeholder="e.g. Network Operations"
                    value={form.department}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        department: e.target.value,
                      })
                    }
                    disabled={isSaving}
                  />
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
                      : editingId
                        ? 'Save Changes'
                        : 'Add Employee'}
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