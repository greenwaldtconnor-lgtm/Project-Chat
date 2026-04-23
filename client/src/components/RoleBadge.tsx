import type { Role } from "../context/AuthContext";

export function RoleBadge({ role }: { role: Role }) {
  return <span className={`role-badge role-${role.toLowerCase()}`}>{role.toLowerCase()}</span>;
}
