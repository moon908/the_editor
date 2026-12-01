interface PaperlyLogoProps {
  className?: string;
}

export function PaperlyLogo({ className = "w-8 h-8" }: PaperlyLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="paperlyLogoGrad"
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#E5322D" />
          <stop offset="100%" stopColor="#BA0913" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="16"
        fill="url(#paperlyLogoGrad)"
      />
      <path
        d="M21 16C21 14.3431 22.3431 13 24 13H36.5L46 22.5V48C46 49.6569 44.6569 51 43 51H24C22.3431 51 21 49.6569 21 48V16Z"
        fill="#FFFFFF"
      />
      <path
        d="M36.5 13L46 22.5H39.5C37.8431 22.5 36.5 21.1569 36.5 19.5V13Z"
        fill="#FECDD3"
      />
      <rect x="26" y="29" width="15" height="3.2" rx="1.6" fill="#E5322D" />
      <rect
        x="26"
        y="36"
        width="11"
        height="3.2"
        rx="1.6"
        fill="#E5322D"
        opacity="0.75"
      />
      <rect
        x="26"
        y="43"
        width="8"
        height="3.2"
        rx="1.6"
        fill="#E5322D"
        opacity="0.5"
      />
    </svg>
  );
}
