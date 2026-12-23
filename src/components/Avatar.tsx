'use client';

import React from 'react';

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: number;
  online?: boolean;
}

export function Avatar({ src, name, size = 44, online }: AvatarProps) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'W';

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
        borderRadius: '9999px',
        padding: 2,
        background: 'linear-gradient(135deg, rgba(246,226,205,0.65), rgba(168,42,66,0.45))'
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '9999px',
          overflow: 'hidden',
          background: '#2f0a13',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'var(--font-serif)',
          fontWeight: 600,
          fontSize: Math.max(12, Math.round(size * 0.36)),
          color: 'var(--ivory-strong)'
        }}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={name}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      {online && (
        <span
          title="Online"
          style={{
            position: 'absolute',
            right: 1,
            bottom: 1,
            width: Math.max(9, Math.round(size * 0.22)),
            height: Math.max(9, Math.round(size * 0.22)),
            borderRadius: '9999px',
            background: '#67d99b',
            border: '2px solid #2a0710'
          }}
        />
      )}
    </div>
  );
}
