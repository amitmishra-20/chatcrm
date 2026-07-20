import React from 'react';
import { MessageStatus, getStatusIndicator, getStatusIndicatorColor } from '@/utils/messageStatus';

interface MessageStatusIndicatorProps {
  status: MessageStatus;
  size?: 'sm' | 'md' | 'lg';
  showTooltip?: boolean;
}

const sizeClasses = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
};

const statusLabels: Record<MessageStatus, string> = {
  sending: 'Sending...',
  sent: 'Sent',
  delivered: 'Delivered',
  read: 'Read',
};

export default function MessageStatusIndicator({
  status,
  size = 'sm',
  showTooltip = true,
}: MessageStatusIndicatorProps) {
  const indicator = getStatusIndicator(status);
  const colorClass = getStatusIndicatorColor(status);
  const tooltipText = statusLabels[status];

  return (
    <div
      className={`inline-flex items-center justify-center ${sizeClasses[size]} ${colorClass} font-semibold`}
      title={showTooltip ? tooltipText : undefined}
    >
      {indicator}
    </div>
  );
}
