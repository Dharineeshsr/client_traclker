import React, { useEffect, useState } from 'react';

function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return '?';
}

export default function UserAvatar({
  src,
  name = 'User',
  size = 32,
  border = '1.5px solid var(--primary)',
  style = {},
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name || 'User'}
        onError={() => setImgError(true)}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '50%',
          objectFit: 'cover',
          border,
          flexShrink: 0,
          ...style,
        }}
      />
    );
  }

  return (
    <div
      title={name || 'User'}
      aria-label={name || 'User'}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        background: 'var(--primary-soft)',
        color: 'var(--primary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: `${Math.max(11, Math.round(size * 0.38))}px`,
        flexShrink: 0,
        userSelect: 'none',
        ...style,
      }}
    >
      {getInitials(name)}
    </div>
  );
}
