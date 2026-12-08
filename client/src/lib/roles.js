import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

export const ADMIN_ROLES = new Set(['superadmin', 'admin', 'dept_head']);
export const isAdminRole = (role) => ADMIN_ROLES.has(String(role || '').toLowerCase());
export const isFacultyRole = (role) => {
  const r = String(role || '').toLowerCase();
  return r === 'faculty' || r === 'user';
};

export const useAuth = () => useContext(AuthContext);
