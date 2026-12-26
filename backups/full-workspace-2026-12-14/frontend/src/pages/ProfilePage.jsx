import React, { useEffect, useState } from 'react';
import { Database, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import bgWaveImage from '../assets/background13.jpeg';
import InnerPageNavbar from '../components/InnerPageNavbar';
import PublicFooter from '../components/PublicFooter';
import { deleteProfileData, getProfile } from '../services/api';
import { ROUTES } from '../utils/routing';
import robotImage from '../assets/robotin2.png.png';
import './ModulePages.css';

export default function ProfilePage({ currentPath, onNavigate }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    getProfile().then((result) => {
      if (ignore) return;
      if (result.success) {
        setProfile(result.profile);
      } else {
        setError(result.statusCode === 401
          ? 'Sign in to view your account details.'
          : result.error === 'NETWORK_ERROR'
            ? 'The Django backend is unavailable. Try again when it is running.'
            : 'Your profile could not be loaded.');
      }
      setLoading(false);
    });
    return () => { ignore = true; };
  }, []);

  const handleDeleteData = async () => {
    const confirmed = window.confirm(
      'Delete your stored chat, mood, expression, sensor, and pending robot-command data? Your account will remain active. This cannot be undone.',
    );
    if (!confirmed) return;

    setDeleting(true);
    setMessage('');
    setError('');
    const result = await deleteProfileData();
    setDeleting(false);
    if (!result.success) {
      setError(result.statusCode === 401
        ? 'Your session has expired. Sign in again to manage your data.'
        : result.error === 'NETWORK_ERROR'
          ? 'The Django backend is unavailable. Your data was not deleted.'
          : 'Your data could not be deleted.');
      return;
    }

    const deleted = Object.values(result.deleted || {}).reduce((sum, count) => sum + count, 0);
    setMessage(`Stored personal data deleted (${deleted} records). Your account remains active.`);
  };

  const student = profile?.student;
  const displayName = student?.display_name || student?.username || 'Student';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const inputClass = 'w-full rounded-xl border border-blue-300/20 bg-[#0c2855] py-3 px-4 text-white disabled:opacity-80';

  return (
    <div className="min-h-screen bg-cover bg-center bg-fixed" style={{ backgroundImage: `url(${bgWaveImage})` }}>
      <div className="min-h-screen bg-[#030b24]/80">
        <InnerPageNavbar currentPath={currentPath || ROUTES.PROFILE} onNavigate={onNavigate} />
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8">
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">MindCoZ Account</p>
            <h1 className="text-3xl font-bold text-white sm:text-4xl">My Profile</h1>
            <p className="mt-2 text-blue-200">Account and linked-device information from your authenticated session.</p>
          </div>

          {loading ? (
            <section className="rounded-3xl border border-blue-300/20 bg-[#081b43]/95 p-6 text-blue-100" role="status">
              Loading your account…
            </section>
          ) : error && !profile ? (
            <section className="rounded-3xl border border-red-300/20 bg-[#081b43]/95 p-6 text-red-200" role="alert">
              <p>{error}</p>
              {error.includes('Sign in') && (
                <button
                  type="button"
                  className="mt-4 rounded-xl bg-indigo-600 px-5 py-2 font-semibold text-white"
                  onClick={() => onNavigate?.(ROUTES.LOGIN)}
                >
                  Go to Login
                </button>
              )}
            </section>
          ) : (
            <>
              <section className="mb-7 overflow-hidden rounded-3xl border border-blue-300/20 bg-gradient-to-br from-[#0b2555]/95 via-[#101d4b]/95 to-[#17245c]/95 p-6 shadow-xl sm:p-8">
                <div className="flex flex-col items-center gap-5 sm:flex-row">
                  <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full border-4 border-blue-200/30 bg-gradient-to-br from-indigo-500 to-purple-600 text-3xl font-bold text-white">
                    {initials || <UserRound size={42} />}
                  </div>
                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <h2 className="break-words text-2xl font-bold text-white">{displayName}</h2>
                    <p className="mt-1 break-all text-blue-200">@{student?.username || '—'}</p>
                    <span className="mt-3 inline-flex items-center gap-2 rounded-full border border-indigo-300/20 bg-indigo-400/10 px-4 py-2 text-sm font-medium text-cyan-200">
                      <ShieldCheck size={15} /> Authenticated student account
                    </span>
                  </div>
                  <img src={robotImage} alt="MindCoZ Robot" className="h-36 w-36 object-contain sm:h-44 sm:w-44" />
                </div>
              </section>

              <section className="rounded-3xl border border-blue-300/20 bg-[#081b43]/95 p-6 shadow-xl sm:p-8">
                <h2 className="text-xl font-bold text-white sm:text-2xl">Account details</h2>
                <p className="mt-1 text-sm text-blue-300">Read-only information supplied by the backend.</p>
                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                  <label className="block text-sm font-semibold text-blue-100">
                    Display name
                    <input className={`${inputClass} mt-2`} value={student?.display_name || 'Not set'} disabled readOnly />
                  </label>
                  <label className="block text-sm font-semibold text-blue-100">
                    Username
                    <input className={`${inputClass} mt-2`} value={student?.username || ''} disabled readOnly />
                  </label>
                </div>
              </section>

              <section className="mt-7 rounded-3xl border border-blue-300/20 bg-[#081b43]/95 p-6 shadow-xl sm:p-8">
                <div className="flex items-center gap-3">
                  <Database className="text-cyan-300" size={22} />
                  <div>
                    <h2 className="text-xl font-bold text-white">Linked devices</h2>
                    <p className="text-sm text-blue-300">Device identifiers are informational and are not authentication tokens.</p>
                  </div>
                </div>
                {profile.linked_devices?.length ? (
                  <ul className="mt-5 space-y-3">
                    {profile.linked_devices.map((device) => (
                      <li key={device.device_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-300/15 bg-[#0c2855] px-4 py-3 text-blue-100">
                        <span>Device {device.device_id}</span>
                        <span className={`status-badge ${device.active ? '' : 'pending'}`}>{device.active ? 'Active' : 'Inactive'}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-5 text-blue-200">No linked devices.</p>}
              </section>

              <section className="mt-7 rounded-2xl border border-red-300/20 bg-red-950/30 p-5">
                <h2 className="font-bold text-white">Delete stored personal data</h2>
                <p className="mt-1 text-sm leading-relaxed text-blue-100">
                  Deletes your chat, mood, expression, sensor, and pending robot-command records. Your account and linked device remain. Safety-event records are retained in anonymized form.
                </p>
                {error && <p className="mt-4 text-sm text-red-200" role="alert">{error}</p>}
                {message && <p className="mt-4 text-sm text-green-200" role="status">{message}</p>}
                <button
                  type="button"
                  onClick={handleDeleteData}
                  disabled={deleting}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl border border-red-300/30 bg-red-500/15 px-5 py-2.5 font-semibold text-red-100 transition hover:bg-red-500/25 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Trash2 size={17} /> {deleting ? 'Deleting…' : 'Delete my stored data'}
                </button>
              </section>
            </>
          )}
        </main>
        <div className="bg-[#030b24] [&_footer]:!bg-[#030b24] [&_footer]:!text-white [&_footer_*]:!text-white">
          <PublicFooter variant="inner" />
        </div>
      </div>
    </div>
  );
}
