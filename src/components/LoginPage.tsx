import { BellRing, Coins, ExternalLink, Moon, ShieldCheck, Ship, Sun } from 'lucide-react';
import type { CurrencyCode } from '../types/exim';
import type { AuthUiState } from '../hooks/useEximStore';
import type { KursMetaState } from './RatesView';
import { formatNumber } from '../lib/format';

interface LoginPageProps {
  authUi: AuthUiState;
  ndpbmRates: Record<CurrencyCode, number>;
  kursMeta: KursMetaState;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSignIn: () => Promise<unknown>;
}

export function LoginPage({
  authUi,
  ndpbmRates,
  kursMeta,
  theme,
  onToggleTheme,
  onSignIn,
}: LoginPageProps) {
  return (
    <div className="login-shell">
      <button
        type="button"
        id="btn-theme-toggle-login"
        className="btn btn-secondary btn-sm theme-toggle-btn login-theme-btn"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Ganti ke Light Mode' : 'Ganti ke Night Mode'}
        title={theme === 'dark' ? 'Ganti ke Light Mode' : 'Ganti ke Night Mode'}
      >
        {theme === 'dark' ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
        <span>{theme === 'dark' ? 'Light Mode' : 'Night Mode'}</span>
      </button>

      <div className="login-card">
        {/* Left brand showcase */}
        <div className="login-brand-panel">
          <div>
            <div className="row-gap" style={{ gap: 12, marginBottom: 24 }}>
              <div className="sidebar-brand-mark" style={{ width: 42, height: 42 }}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
                  <path d="M4 17l8 4 8-4M4 12l8 4 8-4M12 3L4 7l8 4 8-4-8-4z" stroke="#2dd4bf" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div>
                <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#f1f5f9', letterSpacing: '-0.02em' }}>
                  Pabean Hub
                </div>
                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                  Workspace Operasional Impor
                </div>
              </div>
            </div>

            <h1 style={{ fontSize: '1.65rem', fontWeight: 700, color: '#f1f5f9', lineHeight: 1.25, letterSpacing: '-0.025em', marginBottom: 12 }}>
              Kelola project impor dari persiapan dokumen hingga SPPB &amp; Closing.
            </h1>
            <p style={{ fontSize: '0.88rem', color: '#b4c5db', lineHeight: 1.6, marginBottom: 24 }}>
              Dibuat khusus untuk alur kerja langsung importir — tanpa PPJK — mencakup{' '}
              <strong style={{ color: '#f1f5f9' }}>PT. Artha Adipersada</strong>,{' '}
              <strong style={{ color: '#f1f5f9' }}>PT. Agro Mandiri Abadi</strong>, dan{' '}
              <strong style={{ color: '#f1f5f9' }}>CV. Sarana Inti Maju</strong>.
            </p>

            <div className="login-feature-list">
              <div className="login-feature-item">
                <span className="login-feature-icon" aria-hidden="true">
                  <Ship size={15} />
                </span>
                <div>
                  <div className="login-feature-title">Alur BC 2.3 → BC 2.5 → SPPB &amp; BC 2.0</div>
                  <div className="login-feature-desc">Checklist otomatis, syarat Invoice Interchange, kode billing BC 2.5, &amp; penjaluran SPPB/SPJK/SPJM.</div>
                </div>
              </div>
              <div className="login-feature-item">
                <span className="login-feature-icon" aria-hidden="true">
                  <BellRing size={15} />
                </span>
                <div>
                  <div className="login-feature-title">Reminder Dokumen, Closing &amp; ETA Kapal</div>
                  <div className="login-feature-desc">Peringatan dini untuk dokumen wajib yang kurang, batas target, dan jadwal kedatangan kapal.</div>
                </div>
              </div>
              <div className="login-feature-item">
                <span className="login-feature-icon" aria-hidden="true">
                  <Coins size={15} />
                </span>
                <div>
                  <div className="login-feature-title">Kurs Pajak (NDPBM) Kemenkeu Otomatis</div>
                  <div className="login-feature-desc">Selalu sinkron live dari fiskal.kemenkeu.go.id tanpa pengisian manual.</div>
                </div>
              </div>
            </div>
          </div>

          <div className="login-kurs-strip">
            <div className="row-gap" style={{ gap: 8 }}>
              <span className="kurs-live-dot" aria-hidden="true" />
              <span style={{ fontSize: '0.73rem', color: '#cbd5e1' }}>
                Kurs Pajak USD Live {kursMeta.kmkNumber ? `• ${kursMeta.kmkNumber}` : ''}
              </span>
            </div>
            <span className="mono" style={{ fontSize: '0.88rem', fontWeight: 700, color: '#5eead4' }}>
              Rp {formatNumber(ndpbmRates.USD, ndpbmRates.USD % 1 === 0 ? 0 : 2)}
            </span>
          </div>
        </div>

        {/* Right sign-in panel */}
        <div className="login-form-panel">
          <div style={{ width: '100%', maxWidth: 360 }} className="stack-md">
            <div>
              <span className="badge badge-teal" style={{ marginBottom: 12 }}>
                <ShieldCheck size={12} aria-hidden="true" />
                Akses Pribadi Terlindungi
              </span>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 6 }}>
                Masuk ke Akun Anda
              </h2>
              <p className="text-sm text-secondary" style={{ lineHeight: 1.55 }}>
                Masuk dengan akun Google untuk membuka dan menyimpan seluruh data project impor secara aman di cloud.
              </p>
            </div>

            <button
              id="btn-login-google"
              type="button"
              className="btn login-google-btn"
              onClick={() => void onSignIn()}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>Masuk dengan Google</span>
            </button>

            {authUi.needsBrowserFallback && (
              <div className="notice notice-amber">
                <div className="stack-sm" style={{ gap: 8, width: '100%' }}>
                  <span className="text-xs">
                    Popup login dibatasi di frame ini. Buka aplikasi di tab browser baru untuk menyelesaikan login Google.
                  </span>
                  <a
                    href={authUi.standaloneUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                    style={{ alignSelf: 'flex-start' }}
                  >
                    <ExternalLink size={13} aria-hidden="true" />
                    Open in Browser to Sign In
                  </a>
                </div>
              </div>
            )}

            <div className="divider-line" style={{ margin: '6px 0' }} />

            <div className="login-companies">
              <div className="text-xs text-muted" style={{ marginBottom: 8 }}>
                Perusahaan Importir Terdaftar
              </div>
              <div className="row-gap" style={{ gap: 6 }}>
                <span className="badge badge-slate mono">AA • BC 2.3 / 2.5</span>
                <span className="badge badge-slate mono">AMA • BC 2.0</span>
                <span className="badge badge-slate mono">SIM • BC 2.0</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
