import React from 'react';

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="home-template gh-viewport min-h-screen">
      {children}
    </div>
  );
}
