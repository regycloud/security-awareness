import {
  Users,
  Mail,
  MousePointerClick,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  MoreHorizontal,
} from 'lucide-react'

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js'

import { Bar, Doughnut } from 'react-chartjs-2'

import AdminLayout from '../layouts/AdminLayout'
import './Dashboard.css'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend
)

const statistics = [
  {
    title: 'Total Campaigns',
    value: '12',
    change: '+2 this month',
    icon: Mail,
    color: 'blue',
  },
  {
    title: 'Participants',
    value: '248',
    change: '+18 this month',
    icon: Users,
    color: 'purple',
  },
  {
    title: 'Email Click Rate',
    value: '24.8%',
    change: '3.2% vs last campaign',
    icon: MousePointerClick,
    color: 'orange',
  },
  {
    title: 'Reported Emails',
    value: '76',
    change: '+12 this month',
    icon: ShieldAlert,
    color: 'green',
  },
]

const performanceData = {
  labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
  datasets: [
    {
      label: 'Email Sent',
      data: [120, 180, 150, 220, 280, 320],
      backgroundColor: '#2563eb',
      borderRadius: 6,
      barThickness: 24,
    },
    {
      label: 'Email Clicked',
      data: [35, 48, 42, 65, 72, 80],
      backgroundColor: '#93c5fd',
      borderRadius: 6,
      barThickness: 24,
    },
  ],
}

const performanceOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom',
      align: 'start',
      labels: {
        usePointStyle: true,
        boxWidth: 8,
        padding: 20,
      },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      border: { display: false },
    },
    y: {
      beginAtZero: true,
      grid: { color: '#f1f5f9' },
      border: { display: false },
    },
  },
}

const interactionData = {
  labels: ['Opened', 'Clicked', 'Reported', 'No Interaction'],
  datasets: [
    {
      data: [45, 25, 15, 15],
      backgroundColor: ['#2563eb', '#f59e0b', '#10b981', '#e2e8f0'],
      borderWidth: 0,
      hoverOffset: 5,
    },
  ],
}

const interactionOptions = {
  responsive: true,
  maintainAspectRatio: false,
  cutout: '72%',
  plugins: {
    legend: {
      position: 'bottom',
      labels: {
        usePointStyle: true,
        boxWidth: 8,
        padding: 16,
      },
    },
  },
}

const campaigns = [
  {
    name: 'Year-End Security Awareness',
    type: 'Email Simulation',
    participants: 85,
    clickRate: '18.2%',
    status: 'Completed',
  },
  {
    name: 'Password Security Test',
    type: 'Credential Awareness',
    participants: 120,
    clickRate: '26.5%',
    status: 'Active',
  },
  {
    name: 'Suspicious Attachment Test',
    type: 'Attachment Awareness',
    participants: 43,
    clickRate: '12.8%',
    status: 'Draft',
  },
]

function Dashboard({ admin, onLogout }) {
  return (
    <AdminLayout admin={admin} onLogout={onLogout}>
      <div className="dashboard-heading">
        <div>
          <h1>Dashboard Overview</h1>
          <p>Monitor your organization's security awareness activities.</p>
        </div>

        <button className="primary-button">
          <Plus size={18} />
          Create Campaign
        </button>
      </div>

      <section className="stats-grid">
        {statistics.map((stat) => {
          const Icon = stat.icon

          return (
            <div className="stat-card" key={stat.title}>
              <div className="stat-top">
                <div className={`stat-icon ${stat.color}`}>
                  <Icon size={21} />
                </div>

                <button className="more-button">
                  <MoreHorizontal size={20} />
                </button>
              </div>

              <span className="stat-title">{stat.title}</span>
              <h2>{stat.value}</h2>

              <div className="stat-change">
                <ArrowUpRight size={15} />
                {stat.change}
              </div>
            </div>
          )
        })}
      </section>

      <section className="charts-grid">
        <div className="panel performance-panel">
          <div className="panel-heading">
            <div>
              <h3>Campaign Performance</h3>
              <p>Email activity overview</p>
            </div>

            <select defaultValue="6months">
              <option value="6months">Last 6 months</option>
              <option value="year">This year</option>
            </select>
          </div>

          <div className="performance-chart">
            <Bar data={performanceData} options={performanceOptions} />
          </div>
        </div>

        <div className="panel interaction-panel">
          <div className="panel-heading">
            <div>
              <h3>Participant Activity</h3>
              <p>Interaction distribution</p>
            </div>
          </div>

          <div className="interaction-chart">
            <Doughnut data={interactionData} options={interactionOptions} />
          </div>
        </div>
      </section>

      <section className="panel campaign-panel">
        <div className="panel-heading">
          <div>
            <h3>Recent Campaigns</h3>
            <p>Overview of your latest campaigns</p>
          </div>

          <button className="text-button">View All</button>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>CAMPAIGN NAME</th>
                <th>TYPE</th>
                <th>PARTICIPANTS</th>
                <th>CLICK RATE</th>
                <th>STATUS</th>
              </tr>
            </thead>

            <tbody>
              {campaigns.map((campaign) => (
                <tr key={campaign.name}>
                  <td className="campaign-name">{campaign.name}</td>
                  <td>{campaign.type}</td>
                  <td>{campaign.participants}</td>
                  <td>{campaign.clickRate}</td>
                  <td>
                    <span
                      className={`status-badge ${campaign.status.toLowerCase()}`}
                    >
                      {campaign.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AdminLayout>
  )
}

export default Dashboard