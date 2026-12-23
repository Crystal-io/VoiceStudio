import type { SVGProps } from 'react'

/**
 * Логотип студии в виде вектора: «Voice» геометрическим гротеском, «Stage»
 * росчерком, микрофон на конце линии и разрядка STUDIO. Рисуется одним цветом
 * (currentColor), поэтому одинаково ложится и на кремовый, и на тёмный фон.
 */
export function Wordmark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 420 210"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="VoiceStage Studio"
      {...props}
    >
      <g strokeWidth="4.5">
        <path d="M36 34 L58 92 L80 34" />
        <circle cx="100.5" cy="73" r="19" />
        <path d="M130 54 L130 92" />
        <path d="M174 60 A19 19 0 1 0 174 86" />
        <path d="M226 71 A19 19 0 1 0 221 86" />
        <path d="M188 71 L226 71" />
      </g>
      <circle cx="130" cy="42" r="2.8" fill="currentColor" stroke="none" />
      <path d="M36 104 L230 104" strokeWidth="1.8" />

      <g strokeWidth="2.6">
        <path d="M20 176 C72 172 116 150 146 124 C164 108 176 78 196 80 C212 82 208 104 186 124 C164 144 142 156 132 168 C124 178 139 184 151 173" />
        <path d="M214 86 C208 118 205 146 208 160 C210 170 217 172 223 166" />
        <path d="M198 120 L232 120" />
        <path d="M253 134 C252 146 252 158 258 162" />
        <path d="M253 136 C244 130 233 137 232 150 C231 160 241 165 248 158" />
        <path d="M275 134 C273 148 274 164 270 174 C266 184 256 186 251 180" />
        <path d="M275 136 C266 130 255 138 256 150 C257 159 266 162 272 155" />
        <path d="M282 154 C290 150 298 147 300 141 C301 135 294 132 289 138 C284 144 284 154 290 158 C296 162 306 158 312 150" />
        <path d="M312 150 C320 142 332 138 342 142 C350 145 350 154 342 156 C334 158 330 150 338 144 C346 138 354 132 358 126" />
      </g>

      <g strokeWidth="2.6">
        <path d="M358 126 C364 124 369 123 372 120" />
        <path d="M360 68 A12 12 0 0 1 384 68 L384 88 A12 12 0 0 1 360 88 Z" />
        <path d="M352 84 A20 20 0 0 0 392 84" />
        <path d="M372 104 L372 120" />
        <path d="M363 121 L381 121" />
      </g>

      <text
        x="140"
        y="198"
        fontFamily="Montserrat, ui-sans-serif, system-ui, sans-serif"
        fontSize="13"
        fontWeight="300"
        letterSpacing="7"
        fill="currentColor"
        stroke="none"
      >
        STUDIO
      </text>
    </svg>
  )
}

/**
 * Короткий знак — микрофон с росчерком. То же, что в хайлайтах студии;
 * используется там, где длинная надпись не помещается: иконка приложения,
 * шапка, фавикон.
 */
export function MicMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3.2"
      role="img"
      aria-label="VoiceStage"
      {...props}
    >
      <path d="M27 19 A7 7 0 0 1 41 19 L41 27 A7 7 0 0 1 27 27 Z" />
      <path d="M21 26 A13 13 0 0 0 47 26" />
      <path d="M34 39 L34 49" />
      <path d="M26 50 C18 53 12 51 13 46.5 C14 43 19.5 44 18.5 47.5 C17.5 51 10 52.5 5 50.5" />
      <path d="M34 49 L42 49" />
    </svg>
  )
}
