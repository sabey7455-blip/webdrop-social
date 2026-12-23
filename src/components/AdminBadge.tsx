'use client';

import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface AdminBadgeProps {
  size?: 'sm' | 'md';
  title?: string;
}

export function AdminBadge({ size = 'sm', title = 'Administrator' }: AdminBadgeProps) {
  const isMd = size === 'md';
  return (
    <span
      title={title}
      aria-label="Admin"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: isMd ? 4 : 3,
        padding: isMd ? '3px 9px' : '1px 6px',
        borderRadius: 9999,
        fontSize: isMd ? '0.68rem' : '0.58rem',
        fontWeight: 700,
        letterSpacing: '0.09em',
        lineHeight: isMd ? '14px' : '13px',
        textTransform: 'uppercase',
        color: '#e6f4ff',
        background: 'linear-gradient(135deg, rgba(29, 122, 232, 0.88) 0%, rgba(16, 68, 152, 0.92) 100%)',
        border: '1px solid rgba(140, 206, 255, 0.72)',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.35), 0 2px 12px -2px rgba(46, 148, 255, 0.52)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        verticalAlign: 'middle',
        whiteSpace: 'nowrap',
        flexShrink: 0
      }}
    >
      <ShieldCheck size={isMd ? 12 : 10} strokeWidth={2.4} style={{ color: '#bfe3ff', flexShrink: 0 }} />
      <span>ADMIN</span>
    </span>
  );
}
