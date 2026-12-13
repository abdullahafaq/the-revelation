/** The ornaments every mushaf page draws through <use> and url(#…), defined once for the whole book. */
export function MushafOrnaments() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        {/* Ornamental frame band: small navy eight-pointed stars alternating with gold dots. */}
        <pattern id="mushaf-band-pattern" width="12" height="12" patternUnits="userSpaceOnUse">
          <path
            d="M4.5 1.4 5.3 3.2 7.1 2.4 6.3 4.2 8.1 5 6.3 5.8 7.1 7.6 5.3 6.8 4.5 8.6 3.7 6.8 1.9 7.6 2.7 5.8 0.9 5 2.7 4.2 1.9 2.4 3.7 3.2Z"
            fill="var(--mushaf-line)"
            fillOpacity="0.72"
          />
          <circle cx="4.5" cy="5" r="0.9" fill="var(--mushaf-ornament-gold)" />
          <circle cx="10.2" cy="10.2" r="1.25" fill="var(--mushaf-ornament-gold-deep)" />
          <circle cx="10.2" cy="2.2" r="0.85" fill="var(--mushaf-ornament-gold)" />
        </pattern>

        {/* Surah header band lattice: fine diagonal navy crosshatch at low opacity. */}
        <pattern id="mushaf-cartouche-lattice" width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M0 0 8 8M8 0 0 8" stroke="var(--mushaf-line-soft)" strokeWidth="0.65" fill="none" />
          <circle cx="4" cy="4" r="0.7" fill="var(--mushaf-ornament-gold)" fillOpacity="0.6" />
        </pattern>

        {/* Round corner & cartouche-end star medallion: ivory disc, navy ring & star, gold centre. */}
        <symbol id="mushaf-corner-medallion" viewBox="0 0 24 24">
          <circle
            cx="12"
            cy="12"
            r="10.8"
            fill="var(--mushaf-paper)"
            stroke="var(--mushaf-line)"
            strokeWidth="1.2"
          />
          <circle
            cx="12"
            cy="12"
            r="8.4"
            fill="var(--mushaf-gold-tint)"
            stroke="var(--mushaf-ornament-gold-deep)"
            strokeWidth="0.6"
          />
          <path
            d="M12 4.2 13.9 7.7 17.5 6.5 16.3 10.1 19.8 12 16.3 13.9 17.5 17.5 13.9 16.3 12 19.8 10.1 16.3 6.5 17.5 7.7 13.9 4.2 12 7.7 10.1 6.5 6.5 10.1 7.7Z"
            fill="var(--mushaf-line)"
          />
          <circle cx="12" cy="12" r="2.2" fill="var(--mushaf-ornament-gold)" />
        </symbol>

        {/* Scalloped page-number medallion: navy ring with pale gold fill tint. */}
        <symbol id="mushaf-page-medallion" viewBox="0 0 40 40">
          <path
            d="M20 2.5 23.4 6.2 28.5 5.4 29.8 10.3 34.6 12.2 33.4 17.2 37.2 20 33.4 22.8 34.6 27.8 29.8 29.7 28.5 34.6 23.4 33.8 20 37.5 16.6 33.8 11.5 34.6 10.2 29.7 5.4 27.8 6.6 22.8 2.8 20 6.6 17.2 5.4 12.2 10.2 10.3 11.5 5.4 16.6 6.2Z"
            fill="var(--mushaf-gold-tint)"
            stroke="var(--mushaf-line)"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </symbol>

        {/* Opening spread (pages 1 & 2) pointed mihrab arch with dotted navy inner line. */}
        <symbol id="mushaf-mihrab-arch" viewBox="0 0 300 420" preserveAspectRatio="none">
          <path
            d="M8 410 L8 118 C8 68 74 40 150 12 C226 40 292 68 292 118 L292 410 Z"
            fill="none"
            stroke="var(--mushaf-line)"
            strokeWidth="1.4"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M16 402 L16 122 C16 76 79 49 150 22 C221 49 284 76 284 122 L284 402 Z"
            fill="none"
            stroke="var(--mushaf-line)"
            strokeOpacity="0.65"
            strokeWidth="1.1"
            strokeDasharray="2 4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx="150" cy="12" r="3.5" fill="var(--mushaf-ornament-gold)" />
        </symbol>

        {/* Row of 7 alternating gold and navy stars/dots beneath the opening spread arch. */}
        <symbol id="mushaf-opening-dots" viewBox="0 0 140 14">
          <circle cx="16" cy="7" r="2.2" fill="var(--mushaf-ornament-gold-deep)" />
          <circle cx="34" cy="7" r="2.6" fill="var(--mushaf-line)" />
          <circle cx="52" cy="7" r="2.4" fill="var(--mushaf-ornament-gold)" />
          <path
            d="M70 1.8 71.5 5 74.8 4 73.2 7 74.8 10 71.5 9 70 12.2 68.5 9 65.2 10 66.8 7 65.2 4 68.5 5Z"
            fill="var(--mushaf-line)"
          />
          <circle cx="70" cy="7" r="1.3" fill="var(--mushaf-ornament-gold)" />
          <circle cx="88" cy="7" r="2.4" fill="var(--mushaf-ornament-gold)" />
          <circle cx="106" cy="7" r="2.6" fill="var(--mushaf-line)" />
          <circle cx="124" cy="7" r="2.2" fill="var(--mushaf-ornament-gold-deep)" />
        </symbol>
      </defs>
    </svg>
  );
}
