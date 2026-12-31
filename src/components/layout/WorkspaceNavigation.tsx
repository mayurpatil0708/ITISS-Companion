import React, { useLayoutEffect, useRef } from 'react';
import { NavLink, useLocation, useNavigationType } from 'react-router-dom';
import { House, Brain, RotateCcw, ChartNoAxesCombined } from 'lucide-react';
import { useApp } from '@/context/AppContext';

/** Restore navigation history within the current profile without modifying URLs or study data. */
export function WorkspaceScrollRestoration() {
  const { key } = useLocation();
  const navigationType = useNavigationType();
  const { profileId } = useApp();
  const positions = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const old = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    const id = profileId + ':' + key;
    const target = navigationType === 'POP' ? positions.current.get(id) ?? 0 : 0;
    let pending = target > 0;
    let observer: ResizeObserver | undefined;
    const restore = () => {
      window.scrollTo({ top: target, behavior: 'instant' });
      if (Math.abs(window.scrollY - target) < 2) { pending = false; observer?.disconnect(); }
    };
    restore();
    if (pending && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(restore);
      observer.observe(document.body);
    }
    const cancelRestore = () => { pending = false; observer?.disconnect(); };
    const timer = window.setTimeout(cancelRestore, 2000);
    const remember = () => { if (!pending) positions.current.set(id, window.scrollY); };
    window.addEventListener('scroll', remember, { passive: true });
    window.addEventListener('wheel', cancelRestore, { passive: true });
    window.addEventListener('touchstart', cancelRestore, { passive: true });
    window.addEventListener('keydown', cancelRestore);
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
      window.removeEventListener('scroll', remember);
      window.removeEventListener('wheel', cancelRestore);
      window.removeEventListener('touchstart', cancelRestore);
      window.removeEventListener('keydown', cancelRestore);
      if (positions.current.size > 100) positions.current.delete(positions.current.keys().next().value!);
      window.history.scrollRestoration = old;
    };
  }, [key, navigationType, profileId]);
  return null;
}

export function MobileStudyNavigation() {
  const { pathname } = useLocation();
  const { preferences } = useApp();
  if (/\/(quiz|results)\//.test(pathname)) return null;
  const segment = pathname.split('/')[1];
  const track = segment === 'cmce' || segment === 'ccee' ? segment : preferences.preferredTrack || 'ccee';
  const links = [
    { to: '/', name: 'Home', Icon: House },
    { to: '/' + track + '/practice', name: 'Practice', Icon: Brain },
    { to: '/' + track + '/revision', name: 'Revise', Icon: RotateCcw },
    { to: '/' + track + '/analytics', name: 'Progress', Icon: ChartNoAxesCombined },
  ];
  return <nav className="mobile-study-nav lg:hidden" aria-label="Quick study navigation">
    {links.map(({ to, name, Icon }) => <NavLink key={name} to={to} end className={({ isActive }) => isActive ? 'active' : ''}>
      <Icon size={20} aria-hidden="true" /><span>{name}</span>
    </NavLink>)}
  </nav>;
}
