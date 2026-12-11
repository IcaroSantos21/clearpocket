import styles from "./AuthPage.module.css";

const ARROW =
  "M62 318 L160 214 L212 252 L318 130 L286 104 L424 62 L408 206 L376 178 L222 356 L168 316 L106 382 Z";
const BACK = "M44 150 Q44 112 82 112 L292 112 Q322 112 322 142 L322 330 L44 330 Z";
const FRONT =
  "M92 214 Q92 184 122 184 L372 184 Q408 184 408 220 L408 376 Q408 412 372 412 L128 412 Q92 412 92 376 Z";

/** Layers behind a shape, offset to fake depth. */
function Extrusion({ d, fill }: { d: string; fill: string }) {
  return (
    <>
      {Array.from({ length: 14 }, (_, i) => 14 - i).map((depth) => (
        <path key={depth} d={d} fill={fill} transform={`translate(${-depth} ${depth})`} />
      ))}
    </>
  );
}

/** The logo mark drawn large and glossy. Decorative only. */
export function AuthArt() {
  return (
    <svg className={styles.art} viewBox="0 0 440 440" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="auth-orange" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffc98a" />
          <stop offset="0.35" stopColor="#fa8112" />
          <stop offset="0.75" stopColor="#d35f00" />
          <stop offset="1" stopColor="#ff9a33" />
        </linearGradient>
        <linearGradient id="auth-cream" x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#fffdf6" />
          <stop offset="0.5" stopColor="#f5e7c6" />
          <stop offset="1" stopColor="#a8946a" />
        </linearGradient>
      </defs>

      <Extrusion d={BACK} fill="#7a3700" />
      <path d={BACK} fill="url(#auth-orange)" />

      <g stroke="#7a3700" strokeWidth="6">
        <circle cx="204" cy="106" r="52" fill="url(#auth-orange)" />
        <circle cx="204" cy="106" r="34" fill="none" stroke="#ffd9a8" />
      </g>
      <text x="204" y="128" textAnchor="middle" fontSize="62" fontWeight="800" fill="#fffdf6">
        $
      </text>

      <Extrusion d={FRONT} fill="#6e5f40" />
      <path d={FRONT} fill="url(#auth-cream)" />
      <path d="M408 262 L354 262 Q326 262 326 292 Q326 322 354 322 L408 322" fill="#e3d4ae" />
      <circle cx="356" cy="292" r="13" fill="url(#auth-orange)" />

      <Extrusion d={ARROW} fill="#8a3e00" />
      <path
        d={ARROW}
        fill="url(#auth-orange)"
        stroke="#1c1a17"
        strokeWidth="8"
        strokeLinejoin="round"
        paintOrder="stroke"
      />
      <path
        d="M88 326 L162 248 L215 287 L350 130"
        fill="none"
        stroke="#fff3e2"
        strokeWidth="7"
        strokeLinecap="round"
        opacity="0.65"
      />
    </svg>
  );
}
