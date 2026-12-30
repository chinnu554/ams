import React from "react";
import "./SiteDashboard.css";
import { KpiCards } from "../KpiCards/KpiCards.jsx";
import { AttendanceGraph } from "../AttendanceGraph/AttendanceGraph.jsx";
import { ListSkeleton } from "../LoadingSkeleton/TableSkeleton.jsx";

export const SiteDashboard = ({
  selectedDate,
  overview,
  departments = [],
  facultyStatus = [],
  trendsData,
  selectedDays = 14,
  loading = false,
  onDaysChange,
  onInspectDepartment,
  onNavigateTab,
  onSendReminder,
}) => {
  const pendingFaculty = facultyStatus.filter(
    (f) => !(f.isSubmitted ?? f.status === "SUBMITTED"),
  );
  const submittedFaculty = facultyStatus.filter((f) =>
    Boolean(f.isSubmitted ?? f.status === "SUBMITTED"),
  );

  return (
    <div className="site-dashboard-container">
      {/* 1. 3-Card Summary */}
      <KpiCards overview={overview} loading={loading} />

      {/* 2. Quick Operational Overview: Departments + Today's Registers */}
      <div className="dashboard-grid-dual">
        {/* Left: Departments */}
        <section className="white-section-card">
          <div className="section-card-header">
            <div>
              <h2 className="section-card-title">
                <i className="fa-solid fa-building-columns" style={{ color: "var(--primary)", marginRight: "8px" }}></i>
                Departments
              </h2>
              <p className="section-card-desc">Click any branch to inspect classes and shortages</p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onNavigateTab && onNavigateTab("classes")}
            >
              All Classes
            </button>
          </div>

          <div className="dept-summary-list">
            {loading && departments.length === 0 ? (
              <ListSkeleton rows={4} />
            ) : departments.length === 0 ? (
              <div className="empty-state-mini">
                <i className="fa-solid fa-inbox"></i>
                <span>No department data for {selectedDate}.</span>
              </div>
            ) : (
              departments.map((dept) => {
                const isGood = dept.todayAttendanceRate >= 75;
                const isMed = dept.todayAttendanceRate >= 60 && dept.todayAttendanceRate < 75;
                const rateColor = isGood ? "#059669" : isMed ? "#d97706" : "#dc2626";

                return (
                  <button
                    type="button"
                    key={dept.code}
                    className="dept-summary-row clickable"
                    onClick={() => onInspectDepartment && onInspectDepartment(dept.code)}
                  >
                    <div className="dept-badge-box">{dept.code}</div>
                    <div className="dept-info-box">
                      <div className="dept-name-line">
                        <span className="dept-name">{dept.name}</span>
                        <strong style={{ color: rateColor, fontSize: "14px" }}>
                          {dept.todayAttendanceRate}%
                        </strong>
                      </div>
                      <div className="dept-sub-line">
                        <span>{dept.totalStudents} Students</span>
                        <span>•</span>
                        <span>
                          {dept.submittedSections}/{dept.totalSections} Classes Marked
                        </span>
                      </div>
                      <div className="mini-progress-track">
                        <div
                          className="mini-progress-fill"
                          style={{
                            width: `${Math.min(100, Math.max(4, dept.todayAttendanceRate))}%`,
                            backgroundColor: rateColor,
                          }}
                        ></div>
                      </div>
                    </div>
                    <i className="fa-solid fa-chevron-right row-chevron"></i>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Today's Register Submissions */}
        <section className="white-section-card">
          <div className="section-card-header">
            <div>
              <h2 className="section-card-title">
                <i className="fa-solid fa-user-clock" style={{ color: "var(--purple)", marginRight: "8px" }}></i>
                Register Status ({selectedDate})
              </h2>
              <p className="section-card-desc">
                {submittedFaculty.length} submitted • {pendingFaculty.length} pending
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onNavigateTab && onNavigateTab("faculty")}
            >
              Full Log
            </button>
          </div>

          <div className="pending-faculty-list">
            {loading && facultyStatus.length === 0 ? (
              <ListSkeleton rows={4} />
            ) : facultyStatus.length === 0 ? (
              <div className="empty-state-mini">
                <i className="fa-solid fa-chalkboard-user"></i>
                <span>No classes found for the selected filter.</span>
              </div>
            ) : pendingFaculty.length === 0 ? (
              <div className="all-submitted-state">
                <div className="all-submitted-icon">
                  <i className="fa-solid fa-circle-check"></i>
                </div>
                <h4>All Registers Submitted</h4>
                <p>Every assigned class has submitted attendance for {selectedDate}.</p>
              </div>
            ) : (
              pendingFaculty.slice(0, 5).map((fac) => {
                const displayName = fac.facultyName || fac.name || "Faculty In-Charge";
                const classLabel = fac.className || fac.assignedClass || "Class";
                return (
                  <div key={fac.className || fac._id || fac.email} className="pending-faculty-item">
                    <div className="fac-avatar">{displayName.charAt(0)}</div>
                    <div className="fac-info">
                      <span className="fac-name">{displayName}</span>
                      <span className="fac-class">{classLabel}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm remind-btn"
                      onClick={() =>
                        onSendReminder &&
                        onSendReminder(displayName === "Not Assigned" ? classLabel : displayName)
                      }
                    >
                      <i className="fa-solid fa-bell"></i> Remind
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* 3. Attendance Trend Graph */}
      <AttendanceGraph
        trendsData={trendsData}
        selectedDays={selectedDays}
        loading={loading}
        onDaysChange={onDaysChange}
      />
    </div>
  );
};
