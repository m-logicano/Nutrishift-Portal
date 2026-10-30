'use client';

import { useEffect } from 'react';

export function AdminBodyClass() {
  useEffect(() => {
    document.documentElement.classList.add('is-admin');
    document.body.classList.add('is-admin');

    return () => {
      document.documentElement.classList.remove('is-admin');
      document.body.classList.remove('is-admin');
    };
  }, []);

  return null;
}
