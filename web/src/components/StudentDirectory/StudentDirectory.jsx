import React, { useMemo } from "react";
import "./StudentDirectory.css";
import { TableSkeleton } from "../LoadingSkeleton/TableSkeleton.jsx";

export const StudentDirectory = ({
  students = [],
  allClasses = [],
  selectedClass = "ALL",
  onClassChange,
  searchQuery = "",
  onSearchChange,
  loading = false,
  onViewStudent,
}) => {
  const stats = useMemo(() => {
    const safeCount = students.filter(
      (s) => (s.totalClasses ?? s.totalConducted ?? 0) > 0 && (s.attendanceRate ?? s.percentage ?? 0) >= 75,
    ).length;
    const shortageCount = students.filter(
      (s) => (s.totalClasses ?? s.totalConducted ?? 0) > 0 && (s.attendanceRate ?? s.percentage ?? 0) < 75,
    ).length;
    return { total: students.length, safeCount, shortageCount };
  }, [students]);

  return (
    <section className="content-card">
      <div className="content-card-header">
        <div className="card-title-group">
          <h2 className="card-title">
            <i className="fa-solid fa-user-graduate" style={{ color: "var(--primary)", marginRight: "8px" }}></i>
            Student Directory
          </h2>
          <div className="directory-summary-pills">
            <span className="dir-pill">{stats.total} Students</span>
            <span className="dir-pill safe">{stats.safeCount} Safe (75%+)</span>
            {stats.shortageCount > 0 && (
              <span className="dir-pill danger">{stats.shortageCount} Below 75%</span>
            )}
          </div>
        </div>

        <div className="card-actions-group">
          {allClasses.length > 0 && onClassChange && (
            <select
              className="control-select"
              value={selectedClass}
              onChange={(e) => onClassChange(e.target.value)}
              aria-label="Filter Class"
            >
              <option value="ALL">All Classes</option>
              {allClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          )}

          <div className="search-input-wrap">
            <i className="fa-solid fa-magnifying-glass search-icon"></i>
            <input
              type="text"
              className="search-input"
              placeholder="Search Roll No or Name..."
              value={searchQuery}
              onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => onSearchChange && onSearchChange("")}
                title="Clear search"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="table-responsive">
        {loading && students.length === 0 ? (
          <TableSkeleton rows={5} cols={8} />
        ) : (
        <table className="custom-table">
          <thead>
            <tr>
              <th>Roll Number</th>
              <th>Student Name</th>
              <th>Class</th>
              <th>Total Sessions</th>
              <th>Attended</th>
              <th>Attendance %</th>
              <th>Parent Contact</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {students.length === 0 ? (
              <tr>
                <td colSpan="8">
                  <div className="empty-state">
                    <div className="empty-icon-box">
                      <i className="fa-solid fa-user-graduate"></i>
                    </div>
                    <span className="empty-title">No Students Found</span>
                    <span className="empty-subtitle">
                      Try clearing the class filter or search query.
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              students.map((st) => {
                const studentId = st._id || st.id;
                const total = st.totalClasses ?? st.totalConducted ?? 0;
                const attended = st.attendedClasses ?? st.totalAttended ?? 0;
                const rate = st.attendanceRate ?? st.percentage ?? 0;
                const rateClass =
                  total === 0 ? "warning" : rate >= 75 ? "safe" : rate >= 50 ? "warning" : "danger";

                return (
                  <tr key={studentId || st.rollNo}>
                    <td>
                      <strong className="roll-number-code">{st.rollNo}</strong>
                    </td>
                    <td>
                      <span className="student-name-text">{st.name}</span>
                    </td>
                    <td>
                      <span className="student-class-text">{st.className}</span>
                    </td>
                    <td>{total}</td>
                    <td>
                      <strong style={{ color: "#059669" }}>{attended}</strong>
                    </td>
                    <td>
                      <span className={`status-pill ${rateClass}`}>{rate}%</span>
                    </td>
                    <td>
                      <a href={`tel:${st.parentPhone}`} className="parent-phone-link">
                        <i className="fa-solid fa-phone"></i> {st.parentPhone || "Not Set"}
                      </a>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => onViewStudent && onViewStudent(studentId)}
                      >
                        <i className="fa-solid fa-id-card"></i> View
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        )}
      </div>
    </section>
  );
};
