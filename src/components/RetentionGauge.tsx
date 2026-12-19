import React from 'react';

interface RetentionGaugeProps {
  percent: number;
  label: string;
  size?: number;
}

export const RetentionGauge: React.FC<RetentionGaugeProps> = ({
  percent,
  label,
  size = 176,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 75 ? '#5B447E' : clamped >= 55 ? '#B7791F' : '#C53030';
  const darkStrokeColor =
    clamped >= 75 ? '#B9A5D6' : clamped >= 55 ? '#EAB308' : '#F87171';

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-label={`Estimated retention ${clamped}%`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-[#E3D9F1] dark:stroke-[#322745]"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)',
            stroke: document.documentElement.classList.contains('dark')
              ? darkStrokeColor
              : strokeColor,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-4xl font-semibold text-[#2E233B] dark:text-[#F2ECF9] tabular-nums">
          {clamped}%
        </span>
        <span className="mt-1 text-xs font-medium text-[#655477] dark:text-[#C6B9D8]">
          {label}
        </span>
      </div>
    </div>
  );
};
