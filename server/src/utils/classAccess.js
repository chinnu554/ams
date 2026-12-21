/**
 * Helpers for normalizing and enforcing per-teacher assigned class locks.
 */

export const normalizeClassName = (value) => {
  if (!value || typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, "_");
};

export const getAssignedClassName = (user) => {
  const { branch, year, section } = user?.assignedClass || {};
  if (!branch || !year || !section) {
    return null;
  }
  return normalizeClassName(`${branch}_${year}_${section}`);
};

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/**
 * Resolves the effective className for an authenticated user.
 * Teachers (role === "teacher") are strictly locked to their assignedClass.
 */
export const resolveClassAccess = ({ user, requestedClassName, requireClass = false }) => {
  const normalizedRequested = normalizeClassName(requestedClassName);

  if (user?.role === "teacher") {
    const assignedClass = getAssignedClassName(user);
    if (!assignedClass) {
      throw createHttpError(
        "Your teacher account does not have an assigned class. Contact administrator.",
        403,
      );
    }

    if (normalizedRequested && normalizedRequested.toUpperCase() !== assignedClass.toUpperCase()) {
      throw createHttpError(
        `Class is locked to ${assignedClass}. Teachers cannot access or submit attendance for other classes.`,
        403,
      );
    }

    return assignedClass;
  }

  const resolved = normalizedRequested || getAssignedClassName(user) || "";
  if (requireClass && !resolved) {
    throw createHttpError("className is required", 400);
  }
  return resolved;
};
