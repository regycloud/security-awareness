import {
  LayoutDashboard,
  Mail,
  Users,
  BarChart3,
  Settings,
  ShieldCheck,
  LogOut,
  Bell,
  Search,
} from 'lucide-react'

function AdminLayout({ admin, onLogout, children }) {
  const menuItems = [
    { label: 'Overview', icon: LayoutDashboard, active: true },
    { label: 'Campaigns', icon: Mail },
    { label: 'Participants', icon: Users },
    { label: 'Reports', icon: BarChart3 },
    { label: 'Settings', icon: Settings },
  ]

  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h2>SecureTrack</h2>
            <span>Awareness Platform</span>
          </div>
        </div>

        <div className="sidebar-section">
          <span className="sidebar-label">MAIN MENU</span>

          <nav>
            {menuItems.map((item) => {
              const Icon = item.icon

              return (
                <a
                  href="#"
                  key={item.label}
                  className={`sidebar-link ${item.active ? 'active' : ''}`}
                  onClick={(e) => e.preventDefault()}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </a>
              )
            })}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-status">
            <div className="status-indicator" />
            <span>System Operational</span>
          </div>

          <button className="logout-button" onClick={onLogout}>
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="search-box">
            <Search size={18} />
            <input placeholder="Search anything..." />
            <span className="search-shortcut">⌘ K</span>
          </div>

          <div className="topbar-right">
            <button className="notification-button">
              <Bell size={20} />
              <span />
            </button>

            <div className="admin-profile">
              <div className="avatar">
                {admin?.username?.charAt(0).toUpperCase() || 'A'}
              </div>
              <div>
                <strong>{admin?.username || 'Admin'}</strong>
                <span>Administrator</span>
              </div>
            </div>
          </div>
        </header>

        <div className="page-content">{children}</div>
      </main>
    </div>
  )
}

export default AdminLayout