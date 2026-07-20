/**
 * Message delivery status utilities
 * Handles single tick (sent), double tick (delivered), and read status
 */

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read';

export interface MessageWithStatus {
  id: number;
  content: string;
  sender_id: number;
  receiver_id: number;
  created_at: string;
  sent_at?: string;
  delivered_at?: string;
  read_at?: string;
  status: MessageStatus;
}

/**
 * Determine message status from timestamps
 */
export function getMessageStatus(message: any): MessageStatus {
  if (message.read_at) return 'read';
  if (message.delivered_at) return 'delivered';
  if (message.sent_at) return 'sent';
  return 'sending';
}

/**
 * Get status indicator symbol
 * Single tick (✓) = sent
 * Double tick (✓✓) = delivered
 * Blue double tick (✓✓) = read
 */
export function getStatusIndicator(status: MessageStatus): string {
  switch (status) {
    case 'sent':
      return '✓';
    case 'delivered':
      return '✓✓';
    case 'read':
      return '✓✓';
    default:
      return '⏱';
  }
}

/**
 * Get status indicator color class (Tailwind)
 */
export function getStatusIndicatorColor(status: MessageStatus): string {
  switch (status) {
    case 'read':
      return 'text-blue-500';
    case 'delivered':
      return 'text-slate-600';
    case 'sent':
      return 'text-slate-400';
    default:
      return 'text-slate-300';
  }
}

/**
 * Mark message as delivered on the client side
 * Call this when the message is received and displayed
 */
export async function markMessageAsDelivered(
  messageId: number,
  apiRequest: (url: string, method: string, body?: any, token?: string) => Promise<any>,
  token: string
): Promise<boolean> {
  try {
    await apiRequest(
      `/chat/messages/${messageId}/delivered`,
      'POST',
      undefined,
      token
    );
    return true;
  } catch (error) {
    console.error('Failed to mark message as delivered:', error);
    return false;
  }
}
