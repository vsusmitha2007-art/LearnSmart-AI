import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  helper: string;
  icon: LucideIcon;
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  helper,
  icon: Icon,
  onClick,
}) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`lavender-card flex flex-col items-start justify-between p-5 text-left transition-transform duration-150 ${
        onClick
          ? 'cursor-pointer hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-[#5B447E]'
          : ''
      }`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-[#655477] dark:text-[#C6B9D8]">
          {label}
        </span>
        <Icon className="h-4 w-4 shrink-0 text-[#5B447E] dark:text-[#B9A5D6]" aria-hidden="true" />
      </div>
      <div className="mt-3 font-mono text-2xl font-semibold text-[#2E233B] dark:text-[#F2ECF9] tabular-nums">
        {value}
      </div>
      <div className="mt-1 text-xs text-[#766588] dark:text-[#9E8EB5]">{helper}</div>
    </Tag>
  );
};
