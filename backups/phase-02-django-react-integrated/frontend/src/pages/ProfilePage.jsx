import React, { useState } from 'react';
import {
    UserRound,
    Mail,
    AtSign,
    Pencil,
    Save,
    X,
    ShieldCheck,
    Camera,
    CheckCircle2,
} from 'lucide-react';

import bgWaveImage from '../assets/background12.jpeg';
import InnerPageNavbar from '../components/InnerPageNavbar';
import PublicFooter from '../components/PublicFooter';
import robotImage from '../assets/robotin2.png.png';

function getSavedProfile() {
    try {
        return JSON.parse(sessionStorage.getItem('mindcoz_profile')) || {};
    } catch {
        return {};
    }
}

export default function ProfilePage({ currentPath, onNavigate }) {
    const savedProfile = getSavedProfile();
    const username = sessionStorage.getItem('mindcoz_user') || '';

    const [profile, setProfile] = useState({
        name: savedProfile.name || '',
        email: savedProfile.email || '',
    });

    const [formData, setFormData] = useState({
        name: savedProfile.name || '',
        email: savedProfile.email || '',
    });

    const [isEditing, setIsEditing] = useState(false);
    const [message, setMessage] = useState('');

    const displayName = profile.name || username || 'Student';

    const initials = displayName
        .split(' ')
        .filter(Boolean)
        .map((word) => word[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

    const handleEdit = () => {
        setFormData({
            name: profile.name,
            email: profile.email,
        });
        setMessage('');
        setIsEditing(true);
    };

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleSave = (e) => {
        e.preventDefault();

        const updatedProfile = {
            name: formData.name.trim(),
            email: formData.email.trim(),
        };

        if (!updatedProfile.name || !updatedProfile.email) {
            setMessage('Please fill in all required fields.');
            return;
        }

        setProfile(updatedProfile);
        sessionStorage.setItem(
            'mindcoz_profile',
            JSON.stringify(updatedProfile)
        );

        setIsEditing(false);
        setMessage('Profile updated successfully!');
    };

    const handleCancel = () => {
        setFormData({
            name: profile.name,
            email: profile.email,
        });

        setIsEditing(false);
        setMessage('');
    };

    return (
        <div
            className="min-h-screen bg-cover bg-center bg-fixed"
            style={{ backgroundImage: `url(${bgWaveImage})` }}
        >
            <div className="min-h-screen bg-white/65">
                <InnerPageNavbar
                    currentPath={currentPath}
                    onNavigate={onNavigate}
                />

                <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">

                    {/* Page Heading */}
                    <div className="mb-8">
                        <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600">
                            MindCoZ Account
                        </p>

                        <h1 className="text-3xl font-bold text-slate-800 sm:text-4xl">
                            My Profile
                        </h1>

                        <p className="mt-2 text-slate-600">
                            Manage your personal information and account details.
                        </p>
                    </div>

                    {/* Profile Header */}
                    <section className="mb-7 overflow-hidden rounded-3xl border border-white/80 bg-gradient-to-br from-[#eaf2ff] via-[#f3efff] to-[#e8f5ff] p-6 shadow-xl sm:p-8">
                        <div className="flex flex-col items-center gap-5 sm:flex-row">

                            {/* Profile Information */}
                            <div className="flex min-w-0 flex-1 flex-col items-center gap-5 sm:flex-row">

                                {/* Avatar */}
                                <div className="relative shrink-0">
                                    <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-indigo-500 to-purple-500 text-3xl font-bold text-white shadow-lg">
                                        {initials || <UserRound size={42} />}
                                    </div>

                                    <div className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-cyan-500 text-white shadow">
                                        <Camera size={15} />
                                    </div>
                                </div>

                                {/* User Details */}
                                <div className="min-w-0 flex-1 text-center sm:text-left">
                                    <h2 className="break-words text-2xl font-bold text-slate-800">
                                        {displayName}
                                    </h2>

                                    <p className="mt-1 break-all text-slate-600">
                                        {profile.email || 'Email not available'}
                                    </p>

                                    <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/80 px-4 py-2 text-sm font-medium text-indigo-700">
                                        <ShieldCheck size={15} />
                                        MindCoZ Student Account
                                    </div>

                                    {!isEditing && (
                                        <button
                                            onClick={handleEdit}
                                            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-indigo-700"
                                        >
                                            <Pencil size={16} />
                                            Edit Profile
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Robot */}
                            <div className="flex shrink-0 items-center justify-center sm:w-[220px]">
                                <img
                                    src={robotImage}
                                    alt="MindCoZ Robot"
                                    className="h-40 w-40 object-contain sm:h-48 sm:w-48"
                                />
                            </div>

                        </div>
                    </section>

                    {/* Personal Information */}
                    <section className="rounded-3xl border border-white/80 bg-white/95 p-6 shadow-xl sm:p-8">

                        <div className="mb-7">
                            <h2 className="text-xl font-bold text-slate-800 sm:text-2xl">
                                Personal Information
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Your personal account details.
                            </p>
                        </div>

                        <form onSubmit={handleSave}>
                            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">

                                {/* Full Name */}
                                <div>
                                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                                        Full Name
                                    </label>

                                    <div className="relative">
                                        <UserRound
                                            size={18}
                                            className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-500"
                                        />

                                        <input
                                            type="text"
                                            name="name"
                                            value={isEditing ? formData.name : profile.name}
                                            onChange={handleChange}
                                            disabled={!isEditing}
                                            placeholder="Enter your full name"
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:opacity-80"
                                        />
                                    </div>
                                </div>

                                {/* Email */}
                                <div>
                                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                                        Email Address
                                    </label>

                                    <div className="relative">
                                        <Mail
                                            size={18}
                                            className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-500"
                                        />

                                        <input
                                            type="email"
                                            name="email"
                                            value={isEditing ? formData.email : profile.email}
                                            onChange={handleChange}
                                            disabled={!isEditing}
                                            placeholder="Enter your email"
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:opacity-80"
                                        />
                                    </div>
                                </div>

                                {/* Username */}
                                <div>
                                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                                        Username
                                    </label>

                                    <div className="relative">
                                        <AtSign
                                            size={18}
                                            className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-500"
                                        />

                                        <input
                                            type="text"
                                            value={username}
                                            disabled
                                            placeholder="Username"
                                            className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 py-3 pl-11 pr-4 text-slate-600"
                                        />
                                    </div>

                                    <p className="mt-1 text-xs text-slate-400">
                                        Username cannot be changed here.
                                    </p>
                                </div>

                                {/* Account Type */}
                                <div>
                                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                                        Account Type
                                    </label>

                                    <div className="relative">
                                        <ShieldCheck
                                            size={18}
                                            className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-500"
                                        />

                                        <input
                                            type="text"
                                            value="Student Account"
                                            disabled
                                            className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 py-3 pl-11 pr-4 text-slate-600"
                                        />
                                    </div>
                                </div>

                            </div>

                            {/* Feedback Message */}
                            {message && (
                                <div
                                    className={`mt-6 flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${message.includes('successfully')
                                            ? 'bg-green-50 text-green-700'
                                            : 'bg-red-50 text-red-600'
                                        }`}
                                >
                                    {message.includes('successfully') && (
                                        <CheckCircle2 size={18} />
                                    )}
                                    {message}
                                </div>
                            )}

                            {/* Save and Cancel Buttons */}
                            {isEditing && (
                                <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-6">

                                    <button
                                        type="button"
                                        onClick={handleCancel}
                                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 font-semibold text-slate-600 transition hover:bg-slate-50"
                                    >
                                        <X size={17} />
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-2.5 font-semibold text-white shadow-md transition hover:from-indigo-700 hover:to-purple-700"
                                    >
                                        <Save size={17} />
                                        Save Changes
                                    </button>

                                </div>
                            )}
                        </form>
                    </section>

                    {/* Privacy Note */}
                    <section className="mt-7 rounded-2xl border border-cyan-100 bg-gradient-to-r from-cyan-50 to-indigo-50 p-5">
                        <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-cyan-600 shadow-sm">
                                <ShieldCheck size={21} />
                            </div>

                            <div>
                                <h3 className="font-bold text-slate-800">
                                    Your Privacy Matters
                                </h3>

                                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                                    Your personal information is important. MindCoZ is designed
                                    to provide a supportive and private student wellbeing
                                    experience.
                                </p>
                            </div>
                        </div>
                    </section>

                </main>

                <PublicFooter variant="inner" />
            </div>
        </div>
    );
}