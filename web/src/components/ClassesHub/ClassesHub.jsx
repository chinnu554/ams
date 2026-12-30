import React, { useState, useEffect, useMemo, useCallback } from "react";
import "./ClassesHub.css";
import { SectionMatrix } from "../SectionMatrix/SectionMatrix.jsx";
import { TableSkeleton } from "../LoadingSkeleton/TableSkeleton.jsx";
import { apiUrl, parseJsonSafe } from "../../config/api.js";

const BRANCH_OPTIONS = [
  { code: "ALL", label: "All Departments" },
  { code: "CSE", label: "CSE" },
  { code: "ECE", label: "ECE" },
  { code: "MECH", label: "MECH" },
  { code: "CIVIL", label: "CIVIL" },
  { code: "EEE", label: "EEE" },
];

export const ClassesHub = ({
  token,
  activeRole,
  selectedDepartment = "ALL",
  onDepartmentChange,
  selectedDate,
  departments = [],
  sections = [],
  loading = false,
  onViewRoster,
  onOpenNotice,
  onViewStudent,
  onExportDocx,
  onToast,
}) => {
  const isHodLocked = activeRole?.department && activeRole.department !== "ALL";
  const effectiveDept = isHodLocked ? activeRole.department : selectedDepartment;

  const [subView, setSubView] = useState("registers"); // "registers" | "shortages"
  const [defaulters, setDefaulters] = useState([]);
  const [loadingDefaulters, setLoadingDefaulters] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [yearFilter, setYearFilter] = useState("ALL");
  const [severityFilter, setSeverityFilter] = useState("ALL");

  const fetchDefaulters = useCallback(async () => {
    if (!token) return;
    setLoadingDefaulters(true);
    try {
      const res = await fetch(
        apiUrl(`/api/dashboard/defaulters?department=${effectiveDept}&threshold=75`),
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        },
      );
      if (res.ok) {
        const data = await parseJsonSafe(res);
        setDefaulters(data?.defaulters || []);
      }
    } catch (err) {
      console.error("Failed to fetch defaulters:", err);
    } finally {
      setLoadingDefaulters(false);
    }
  }, [token, effectiveDept]);

  useEffect(() => {
    fetchDefaulters();
  }, [fetchDefaulters]);

  const filteredDefaulters = useMemo(() => {
    return defaulters.filter((d) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = (d.name || "").toLowerCase().includes(q);
        const matchesRoll = (d.rollNo || "").toLowerCase().includes(q);
        const matchesPhone = (d.parentPhone || "").includes(q);
        const matchesClass = (d.className || "").toLowerCase().includes(q);
        if (!matchesName && !matchesRoll && !matchesPhone && !matchesClass) return false;
      }
      if (yearFilter !== "ALL" && String(d.year) !== String(yearFilter)) return false;
      if (severityFilter === "CRITICAL" && d.percentage >= 50) return false;
      if (severityFilter === "HIGH" && (d.percentage < 50 || d.percentage >= 65)) return false;
      if (severityFilter === "WARNING" && d.percentage < 65) return false;
      return true;
    });
  }, [defaulters, searchQuery, yearFilter, severityFilter]);

  const exportDefaultersCSV = () => {
    if (!filteredDefaulters.length) return;
    const headers = [
      "Roll No",
      "Student Name",
      "Class",
      "Parent Phone",
      "Attended",
      "Conducted",
      "Attendance %",
      "Classes Needed for 75%",
    ];
    const rows = filteredDefaulters.map((s) => [
      `"${String(s.rollNo || "").replace(/"/g, '""')}"`,
      `"${String(s.name || "").replace(/"/g, '""')}"`,
      `"${String(s.className || "").replace(/"/g, '""')}"`,
      `"${String(s.parentPhone || "").replace(/"/g, '""')}"`,
      s.attended,
      s.totalHeld,
      `"${s.percentage}%"`,
      s.daysNeededFor75,
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `GKCE_${effectiveDept}_Shortage_List.csv`;
    document.body.appendChild(link);
    link.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(link);
    if (onToast) onToast(`Exported ${filteredDefaulters.length} students to CSV`);
  };

  return (
    <div className="classes-hub">
      {/* 1. Branch Filter Strip */}
      <div className="hub-filter-bar">
        <div className="hub-pills">
          {isHodLocked ? (
            <span className="hub-locked-pill">
              <i className="fa-solid fa-lock"></i>
              {effectiveDept} Department (HOD Scope)
            </span>
          ) : (
            BRANCH_OPTIONS.map((b) => (
              <button
                type="button"
                key={b.code}
                className={`hub-pill ${effectiveDept === b.code ? "active" : ""}`}
                onClick={() => onDepartmentChange && onDepartmentChange(b.code)}
              >
                {b.label}
              </button>
            ))
          )}
        </div>

        {/* View Toggle: Class Registers vs Shortage Students */}
        <div className="hub-segmented">
          <button
            type="button"
            className={`hub-seg-btn ${subView === "registers" ? "active" : ""}`}
            onClick={() => setSubView("registers")}
          >
            <i className="fa-solid fa-chalkboard-user"></i>
            <span>Class Registers</span>
            <span className="seg-count">{sections.length}</span>
          </button>

          <button
            type="button"
            className={`hub-seg-btn ${subView === "shortages" ? "active" : ""}`}
            onClick={() => setSubView("shortages")}
          >
            <i className="fa-solid fa-triangle-exclamation"></i>
            <span>Below 75%</span>
            <span className={`seg-count ${defaulters.length > 0 ? "danger" : ""}`}>
              {defaulters.length}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Quick Department Cards when viewing All Departments */}
      {effectiveDept === "ALL" && departments.length > 0 && subView === "registers" && (
        <div className="hub-dept-grid">
          {departments.map((dept) => {
            const isGood = dept.todayAttendanceRate >= 75;
            const statusClass = isGood
              ? "safe"
              : dept.todayAttendanceRate >= 60
                ? "warning"
                : "danger";
            return (
              <button
                type="button"
                key={dept.code}
                className="hub-dept-card"
                onClick={() => onDepartmentChange && onDepartmentChange(dept.code)}
              >
                <div className="hub-dept-top">
                  <span className="hub-dept-code">{dept.code}</span>
                  <span className={`status-pill ${statusClass}`}>
                    {dept.todayAttendanceRate}%
                  </span>
                </div>
                <div className="hub-dept-name">{dept.name}</div>
                <div className="hub-dept-meta">
                  <span>{dept.totalStudents} Students</span>
                  <span>•</span>
                  <span>
                    {dept.submittedSections}/{dept.totalSections} Submitted
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 3. Main Content Area */}
      {subView === "registers" ? (
        <SectionMatrix
          sections={sections}
          selectedDate={selectedDate}
          loading={loading}
          onViewRoster={onViewRoster}
        />
      ) : (
        <section className="content-card">
          <div className="content-card-header">
            <div className="card-title-group">
              <h2 className="card-title">
                <i className="fa-solid fa-user-xmark" style={{ color: "var(--danger)", marginRight: "8px" }}></i>
                {effectiveDept === "ALL" ? "Campus" : effectiveDept} Students Below 75%
              </h2>
              <span className="card-subtitle">
                Students needing immediate attendance follow-up
              </span>
            </div>

            <div className="header-action-buttons">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={exportDefaultersCSV}
                disabled={!filteredDefaulters.length}
              >
                <i className="fa-solid fa-file-csv"></i> CSV
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onExportDocx && onExportDocx(effectiveDept)}
                disabled={!filteredDefaulters.length}
              >
                <i className="fa-solid fa-file-word"></i> Word Report
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="hub-shortage-filters">
            <div className="hub-search-wrap">
              <i className="fa-solid fa-magnifying-glass"></i>
              <input
                type="text"
                placeholder="Search student, roll no, class, or phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="hub-clear-btn"
                  onClick={() => setSearchQuery("")}
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              )}
            </div>

            <div className="hub-filter-selects">
              <select
                className="control-select"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
              >
                <option value="ALL">All Years</option>
                <option value="1">1st Year</option>
                <option value="2">2nd Year</option>
                <option value="3">3rd Year</option>
                <option value="4">4th Year</option>
              </select>

              <select
                className="control-select"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
              >
                <option value="ALL">All Shortages (&lt;75%)</option>
                <option value="CRITICAL">Critical (&lt;50%)</option>
                <option value="HIGH">High (50% - 64%)</option>
                <option value="WARNING">Warning (65% - 74%)</option>
              </select>
            </div>
          </div>

          <div className="table-responsive">
            {loadingDefaulters ? (
              <TableSkeleton rows={5} cols={7} />
            ) : filteredDefaulters.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon-box" style={{ background: "var(--success-light)", color: "var(--success)" }}>
                  <i className="fa-solid fa-circle-check"></i>
                </div>
                <span className="empty-title">No Shortages Found</span>
                <span className="empty-subtitle">
                  All matching students are currently at or above 75% attendance.
                </span>
              </div>
            ) : (
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Class</th>
                    <th>Rate</th>
                    <th>Attended</th>
                    <th>Classes Needed</th>
                    <th>Parent Phone</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDefaulters.map((st) => {
                    const rateClass = st.percentage < 50 ? "danger" : "warning";
                    return (
                      <tr key={st.studentId || st.rollNo}>
                        <td>
                          <div className="shortage-student-cell">
                            <button
                              type="button"
                              className="student-link-btn"
                              onClick={() => onViewStudent && onViewStudent(st.studentId)}
                            >
                              {st.name}
                            </button>
                            <span className="roll-sub">{st.rollNo}</span>
                          </div>
                        </td>
                        <td>
                          <span className="section-tag">{st.className}</span>
                        </td>
                        <td>
                          <span className={`status-pill ${rateClass}`}>{st.percentage}%</span>
                        </td>
                        <td>
                          <strong>{st.attended}</strong> / {st.totalHeld}
                        </td>
                        <td>
                          <strong style={{ color: "var(--danger)" }}>+{st.daysNeededFor75}</strong> classes
                        </td>
                        <td>
                          <a href={`tel:${st.parentPhone}`} className="parent-phone-link">
                            {st.parentPhone || "Not Set"}
                          </a>
                        </td>
                        <td>
                          <div className="action-buttons-cell">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() =>
                                onOpenNotice &&
                                onOpenNotice({
                                  id: st.studentId,
                                  name: st.name,
                                  rollNo: st.rollNo,
                                  className: st.className,
                                  parentPhone: st.parentPhone,
                                  attendanceRate: st.percentage,
                                })
                              }
                            >
                              <i className="fa-brands fa-whatsapp" style={{ color: "#16a34a" }}></i>
                              Notice
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => onViewStudent && onViewStudent(st.studentId)}
                              title="View Student Dossier"
                            >
                              <i className="fa-solid fa-eye"></i>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
