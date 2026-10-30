'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';

interface SidebarProps {
  userRole?: string;
  userName?: string;
  userEmail?: string;
}

export function Sidebar({
  userRole = 'free',
}: SidebarProps) {
  const pathname = usePathname();

  const navItems = [
    {
      id: 'hub',
      href: '/dashboard',
      label: 'لوحة التحكم',
      icon: '📊',
    },
    {
      id: 'profile',
      href: '/measurements',
      label: 'الملف الطبي',
      icon: '📁',
    },
    {
      id: 'diet-plan',
      href: '/diet-plan',
      label: 'خطة التغذية (Diet Plans)',
      icon: '🥗',
    },
    {
      id: 'ai-consult',
      href: '/ai-consult',
      label: 'المساعد الذكي (AI)',
      icon: '🤖',
    },
    {
      id: 'packages',
      href: '/packages',
      label: 'الاشتراكات',
      icon: '🩺',
    },
    {
      id: 'products',
      href: '/products',
      label: 'الكتب و المنتجات',
      icon: '📚',
    },
    {
      id: 'topics',
      href: '/topics',
      label: 'الموضوعات الطبية',
      icon: '📖',
    },
    {
      id: 'contact',
      href: '/contact',
      label: 'تواصل معنا',
      icon: '🎧',
    },
  ];

  const handleSignOut = async () => {
    await signOut({ callbackUrl: '/' });
  };

  return (
    <aside className="gh-portal-sidebar">
      <nav className="gh-portal-nav" aria-label="Portal Sections">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`gh-nav-item ${isActive ? 'active' : ''}`}
              style={{ textDecoration: 'none' }}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Member Status Badge in Sidebar */}
      <div className="gh-portal-status-card">
        <div className="status-indicator active"></div>
        <div className="status-details">
          <div className="status-label">حالة الاشتراك</div>
          <div className="status-value">
            {userRole === 'paid' ? 'باقة الرعاية الشاملة 🌟' : 'عضوية معتمدة'}
          </div>
        </div>
        <Link href="/measurements" className="status-action-link" title="إعدادات الحساب">
          ⚙️
        </Link>
      </div>

      {/* Portal Sidebar Signout Button */}
      <button
        type="button"
        onClick={handleSignOut}
        className="gh-portal-sidebar-signout"
        title="تسجيل الخروج"
      >
        <svg
          className="signout-icon"
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
          <polyline points="16 17 21 12 16 7"></polyline>
          <line x1="21" y1="12" x2="9" y2="12"></line>
        </svg>
        <span className="signout-text">خروج</span>
      </button>
    </aside>
  );
}
