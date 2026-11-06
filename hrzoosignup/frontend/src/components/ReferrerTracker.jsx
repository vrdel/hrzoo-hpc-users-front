import { useEffect } from 'react';
import { useLocation } from 'react-router';

// Track committed navigation, including client-side route changes.
export default function ReferrerTracker() {
  const { pathname } = useLocation()
  useEffect(() => {
    let paths = []
    try {
      const stored = JSON.parse(localStorage.getItem('referrer'))
      if (Array.isArray(stored)) paths = stored.filter(path => typeof path === 'string')
    } catch {
      // A stale or malformed value must not prevent the application from loading.
    }
    if (paths[paths.length - 1] === pathname) return
    localStorage.setItem('referrer', JSON.stringify([...paths, pathname].slice(-3)))
  }, [pathname])
  return null
}
