import React from 'react';
import ReactDOM from 'react-dom/client';
import { AuthProvider, useAuth } from '@/src/lib/auth';
import { AuthScreen } from '@/src/components/AuthScreen';
import { AltitudeDrive } from '@/src/components/AltitudeDrive';

function DriveApp() {
  const { user, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        background: '#f3f7fb',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <div style={{
          width: '48px',
          height: '48px',
          borderRadius: '12px',
          background: 'linear-gradient(135deg, #4285f4, #34a853)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'pulse 1.5s ease-in-out infinite',
        }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
          </svg>
        </div>
        <style>{`@keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.7;transform:scale(0.95)} }`}</style>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        title="altitude Drive"
        subtitle="Sign in with your altitude email to access your Drive."
      />
    );
  }

  const navLinks = [
    { label: 'Meet', url: 'http://localhost:3000', color: '#00e5f2' },
    { label: 'Mail', url: 'http://localhost:3001', color: '#00e5f2' },
    { label: 'Forms', url: 'http://localhost:3003', color: '#00e5f2' },
  ];

  return (
    <div style={{ minHeight: '100vh', background: '#f3f7fb', fontFamily: 'system-ui, sans-serif' }}>
      {/* Dark header */}
      <header style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'linear-gradient(135deg, #0c1a2a, #0f2638)', padding: '0 16px', height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'linear-gradient(135deg, #00a8b5, #008894)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" /></svg>
          </div>
          <span style={{ fontSize: '0.9rem', fontWeight: 800, color: 'white', letterSpacing: '-0.02em' }}>altitude</span>
          <span style={{ fontSize: '0.65rem', fontWeight: 600, color: 'rgba(255,255,255,0.4)', borderLeft: '1px solid rgba(255,255,255,0.1)', paddingLeft: '10px', marginLeft: '2px' }}>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline', marginRight: '4px' }}><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></svg>
            Drive
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {navLinks.map((link) => (
            <a
              key={link.label}
              href={link.url}
              style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '8px', fontSize: '0.72rem', fontWeight: 600, color: 'rgba(255,255,255,0.5)', textDecoration: 'none', transition: 'all 0.2s', background: 'transparent' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = link.color; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.5)'; }}
            >
              {link.label}
            </a>
          ))}
          <div style={{ marginLeft: '8px', padding: '5px 10px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', fontSize: '0.7rem', fontWeight: 600, color: 'rgba(255,255,255,0.5)' }}>
            {user.email}
          </div>
        </div>
      </header>

      {/* Main Drive content */}
      <div style={{ padding: '24px 32px' }}>
        <AltitudeDrive />
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <DriveApp />
    </AuthProvider>
  </React.StrictMode>
);
