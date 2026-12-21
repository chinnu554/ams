export const getAssignedClassName = (user) => {
  const { branch, year, section } = user?.assignedClass || {};
  if (!branch || !year || !section) return "";
  return `${branch}_${year}_${section}`.trim().replace(/\s+/g, "_");
};

export const isTeacherClassLocked = (user, role) => {
  const effectiveRole = (role || user?.role || "").toLowerCase();
  return effectiveRole === "teacher";
};

export const getInitialClassName = (user, role, fallback = "CSE_1_A") => {
  const assigned = getAssignedClassName(user);
  if (assigned) return assigned;
  return isTeacherClassLocked(user, role) ? "" : fallback;
};

export const createClassHeaderPressHandler = ({
  isClassLocked,
  assignedClass,
  info,
  onOpenPicker,
}) => () => {
  if (isClassLocked) {
    info(
      assignedClass
        ? `Class is locked to ${assignedClass} for your teacher account.`
        : "No class is assigned to your account. Contact administrator.",
    );
    return;
  }
  onOpenPicker();
};
