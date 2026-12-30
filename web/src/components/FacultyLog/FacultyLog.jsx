import React from "react";
import "./FacultyLog.css";
import { TableSkeleton } from "../LoadingSkeleton/TableSkeleton.jsx";

export const FacultyLog = ({ facultyStatus = [], selectedDate, loading = false, onSendReminder }) => {
  return (
    <section className="content-card">
      <div className="content-card-header">
        <div className="card-title-group">
          <h2 className="card-title">
            <i className="fa-solid fa-user-check" style={{ color: "#2563eb", marginRight: "8px" }}></i>
            Faculty Attendance Submission Audit Log ({selectedDate})
          </h2>
          <span className="card-subtitle">
            Real-time monitoring of attendance marked by class teachers
          </span>
        </div>
      </div>

      <div className="table-responsive">
        {loading && facultyStatus.length === 0 ? (
          <TableSkeleton rows={5} cols={7} />
        ) : (
        <table className="custom-table">
          <thead>
            <tr>
              <th>Teacher Name</th>
              <th>Email Address</th>
              <th>Assigned Class</th>
              <th>Submission Status</th>
              <th>Submission Time</th>
              <th>Register Lock</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {facultyStatus.length === 0 ? (
              <tr>
                <td colSpan="7">
                  <div className="empty-state">
                    <div className="empty-icon-box">
                      <i className="fa-solid fa-user-xmark"></i>
                    </div>
                    <span className="empty-title">No Faculty Records</span>
                    <span className="empty-subtitle">
                      No faculty accounts are registered in the current system.
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              facultyStatus.map((fac) => {
                const displayName = fac.facultyName || fac.name || "Not Assigned";
                const displayEmail = fac.facultyEmail || fac.email || "--";
                const displayClass = fac.className || fac.assignedClass || "Unassigned";
                const submitted = Boolean(fac.isSubmitted ?? fac.status === "SUBMITTED");
                const formattedTime = fac.submittedAt
                  ? new Date(fac.submittedAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : fac.submissionTime || "--";

                return (
                  <tr key={fac.className || fac._id || fac.email}>
                    <td>
                      <div className="fac-row-identity">
                        <div className="fac-initials-badge">
                          {displayName.charAt(0)}
                        </div>
                        <span className="fac-full-name">{displayName}</span>
                      </div>
                    </td>
                    <td>
                      <span className="fac-email-text">{displayEmail}</span>
                    </td>
                    <td>
                      <span className="fac-class-tag">
                        {displayClass}
                      </span>
                    </td>
                    <td>
                      {submitted ? (
                        <span className="status-pill safe">
                          <i className="fa-solid fa-circle-check"></i> Submitted
                        </span>
                      ) : (
                        <span className="status-pill warning">
                          <i className="fa-solid fa-clock"></i> Pending
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="fac-time-text">{formattedTime}</span>
                    </td>
                    <td>
                      {submitted ? (
                        <span className="lock-status locked">
                          <i className="fa-solid fa-lock"></i> Locked
                        </span>
                      ) : (
                        <span className="lock-status unlocked">
                          <i className="fa-solid fa-lock-open"></i> Unlocked
                        </span>
                      )}
                    </td>
                    <td>
                      {!submitted && (
                        <button
                          className="btn btn-outline btn-sm reminder-btn"
                          onClick={() =>
                            onSendReminder &&
                            onSendReminder(displayName === "Not Assigned" ? displayClass : displayName)
                          }
                        >
                          <i className="fa-solid fa-bell"></i> Send Reminder
                        </button>
                      )}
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
export default FacultyLog;
