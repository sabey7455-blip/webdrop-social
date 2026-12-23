'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { Camera, Check, Copy, Download, QrCode, Search, Upload } from 'lucide-react';
import { AdminBadge } from '@/components/AdminBadge';
import { AppShell, ClientUser } from '@/components/AppShell';
import { Avatar } from '@/components/Avatar';
import { getCountryFlag, getCountryName } from '@/lib/constants';

function extractUsernameFromQr(payload: string): string | null {
  const trimmed = payload.trim();
  // Match webdrop:/u/<username> or http(s)://.../u/<username>
  const match = trimmed.match(/\/u\/([a-z0-9_]{3,24})/i);
  if (match?.[1]) return match[1].toLowerCase();
  const clean = trimmed.replace(/^@/, '').toLowerCase();
  if (/^[a-z0-9_]{3,24}$/.test(clean)) return clean;
  return null;
}

function QrInner({ user }: { user: ClientUser }) {
  const router = useRouter();
  const [tab, setTab] = useState<'my' | 'scan'>('my');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  // Scanner state
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [manualUser, setManualUser] = useState('');

  const profileUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/u/${user.username}`
    : `https://webdrop.local/u/${user.username}`;

  useEffect(() => {
    QRCode.toDataURL(profileUrl, {
      width: 360,
      margin: 2,
      color: { dark: '#320912', light: '#fcf3e8' }
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [profileUrl]);

  function stopCamera() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }

  useEffect(() => {
    return () => stopCamera();
  }, []);

  async function startCamera() {
    setScanError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setScanning(true);
      const tick = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(img.data, img.width, img.height);
            if (code?.data) {
              const target = extractUsernameFromQr(code.data);
              if (target) {
                stopCamera();
                router.push(`/u/${target}`);
                return;
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setScanError('Camera access was blocked or unavailable. You can upload a QR image or enter a @username below.');
    }
  }

  async function scanImageFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, img.width, img.height);
      const code = jsQR(data.data, data.width, data.height);
      const target = code?.data ? extractUsernameFromQr(code.data) : null;
      if (target) {
        router.push(`/u/${target}`);
      } else {
        setScanError('No valid Webdrop QR code was detected in that image.');
      }
    };
    img.src = URL.createObjectURL(file);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  function downloadQr() {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `webdrop-${user.username}-qr.png`;
    a.click();
  }

  return (
    <div style={{ maxWidth: 520, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel" style={{ padding: '18px 22px', textAlign: 'center' }}>
        <h1 className="font-display" style={{ fontSize: '2.1rem', margin: 0, fontWeight: 600 }}>QR Connect</h1>
        <p className="serif-subtitle" style={{ margin: '4px 0 14px', fontSize: '1rem' }}>
          Scan to jump straight to any profile
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button
            type="button"
            className={tab === 'my' ? 'btn-ivory btn-sm' : 'btn-glass btn-sm'}
            onClick={() => { stopCamera(); setTab('my'); }}
          >
            <QrCode size={15} />
            <span>My QR Card</span>
          </button>
          <button
            type="button"
            className={tab === 'scan' ? 'btn-ivory btn-sm' : 'btn-glass btn-sm'}
            onClick={() => setTab('scan')}
          >
            <Camera size={15} />
            <span>Scan QR</span>
          </button>
        </div>
      </div>

      {tab === 'my' ? (
        <div className="glass-card" style={{ padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <Avatar src={user.avatarUrl} name={user.displayName} size={68} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span className="font-display" style={{ fontSize: '1.65rem', fontWeight: 600 }}>{user.displayName}</span>
              {user.role === 'admin' && <AdminBadge size="md" />}
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--champagne)' }}>
              @{user.username} · {getCountryFlag(user.country)} {getCountryName(user.country)}
            </div>
          </div>

          <div
            style={{
              padding: 16,
              borderRadius: 22,
              background: '#fcf3e8',
              boxShadow: '0 14px 40px rgba(0,0,0,0.45)'
            }}
          >
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrDataUrl} alt="Your Webdrop QR Code" style={{ width: 220, height: 220, display: 'block', borderRadius: 10 }} />
            ) : (
              <div style={{ width: 220, height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#320912' }}>
                Generating…
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, width: '100%' }}>
            <button type="button" className="btn-ivory" style={{ flex: 1 }} onClick={downloadQr}>
              <Download size={16} />
              <span>Save PNG</span>
            </button>
            <button type="button" className="btn-glass" style={{ flex: 1 }} onClick={() => void copyLink()}>
              {copied ? <Check size={16} /> : <Copy size={16} />}
              <span>{copied ? 'Copied' : 'Copy Link'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="glass-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {scanError && <div className="alert-error">{scanError}</div>}

          <div
            style={{
              aspectRatio: '1 / 1',
              borderRadius: 18,
              overflow: 'hidden',
              background: 'rgba(18,3,7,0.75)',
              border: '1px solid var(--glass-border)',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', display: scanning ? 'block' : 'none' }} />
            <canvas ref={canvasRef} hidden />
            {!scanning && (
              <div style={{ textAlign: 'center', padding: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                <Camera size={36} style={{ color: 'var(--champagne)' }} />
                <button type="button" className="btn-ivory" onClick={() => void startCamera()}>
                  Start Camera Scanner
                </button>
              </div>
            )}
            {scanning && (
              <button
                type="button"
                className="btn-glass btn-sm"
                style={{ position: 'absolute', bottom: 12 }}
                onClick={stopCamera}
              >
                Stop Camera
              </button>
            )}
          </div>

          <label className="btn-glass" style={{ cursor: 'pointer', width: '100%' }}>
            <Upload size={15} />
            <span>Upload a QR Image</span>
            <input type="file" accept="image/*" hidden onChange={(e) => void scanImageFile(e)} />
          </label>

          <div className="divider-ornament"><span>or open by username</span></div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const target = extractUsernameFromQr(manualUser);
              if (target) router.push(`/u/${target}`);
              else setScanError('Enter a valid username (3-24 lowercase letters, numbers, or _).');
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <div className="pill-input-wrap" style={{ flex: 1 }}>
              <span className="pill-icon"><Search size={15} /></span>
              <input
                type="text"
                className="pill-input has-left"
                placeholder="@username"
                value={manualUser}
                onChange={(e) => setManualUser(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-ivory" style={{ padding: '0 20px' }}>Open</button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function QrPage() {
  return <AppShell>{({ user }) => <QrInner user={user} />}</AppShell>;
}
