import React from "react";

export const TableSkeleton = ({ rows = 5, cols = 6 }) => {
  return (
    <table className="custom-table" aria-busy="true">
      <tbody>
        {Array.from({ length: rows }).map((_, rIdx) => (
          <tr key={`skel-row-${rIdx}`}>
            {Array.from({ length: cols }).map((__, cIdx) => (
              <td key={`skel-cell-${rIdx}-${cIdx}`}>
                <span
                  className="skeleton skeleton-line"
                  style={{
                    width: cIdx === 0 ? "70%" : cIdx === cols - 1 ? "64px" : "85%",
                    height: cIdx === cols - 1 ? "22px" : "12px",
                    borderRadius: cIdx === cols - 1 ? "999px" : "6px",
                  }}
                ></span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export const ListSkeleton = ({ rows = 4 }) => {
  return (
    <div className="skeleton-stack" aria-busy="true">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={`list-skel-${idx}`} className="skeleton-row-card">
          <span className="skeleton skeleton-circle"></span>
          <div className="skeleton-row-body">
            <span className="skeleton skeleton-line" style={{ width: "55%" }}></span>
            <span className="skeleton skeleton-line sm" style={{ width: "38%" }}></span>
          </div>
          <span className="skeleton skeleton-pill"></span>
        </div>
      ))}
    </div>
  );
};
