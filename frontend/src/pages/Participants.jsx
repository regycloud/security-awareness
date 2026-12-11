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

  const [form, setForm] = useState({
    employee_id: '',
    employee_name: '',
    department: '',
  })

  const filteredParticipants = participants.filter((person) => {
    const keyword = search.toLowerCase()

    return (
      person.employee_id.toLowerCase().includes(keyword) ||
      person.employee_name.toLowerCase().includes(keyword) ||
      person.department.toLowerCase().includes(keyword)
    )
  })

  const openCreateModal = () => {
    setEditingId(null)

    setForm({
      employee_id: '',
      employee_name: '',
      department: '',
    })

    setShowModal(true)
  }

  const openEditModal = (person) => {
    setEditingId(person.id)

    setForm({
      employee_id: person.employee_id,
      employee_name: person.employee_name,
      department: person.department,
    })

    setActiveMenu(null)
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingId(null)

    setForm({
      employee_id: '',
      employee_name: '',
      department: '',
    })
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    const employeeId = form.employee_id.trim()

    if (!employeeId || !form.employee_name.trim()) {
      alert('Please complete the required fields.')
      return
    }

    const duplicate = participants.some(
      (person) =>
        person.employee_id.toLowerCase() === employeeId.toLowerCase() &&
        person.id !== editingId
    )

    if (duplicate) {
      alert('Employee ID already exists.')
      return
    }

    if (!editingId && participants.length >= 50) {
      alert('Maximum participant limit is 50 employees.')
      return
    }

    if (editingId) {
      setParticipants((prev) =>
        prev.map((person) =>
          person.id === editingId
            ? {
                ...person,
                ...form,
                employee_id: employeeId,
                employee_name: form.employee_name.trim(),
                department: form.department.trim(),
              }
            : person
        )
      )
    } else {
      const newParticipant = {
        id: Date.now(),
        ...form,
        employee_id: employeeId,
        employee_name: form.employee_name.trim(),
        department: form.department.trim(),
      }

      setParticipants((prev) => [...prev, newParticipant])
    }

    closeModal()
  }

  const handleDelete = (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this employee?'
    )

    if (!confirmed) return

    setParticipants((prev) =>
      prev.filter((person) => person.id !== id)
    )

    setActiveMenu(null)
  }

  return (
    <AdminLayout admin={admin} onLogout={onLogout}>
      <div className="participants-page">

        {/* Header */}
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

        {/* Summary */}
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

        {/* Employee Table */}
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
                          {person.employee_name.charAt(0).toUpperCase()}
                        </div>

                        <span>{person.employee_name}</span>
                      </div>
                    </td>

                    <td>{person.department || '-'}</td>

                    <td>
                      <div className="participant-action-wrapper">

                        <button
                          className="icon-button"
                          title="More options"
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
                    <td colSpan="4" className="empty-participants">
                      No employees found.
                    </td>
                  </tr>
                )}

              </tbody>
            </table>
          </div>

        </div>

        {/* Add / Edit Modal */}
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
                  />
                </label>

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
                    {editingId ? 'Save Changes' : 'Add Employee'}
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