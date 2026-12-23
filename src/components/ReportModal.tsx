'use client';

import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { REPORT_REASONS } from '@/lib/constants';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetType: 'user' | 'post' | 'message';
  targetId: string;
  targetLabel: string;
}

export function ReportModal({ open, onClose, targetType, targetId, targetLabel }: ReportModalProps) {
  const [reason, setReason] = useState<string>('spam');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (!open) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType, targetId, reason, details })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not submit report.');
      } else {
        setDone(true);
      }
    } catch {
      setError('Network error submitting report.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="glass-modal" style={{ width: '100%', maxWidth: 420, padding: 24 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Flag size={18} style={{ color: 'var(--danger)' }} />
            <h2 className="font-display" style={{ fontSize: '1.5rem', margin: 0, fontWeight: 600 }}>
              Report {targetType}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="btn-glass btn-sm" style={{ padding: '0 10px' }} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {done ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="alert-success">
              Thank you — your report for <strong>{targetLabel}</strong> has been logged for review.
            </div>
            <button type="button" className="btn-ivory" onClick={() => { setDone(false); setDetails(''); onClose(); }}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ivory-muted)' }}>
              Reporting <strong style={{ color: 'var(--ivory-strong)' }}>{targetLabel}</strong>
            </p>
            {error && <div className="alert-error">{error}</div>}
            <select
              className="pill-select"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-label="Report reason"
            >
              {REPORT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
            <textarea
              className="glass-textarea"
              placeholder="Optional context to help us understand the issue..."
              value={details}
              maxLength={500}
              onChange={(e) => setDetails(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn-glass" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn-danger" disabled={busy}>
                {busy ? 'Sending...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
