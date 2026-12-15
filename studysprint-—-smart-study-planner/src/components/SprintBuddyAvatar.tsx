export type BuddyMood =
  | 'idle'
  | 'speaking'
  | 'listening'
  | 'excited'
  | 'strict'
  | 'sleeping';

interface SprintBuddyAvatarProps {
  mood: BuddyMood;
  size?: number;
}

/**
 * Custom animated SVG hovering mascot ("SprintBuddy")
 * Glowing cyan-blue floating buddy with expressive eyes, bobbing motion,
 * speaking halo pulse, and listening wave rings.
 */
export function SprintBuddyAvatar({ mood, size = 64 }: SprintBuddyAvatarProps) {
  const isSpeaking = mood === 'speaking';
  const isListening = mood === 'listening';
  const isSleeping = mood === 'sleeping';
  const isExcited = mood === 'excited';
  const isStrict = mood === 'strict';

  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Pulsing aura when speaking or listening */}
      {(isSpeaking || isListening) && (
        <span
          className={`absolute inset-0 rounded-full animate-buddy-speak-ring ${
            isListening
              ? 'bg-teal-400/40 ring-2 ring-teal-300/70'
              : 'bg-cyan-400/40 ring-2 ring-sky-300/80'
          }`}
        />
      )}

      {/* Ambient soft cyan glow */}
      <span
        className={`absolute inset-1 rounded-full blur-md transition-opacity duration-300 ${
          isSleeping
            ? 'bg-sky-400/20 opacity-40'
            : isListening
              ? 'bg-teal-400/45 opacity-90'
              : 'bg-sky-400/45 opacity-80'
        }`}
      />

      <svg
        viewBox="0 0 80 80"
        width={size}
        height={size}
        className={isSleeping ? 'relative z-10' : 'relative z-10 animate-buddy-float'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="buddyBodyGrad" cx="38%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#A5F3FC" />
            <stop offset="42%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#2563EB" />
          </radialGradient>
          <radialGradient id="buddyVisorGrad" cx="50%" cy="30%" r="75%">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#1E293B" />
          </radialGradient>
          <linearGradient id="buddyFinGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>

        {/* Hover shadow underneath */}
        <ellipse
          cx="40"
          cy="73"
          rx={isSleeping ? '16' : '14'}
          ry="3.5"
          fill="#0F172A"
          fillOpacity={isSleeping ? '0.12' : '0.18'}
        />

        {/* Subtle glowing floating antenna / halo dot */}
        <path
          d="M40 13V7"
          stroke="#67E8F9"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle
          cx="40"
          cy="6"
          r={isSpeaking || isListening ? '4' : '3'}
          fill={isListening ? '#2DD4BF' : '#67E8F9'}
        />

        {/* Little hovering side wings / ears */}
        <ellipse cx="14" cy="40" rx="4.5" ry="7.5" fill="url(#buddyFinGrad)" />
        <ellipse cx="66" cy="40" rx="4.5" ry="7.5" fill="url(#buddyFinGrad)" />

        {/* Main rounded hovering body */}
        <rect
          x="16"
          y="14"
          width="48"
          height="50"
          rx="23"
          fill="url(#buddyBodyGrad)"
          stroke="#E0F2FE"
          strokeWidth="1.5"
        />

        {/* Top soft glossy highlight */}
        <ellipse cx="33" cy="21" rx="9" ry="3.2" fill="#FFFFFF" fillOpacity="0.45" />

        {/* Sleek face visor */}
        <rect
          x="23"
          y="27"
          width="34"
          height="24"
          rx="11"
          fill="url(#buddyVisorGrad)"
        />

        {/* Expressive Eyes */}
        {isSleeping ? (
          <>
            <path
              d="M30 38.5C31.5 40.5 34.5 40.5 36 38.5"
              stroke="#7DD3FC"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M44 38.5C45.5 40.5 48.5 40.5 50 38.5"
              stroke="#7DD3FC"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </>
        ) : isExcited ? (
          <>
            <path
              d="M29.5 39C31 35.5 34.5 35.5 36 39"
              stroke="#67E8F9"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M44 39C45.5 35.5 49 35.5 50.5 39"
              stroke="#67E8F9"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </>
        ) : (
          <g className={isListening ? '' : 'animate-buddy-blink'}>
            <ellipse
              cx="33"
              cy="37.5"
              rx={isListening ? '3.5' : '3.1'}
              ry={isStrict ? '2.7' : isListening ? '4.2' : '3.6'}
              fill={isListening ? '#5EEAD4' : '#67E8F9'}
            />
            <ellipse
              cx="47"
              cy="37.5"
              rx={isListening ? '3.5' : '3.1'}
              ry={isStrict ? '2.7' : isListening ? '4.2' : '3.6'}
              fill={isListening ? '#5EEAD4' : '#67E8F9'}
            />
            {/* Eye sparkle */}
            <circle cx="34.2" cy="36.2" r="1.1" fill="#FFFFFF" />
            <circle cx="48.2" cy="36.2" r="1.1" fill="#FFFFFF" />
            {/* Focused strict eyebrows */}
            {isStrict && (
              <>
                <path
                  d="M29 33L36.5 34.8"
                  stroke="#BAE6FD"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M51 33L43.5 34.8"
                  stroke="#BAE6FD"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </>
            )}
          </g>
        )}

        {/* Expressive Mouth */}
        {isSpeaking ? (
          <rect x="35.5" y="43" width="9" height="4.5" rx="2.25" fill="#67E8F9" />
        ) : isSleeping ? (
          <circle cx="40" cy="45" r="1.4" fill="#7DD3FC" fillOpacity="0.7" />
        ) : isStrict ? (
          <path
            d="M36 45.5H44"
            stroke="#7DD3FC"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M35.5 44C37.2 46.5 42.8 46.5 44.5 44"
            stroke="#67E8F9"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}

        {/* Little glowing chest indicator */}
        <rect x="35" y="55" width="10" height="3" rx="1.5" fill="#E0F2FE" fillOpacity="0.85" />
      </svg>
    </div>
  );
}
