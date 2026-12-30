import React from "react";
import "./Header.css";
import { ROLES } from "../../config/roles.js";

const PAGE_TITLES = {
  overview: {
    title: "Overview",
    subtitle: "Daily campus attendance & submission summary",
  },
  classes: {
    title: "Departments & Classes",
    subtitle: "Class registers, department breakdown & under-75% shortages",
  },
  students: {
    title: "Students",
    subtitle: "Search student attendance records & parent contacts",
  },
  faculty: {
    title: "Faculty Log",
    subtitle: "Daily register submission & lock audit trail",
  },
};

export const Header = ({
  activeTab = "overview",
  activeRole,
  selectedDepartment = "ALL",
  onDepartmentChange,
  selectedDate,
  onDateChange,
  activeRoleKey,
  onRoleChange,
  onRefresh,
  onExportExcel,
  onExportDocx,
  loading,
  onToggleSidebar,
}) => {
  const pageInfo = PAGE_TITLES[activeTab] || PAGE_TITLES.overview;
  const isHodLocked = activeRole?.department && activeRole.department !== "ALL";
  const effectiveDept = isHodLocked ? activeRole.department : selectedDepartment;

  return (
    <header className="top-header">
      <div className="header-inner">
        <div className="header-left-section">
          <button
            className="sidebar-toggle-btn"
            onClick={onToggleSidebar}
            title="Toggle Navigation"
            type="button"
          >
            <i className="fa-solid fa-bars"></i>
          </button>

          <div className="header-page-meta">
            <div className="header-title-row">
              <h1 className="header-page-title">{pageInfo.title}</h1>
              <span className="header-scope-pill">
                {effectiveDept === "ALL" ? "All Departments" : `${effectiveDept} Dept`}
              </span>
            </div>
            <p className="header-page-subtitle">{pageInfo.subtitle}</p>
          </div>
        </div>

        <div className="header-actions">
          {/* Department Scope Selector (for Principal / Dean / Admin) */}
          {!isHodLocked && onDepartmentChange && (
            <div className="control-select-wrap">
              <i className="fa-solid fa-building-columns control-icon"></i>
              <select
                className="control-select"
                value={selectedDepartment}
                onChange={(e) => onDepartmentChange(e.target.value)}
                aria-label="Filter Department"
              >
                <option value="ALL">All Departments</option>
                <option value="CSE">CSE</option>
                <option value="ECE">ECE</option>
                <option value="MECH">MECH</option>
                <option value="CIVIL">CIVIL</option>
                <option value="EEE">EEE</option>
              </select>
              <i className="fa-solid fa-chevron-down control-arrow"></i>
            </div>
          )}

          {/* Live Date Picker */}
          <div className="date-picker-box">
            <i className="fa-regular fa-calendar control-icon"></i>
            <input
              type="date"
              className="date-picker-input"
              value={selectedDate}
              onChange={(e) => onDateChange(e.target.value)}
              aria-label="Select Date"
            />
          </div>

          {/* Quick Role Switcher */}
          <div className="control-select-wrap">
            <i className="fa-solid fa-user-shield control-icon"></i>
            <select
              className="control-select"
              value={activeRoleKey}
              onChange={onRoleChange}
              aria-label="Switch Role"
            >
              {Object.entries(ROLES).map(([key, role]) => (
                <option key={key} value={key}>
                  {role.name} ({role.roleTag})
                </option>
              ))}
            </select>
            <i className="fa-solid fa-chevron-down control-arrow"></i>
          </div>

          <div className="header-btn-group">
            <button
              type="button"
              className="btn btn-outline btn-compact"
              onClick={onExportDocx}
              title="Download Official Shortage Report (.docx)"
            >
              <i className="fa-solid fa-file-word" style={{ color: "#2563eb" }}></i>
              <span>Shortage .docx</span>
            </button>

            <button
              type="button"
              className="btn btn-primary btn-compact"
              onClick={onExportExcel}
              title="Download Monthly Attendance Excel (.xlsx)"
            >
              <i className="fa-solid fa-file-excel"></i>
              <span>Excel</span>
            </button>

            <button
              type="button"
              className="btn btn-outline btn-icon-only"
              onClick={onRefresh}
              disabled={loading}
              title="Refresh Attendance Data"
              aria-label="Refresh"
            >
              <i className={`fa-solid fa-arrows-rotate ${loading ? "fa-spin" : ""}`}></i>
            </button>
          </div>
        </div>
      </div>

      {loading && (
        <div className="header-progress-track" role="progressbar" aria-label="Loading data">
          <div className="header-progress-bar"></div>
        </div>
      )}
    </header>
  );
};
