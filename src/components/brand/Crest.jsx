import { useId } from 'react'

/**
 * Familienwappen: Schild mit doppelter Goldkante, darin drei stilisierte
 * Figuren unter einem Bogen – die Familie unter einem Dach.
 */
export default function Crest({ size = 40, className }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 100 110" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F3E3BC" />
          <stop offset="55%" stopColor="#D2B06A" />
          <stop offset="100%" stopColor="#9C7A3C" />
        </linearGradient>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2A251C" />
          <stop offset="100%" stopColor="#14120E" />
        </linearGradient>
      </defs>
      {/* Schild */}
      <path d="M50 4 L90 16 V52 C90 78 72 96 50 106 C28 96 10 78 10 52 V16 Z" fill={`url(#f${id})`} stroke={`url(#g${id})`} strokeWidth="4" strokeLinejoin="round" />
      <path d="M50 13 L82 22.5 V52 C82 73 67.5 88 50 96.5 C32.5 88 18 73 18 52 V22.5 Z" fill="none" stroke={`url(#g${id})`} strokeWidth="1.6" strokeLinejoin="round" opacity=".8" />
      <g fill="none" stroke={`url(#g${id})`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {/* Bogen / Dach */}
        <path d="M30 50 Q50 28 70 50" />
        <circle cx="50" cy="26" r="2.6" fill={`url(#g${id})`} stroke="none" />
        {/* mittlere Figur */}
        <circle cx="50" cy="52" r="5" />
        <path d="M41 74 Q41 62 50 62 Q59 62 59 74" />
        {/* linke Figur */}
        <circle cx="35" cy="60" r="4" />
        <path d="M28 78 Q28 68 35 68 Q42 68 42 78" />
        {/* rechte Figur */}
        <circle cx="65" cy="60" r="4" />
        <path d="M58 78 Q58 68 65 68 Q72 68 72 78" />
      </g>
    </svg>
  )
}
