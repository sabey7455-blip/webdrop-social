import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor configuration for wrapping the Webdrop Next.js app as an Android app.
 *
 * Since Webdrop uses dynamic Next.js API routes, SQLite, and server-side AES-256-GCM
 * encryption, set CAPACITOR_SERVER_URL to your deployed HTTPS URL (e.g. https://webdrop.example.com)
 * or http://10.0.2.2:3000 for the Android Emulator talking to a local dev server.
 */
const serverUrl = process.env.CAPACITOR_SERVER_URL || 'http://10.0.2.2:3000';

const config: CapacitorConfig = {
  appId: 'com.webdrop.social',
  appName: 'Webdrop',
  webDir: 'capacitor-shell',
  server: {
    url: serverUrl,
    cleartext: serverUrl.startsWith('http://')
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#1d050a'
  }
};

export default config;
