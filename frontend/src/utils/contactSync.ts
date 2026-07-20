/**
 * Contact sync utilities for ChatCRM
 * Handles phone contact synchronization and WhatsApp invites
 */

export interface Contact {
  name: string;
  phone: string;
  email: string;
}

export interface SyncedContact extends Contact {
  is_chatcrm_user: boolean;
  user_id?: string;
  whatsapp_invite_url?: string;
  status: 'exists' | 'not_found';
}

/**
 * Sync phone contacts with ChatCRM database
 * Returns list of contacts with their ChatCRM status
 */
export async function syncPhoneContacts(
  contacts: Contact[],
  apiRequest: (url: string, method: string, body?: any, token?: string) => Promise<any>,
  token: string
): Promise<SyncedContact[]> {
  try {
    const response = await apiRequest(
      '/contacts/sync',
      'POST',
      { contacts },
      token
    );
    return response.contacts || [];
  } catch (error) {
    console.error('Failed to sync contacts:', error);
    throw error;
  }
}

/**
 * Generate WhatsApp invite link for a contact
 */
export async function generateWhatsAppInvite(
  phone: string,
  name: string,
  apiRequest: (url: string, method: string, body?: any, token?: string) => Promise<any>,
  token: string
): Promise<string> {
  try {
    const response = await apiRequest(
      '/contacts/invite-to-whatsapp',
      'POST',
      { phone, name },
      token
    );
    return response.whatsapp_url || '';
  } catch (error) {
    console.error('Failed to generate WhatsApp invite:', error);
    throw error;
  }
}

/**
 * Get contact status in ChatCRM
 */
export async function getContactStatus(
  userId: string,
  apiRequest: (url: string, method: string, body?: any, token?: string) => Promise<any>,
  token: string
): Promise<any> {
  try {
    const response = await apiRequest(
      `/contacts/status/${userId}`,
      'GET',
      undefined,
      token
    );
    return response;
  } catch (error) {
    console.error('Failed to get contact status:', error);
    throw error;
  }
}

/**
 * Format phone number for display
 */
export function formatPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
  } else if (cleaned.length === 12 && cleaned.startsWith('91')) {
    return `+91 ${cleaned.slice(2, 7)} ${cleaned.slice(7)}`;
  }
  
  return phone;
}

/**
 * Validate phone number
 */
export function isValidPhoneNumber(phone: string): boolean {
  const cleaned = phone.replace(/\D/g, '');
  return cleaned.length === 10 || (cleaned.length === 12 && cleaned.startsWith('91'));
}
