import React from 'react';
import {
  BarChart3,
  BookUser,
  Building2,
  Calendar,
  CheckSquare,
  Home,
  Shield,
  UserPlus,
  Users,
  Wallet
} from 'lucide-react';
import { PageDefinition } from '../core/permissions';

export const PageIcon: React.FC<{ name: PageDefinition['icon']; size?: number }> = ({
  name,
  size = 16
}) => {
  switch (name) {
    case 'home':
      return <Home size={size} strokeWidth={1.75} />;
    case 'directory':
      return <BookUser size={size} strokeWidth={1.75} />;
    case 'users':
      return <Users size={size} strokeWidth={1.75} />;
    case 'building':
      return <Building2 size={size} strokeWidth={1.75} />;
    case 'userPlus':
      return <UserPlus size={size} strokeWidth={1.75} />;
    case 'calendar':
      return <Calendar size={size} strokeWidth={1.75} />;
    case 'checkSquare':
      return <CheckSquare size={size} strokeWidth={1.75} />;
    case 'wallet':
      return <Wallet size={size} strokeWidth={1.75} />;
    case 'barChart':
      return <BarChart3 size={size} strokeWidth={1.75} />;
    case 'shield':
      return <Shield size={size} strokeWidth={1.75} />;
    default:
      return <Home size={size} strokeWidth={1.75} />;
  }
};
