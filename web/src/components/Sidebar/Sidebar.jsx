import React from "react";
import "./Sidebar.css";

export const Sidebar = ({
  activeTab,
  onTabChange,
  activeRole,
  overview,
  isOpen,
  onClose,
}) => {
  const attendanceRate = overview?.kpi?.todayAttendanceRate ?? 0;

  const navItems = [
    {
      id: "overview",
      label: "Overview",
      icon: "fa-solid fa-house",
    },
    {
      id: "classes",
      label: "Departments & Classes",
      icon: "fa-solid fa-layer-group",
    },
    {
      id: "students",
      label: "Students",
      icon: "fa-solid fa-user-graduate",
    },
    {
      id: "faculty",
      label: "Faculty Log",
      icon: "fa-solid fa-clipboard-check",
    },
  ];

  return (
    <>
      {isOpen && <div className="sidebar-backdrop" onClick={onClose}></div>}

      <aside className={`app-sidebar ${isOpen ? "open" : ""}`}>
        {/* Brand Header */}
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <img src="/college-logo.png" alt="GKCE Logo" className="sidebar-logo-img" />
          </div>
          <div className="sidebar-brand-text">
            <span className="sidebar-brand-name">GKCE AMS</span>
            <span className="sidebar-brand-sub">Sullurpeta • Portal</span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="sidebar-nav" aria-label="Primary Navigation">
          <span className="sidebar-section-label">MENU</span>
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                type="button"
                key={item.id}
                className={`sidebar-nav-item ${isActive ? "active" : ""}`}
                onClick={() => {
                  onTabChange(item.id);
                  if (onClose) onClose();
                }}
              >
                <i className={`${item.icon} sidebar-nav-icon`}></i>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Subtle Today Attendance Summary */}
        <div className="sidebar-pulse-card">
          <div className="sidebar-pulse-header">
            <span>Today's Rate</span>
            <span className={`pulse-pill ${attendanceRate >= 75 ? "good" : "warn"}`}>
              {attendanceRate >= 75 ? "On Target" : "Below 75%"}
            </span>
          </div>
          <div className="sidebar-pulse-rate">{attendanceRate}%</div>
          <div className="sidebar-pulse-bar">
            <div
              className="sidebar-pulse-fill"
              style={{
                width: `${Math.min(100, Math.max(4, attendanceRate))}%`,
                backgroundColor: attendanceRate >= 75 ? "var(--success)" : "var(--warning)",
              }}
            ></div>
          </div>
        </div>

        {/* Signed-in Role Footer */}
        <div className="sidebar-footer">
          <div className="sidebar-user-card">
            <div className="sidebar-user-avatar">{activeRole?.avatar || "U"}</div>
            <div className="sidebar-user-info">
              <span className="sidebar-user-name" title={activeRole?.name}>
                {activeRole?.name}
              </span>
              <span className="sidebar-user-role">{activeRole?.roleTag}</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
