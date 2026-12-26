import React, { useEffect, useState } from 'react';
import { Mail, MapPin, ShieldCheck } from 'lucide-react';
import { ROUTES, isModifiedEvent } from '../utils/routing';
import mindcozLogo from '../assets/mindcoz-logo-transparent.png2.jpeg';

export default function PublicFooter({ onNavigate, variant }) {
  const isInner = variant === 'inner';
  const [footerAuthenticated, setFooterAuthenticated] = useState(Boolean(sessionStorage.getItem('mindcoz_user')));

  useEffect(() => {
    let ignore = false;
    fetch('/api/history', {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    }).then((response) => {
      if (!ignore) setFooterAuthenticated(response.ok);
    }).catch(() => {
      if (!ignore) setFooterAuthenticated(false);
    });

    return () => {
      ignore = true;
    };
  }, [onNavigate]);

  const handleRouteClick = (event, path) => {
    if (isModifiedEvent(event)) return;
    event.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    }
  };

  const handleContactClick = (event) => {
    if (isModifiedEvent(event)) return;
    event.preventDefault();
    const contactEl = document.getElementById('contact-us');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <footer
      className={
        isInner
          ? 'mt-10 w-full bg-white text-[#0f2557] shadow-[0_-4px_20px_rgba(15,37,87,0.08)]'
          : 'landing-footer'
      }
    >
      <div
        className={
          isInner
            ? 'mx-auto w-full max-w-7xl px-5 py-10 sm:px-8 lg:px-10'
            : 'landing-container landing-footer-inner'
        }
      >
        <div
          className={
            isInner
              ? 'grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4'
              : 'landing-footer-grid'
          }
        >
          <div className={isInner ? 'space-y-4' : 'landing-footer-brand'}>
            <a
              href={ROUTES.HOME}
              className={isInner ? 'inline-block' : 'landing-brand'}
              onClick={(e) => handleRouteClick(e, ROUTES.HOME)}
            >
              <img
                src={mindcozLogo}
                alt="MindCoZ Logo"
                className={
                  isInner
                    ? 'h-9 w-auto object-contain'
                    : 'landing-footer-logo'
                }
              />
            </a>

            <p
              className={
                isInner
                  ? 'max-w-sm text-sm leading-7 text-[#475569]'
                  : 'landing-footer-tagline'
              }
            >
              Your calm emotional wellbeing companion—combining empathetic Gemini AI guidance with
              real-time physiological awareness for everyday student life.
            </p>
          </div>

          <div className={isInner ? 'space-y-4' : 'landing-footer-col'}>
            <h4
              className={
                isInner
                  ? 'text-base font-bold text-[#0f2557]'
                  : 'landing-footer-heading'
              }
            >
              Quick Links
            </h4>
            <ul
              className={
                isInner
                  ? 'space-y-3 text-sm text-[#475569]'
                  : 'landing-footer-list'
              }
            >
              <li>
                <a href={ROUTES.HOME} onClick={(e) => handleRouteClick(e, ROUTES.HOME)}
                  className={isInner ? 'transition hover:text-[#2563eb]' : ''}>
                  Home
                </a>
              </li>
              <li>
                <a href={ROUTES.ABOUT} onClick={(e) => handleRouteClick(e, ROUTES.ABOUT)}
                  className={isInner ? 'transition hover:text-[#2563eb]' : ''}>
                  About Us
                </a>
              </li>
              <li>
                <a href={ROUTES.FEATURES} onClick={(e) => handleRouteClick(e, ROUTES.FEATURES)}
                  className={isInner ? 'transition hover:text-[#2563eb]' : ''}>
                  Features
                </a>
              </li>
              <li>
                <a
                  href={ROUTES.HOW_IT_WORKS}
                  onClick={(e) => handleRouteClick(e, ROUTES.HOW_IT_WORKS)}
                  className={isInner ? 'transition hover:text-[#2563eb]' : ''}
                >
                  How It Works
                </a>
              </li>
              <li>
                <a href="#contact-us" onClick={handleContactClick}
                  className={isInner ? 'transition hover:text-[#2563eb]' : ''}>
                  Contact Us
                </a>
              </li>
            </ul>
          </div>

          <div className={isInner ? 'space-y-4' : 'landing-footer-col'}>
            <h4
              className={
                isInner
                  ? 'text-base font-bold text-[#0f2557]'
                  : 'landing-footer-heading'
              }
            >
              Account Links
            </h4>
            <ul
              className={
                isInner
                  ? 'space-y-3 text-sm text-[#475569]'
                  : 'landing-footer-list'
              }
            >
              <li>
                <a
                  href={footerAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN}
                  onClick={(e) => handleRouteClick(e, footerAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN)}
                  className={isInner ? 'transition hover:text-[#2563eb]' : ''}
                >
                  {footerAuthenticated ? 'Dashboard' : 'Login'}
                </a>
              </li>
              <li>
                <a href={ROUTES.REGISTER} onClick={(e) => handleRouteClick(e, ROUTES.REGISTER)}
                  className={isInner ? 'transition hover:text-[#2563eb]' : ''}>
                  Get Started
                </a>
              </li>
            </ul>
          </div>

          <div
            className={
              isInner
                ? 'space-y-4'
                : 'landing-footer-col landing-footer-contact'
            }
            id="contact-us"
          >
            <h4
              className={
                isInner
                  ? 'text-base font-bold text-[#0f2557]'
                  : 'landing-footer-heading'
              }
            >
              Contact Us
            </h4>

            <div
              className={
                isInner
                  ? 'space-y-4 text-sm text-[#475569]'
                  : 'landing-contact-card'
              }
            >
              <a
                href="mailto:support@mindcoz.app"
                className={
                  isInner
                    ? 'flex items-center gap-2 transition hover:text-[#2563eb]'
                    : 'landing-contact-item'
                }
              >
                <Mail size={15} />
                <span>support@mindcoz.app</span>
              </a>

              <div
                className={
                  isInner
                    ? 'flex items-start gap-2'
                    : 'landing-contact-item'
                }
              >
                <MapPin size={15} />
                <span>Student Wellbeing &amp; Campus Support Hub</span>
              </div>
            </div>
          </div>
        </div>

        <div
          className={
            isInner
              ? 'mt-9 flex flex-col gap-4 border-t border-slate-200 pt-6 text-xs text-[#475569] sm:flex-row sm:items-center sm:justify-between'
              : 'landing-footer-bottom'
          }
        >
          <p
            className={
              isInner
                ? 'flex max-w-3xl items-start gap-2 leading-6'
                : 'landing-disclaimer'
            }
          >
            <ShieldCheck size={15} className="mt-1 shrink-0" />
            <span>
              <strong>Non-Medical Disclaimer:</strong> MindCoZ is an AI student-support companion
              for informational and wellbeing guidance only. It does not provide medical advice,
              clinical diagnosis, or therapy.
            </span>
          </p>

          <span
            className={
              isInner
                ? 'shrink-0 text-[#64748b]'
                : 'landing-copyright'
            }
          >
            © 2026 MindCoZ. All rights reserved.
          </span>
        </div>
      </div>
    </footer>
  );
}