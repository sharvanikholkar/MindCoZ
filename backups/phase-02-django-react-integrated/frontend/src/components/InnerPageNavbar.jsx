import React, { useState } from 'react';
import { Menu, X, UserRound } from 'lucide-react';
import { ROUTES, isModifiedEvent } from '../utils/routing';
import mindcozLogo from '../assets/logo2.jpeg';

const NAV_ITEMS = [
    { label: 'Dashboard', path: ROUTES.DASHBOARD },
    { label: 'Home', path: ROUTES.HOME },
    { label: 'About', path: ROUTES.ABOUT },
    { label: 'Features', path: ROUTES.FEATURES },
    { label: 'How It Works', path: ROUTES.HOW_IT_WORKS },
];

export default function InnerPageNavbar({ currentPath, onNavigate }) {
    const [menuOpen, setMenuOpen] = useState(false);

    const handleNavigation = (event, path) => {
        if (isModifiedEvent(event)) return;

        event.preventDefault();
        setMenuOpen(false);
        onNavigate?.(path);
    };

    const handleProfileNavigation = () => {
        setMenuOpen(false);
        onNavigate?.(ROUTES.PROFILE);
    };

    return (
        <header className="sticky top-0 z-50 w-full bg-[#0f2557] text-white shadow-md">

            <div className="relative flex min-h-[76px] w-full items-center justify-between px-5 md:px-8">

                {/* Logo - Left Side */}
                <a
                    href={ROUTES.HOME}
                    onClick={(e) => handleNavigation(e, ROUTES.HOME)}
                    className="flex shrink-0 items-center"
                >
                    <img
                        src={mindcozLogo}
                        alt="MindCoZ Logo"
                        className="h-12 w-auto object-contain"
                    />
                </a>

                {/* Navigation - Exact Center */}
                <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 lg:flex">
                    {NAV_ITEMS.map((item) => (
                        <a
                            key={item.path}
                            href={item.path}
                            onClick={(e) => handleNavigation(e, item.path)}
                            className={`whitespace-nowrap text-sm font-medium transition-colors duration-200 hover:text-sky-300 ${currentPath === item.path
                                    ? 'text-sky-300'
                                    : 'text-white'
                                }`}
                            aria-current={
                                currentPath === item.path ? 'page' : undefined
                            }
                        >
                            {item.label}
                        </a>
                    ))}
                </nav>

                {/* Profile - Desktop */}
                <div className="ml-auto hidden shrink-0 lg:flex lg:translate-x-2">
                    <button
                        type="button"
                        aria-label="Profile"
                        onClick={handleProfileNavigation}
                        aria-current={
                            currentPath === ROUTES.PROFILE ? 'page' : undefined
                        }
                        className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors hover:bg-white/10 ${currentPath === ROUTES.PROFILE
                                ? 'border-sky-300 bg-white/10 text-sky-300'
                                : 'border-white/40 text-white'
                            }`}
                    >
                        <UserRound size={21} />
                    </button>
                </div>

                {/* Mobile Menu Button */}
                <button
                    type="button"
                    className="ml-auto text-white lg:hidden"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
                    aria-expanded={menuOpen}
                >
                    {menuOpen ? <X size={26} /> : <Menu size={26} />}
                </button>
            </div>

            {/* Mobile Navigation */}
            {menuOpen && (
                <nav className="flex flex-col gap-4 border-t border-white/20 bg-[#0f2557] px-6 py-5 lg:hidden">

                    {NAV_ITEMS.map((item) => (
                        <a
                            key={item.path}
                            href={item.path}
                            onClick={(e) => handleNavigation(e, item.path)}
                            className={`text-sm font-medium transition-colors hover:text-sky-300 ${currentPath === item.path
                                    ? 'text-sky-300'
                                    : 'text-white'
                                }`}
                            aria-current={
                                currentPath === item.path ? 'page' : undefined
                            }
                        >
                            {item.label}
                        </a>
                    ))}

                    {/* Profile - Mobile */}
                    <button
                        type="button"
                        aria-label="Profile"
                        onClick={handleProfileNavigation}
                        aria-current={
                            currentPath === ROUTES.PROFILE ? 'page' : undefined
                        }
                        className={`flex w-fit items-center gap-2 transition-colors hover:text-sky-300 ${currentPath === ROUTES.PROFILE
                                ? 'text-sky-300'
                                : 'text-white'
                            }`}
                    >
                        <UserRound size={20} />
                        Profile
                    </button>
                </nav>
            )}
        </header>
    );
}