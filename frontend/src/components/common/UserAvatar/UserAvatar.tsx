// src/components/common/UserAvatar/UserAvatar.tsx
import React from 'react';
import './UserAvatar.css';

interface UserAvatarProps {
  initials?: string;
  size?: 'sm' | 'md' | 'lg';
  showOnlineDot?: boolean;
  showVerifiedBadge?: boolean;
  title?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  initials = 'DN',
  size = 'md',
  showOnlineDot = false,
  showVerifiedBadge = false,
  title = 'Chủ doanh nghiệp',
}) => {
  return (
    <span className="user-avatar-wrap" title={title}>
      <span className={`user-avatar user-avatar--${size}`}>{initials}</span>
      {showOnlineDot && <span className="user-avatar-online" />}
      {showVerifiedBadge && <span className="user-avatar-verified">✔</span>}
    </span>
  );
};
