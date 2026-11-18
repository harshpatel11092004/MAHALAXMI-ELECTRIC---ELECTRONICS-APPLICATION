import React from 'react';
import { Role } from '@/lib/auth';
import { ShieldAlert, UserCheck, Calculator } from 'lucide-react';

interface RoleBadgeProps {
  role: Role;
  size?: 'sm' | 'md';
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({ role, size = 'md' }) => {
  const isSm = size === 'sm';
  const sizeClasses = isSm ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm font-medium';

  switch (role) {
    case 'ADMIN':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200 ${sizeClasses}`}>
          <ShieldAlert className={isSm ? 'w-3 h-3' : 'w-4 h-4'} />
          Admin
        </span>
      );
    case 'STAFF':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 ${sizeClasses}`}>
          <UserCheck className={isSm ? 'w-3 h-3' : 'w-4 h-4'} />
          Staff
        </span>
      );
    case 'ACCOUNTANT':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 ${sizeClasses}`}>
          <Calculator className={isSm ? 'w-3 h-3' : 'w-4 h-4'} />
          Accountant
        </span>
      );
    default:
      return null;
  }
};
