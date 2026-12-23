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
        color: '#fce6c2',
        background: 'linear-gradient(135deg, rgba(164, 30, 52, 0.78) 0%, rgba(74, 14, 26, 0.88) 100%)',
        border: '1px solid rgba(242, 206, 152, 0.62)',
        boxShadow: 'inset 0 1px 0 rgba(255, 240, 212, 0.32), 0 2px 10px -2px rgba(212, 166, 108, 0.38)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        verticalAlign: 'middle',
        whiteSpace: 'nowrap',
        flexShrink: 0
      }}
    >
      <ShieldCheck size={isMd ? 12 : 10} strokeWidth={2.4} style={{ color: '#f3cf95', flexShrink: 0 }} />
      <span>ADMIN</span>
    </span>
  );
}
