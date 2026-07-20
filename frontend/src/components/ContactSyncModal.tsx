import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { syncPhoneContacts, generateWhatsAppInvite, formatPhoneNumber, SyncedContact, Contact } from '@/utils/contactSync';

interface ContactSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  token: string;
  apiRequest: (url: string, method: string, body?: any, token?: string) => Promise<any>;
  onContactSelected?: (contact: SyncedContact) => void;
}

export default function ContactSyncModal({
  isOpen,
  onClose,
  token,
  apiRequest,
  onContactSelected,
}: ContactSyncModalProps) {
  const [loading, setLoading] = useState(false);
  const [syncedContacts, setSyncedContacts] = useState<SyncedContact[]>([]);
  const [step, setStep] = useState<'upload' | 'results'>('upload');

  const handleSyncContacts = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      const text = await file.text();
      let contacts: Contact[] = [];

      if (file.name.endsWith('.csv')) {
        const lines = text.split('\n').slice(1);
        contacts = lines
          .filter((l) => l.trim())
          .map((line) => {
            const parts = line.split(',');
            return {
              name: parts[0]?.trim() || '',
              phone: parts[1]?.trim() || '',
              email: parts[2]?.trim() || '',
            };
          });
      } else {
        contacts = JSON.parse(text);
      }

      const result = await syncPhoneContacts(contacts, apiRequest, token);
      setSyncedContacts(result);
      setStep('results');
      toast.success(`Synced ${result.length} contacts`);
    } catch (error) {
      toast.error('Failed to sync contacts: ' + (error as any).message);
    } finally {
      setLoading(false);
    }
  };

  const handleInviteViaWhatsApp = async (contact: SyncedContact) => {
    try {
      const whatsappUrl = await generateWhatsAppInvite(
        contact.phone,
        contact.name,
        apiRequest,
        token
      );
      window.open(whatsappUrl, '_blank');
      toast.success(`WhatsApp invite opened for ${contact.name}`);
    } catch (error) {
      toast.error('Failed to generate WhatsApp invite');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full max-h-96 flex flex-col">
        <div className="border-b px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {step === 'upload' ? 'Sync Phone Contacts' : 'Sync Results'}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-700 text-2xl font-light"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {step === 'upload' ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Upload a CSV or JSON file with your phone contacts. Format: name, phone, email
              </p>
              <label className="block cursor-pointer">
                <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center hover:border-slate-400 transition">
                  <input
                    type="file"
                    accept=".csv,.json"
                    onChange={handleSyncContacts}
                    disabled={loading}
                    className="hidden"
                  />
                  <div className="text-slate-600 font-medium">
                    {loading ? 'Uploading...' : 'Click to upload or drag file'}
                  </div>
                  <p className="text-xs text-slate-400 mt-2">CSV or JSON files only</p>
                </div>
              </label>
            </div>
          ) : (
            <div className="space-y-3">
              {syncedContacts.length === 0 ? (
                <p className="text-center text-slate-500 py-8">No contacts to display</p>
              ) : (
                syncedContacts.map((contact, i) => (
                  <div
                    key={i}
                    className="border rounded-lg p-3 flex items-center justify-between hover:bg-slate-50 transition"
                  >
                    <div className="flex-1">
                      <p className="font-medium text-slate-900">{contact.name}</p>
                      <p className="text-xs text-slate-500">
                        {formatPhoneNumber(contact.phone)}
                      </p>
                      {contact.email && (
                        <p className="text-xs text-slate-400">{contact.email}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {contact.is_chatcrm_user ? (
                        <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded font-medium">
                          ✓ On ChatCRM
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleInviteViaWhatsApp(contact)}
                          className="text-xs"
                        >
                          Invite via WhatsApp
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="border-t px-6 py-3 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {step === 'results' && (
            <Button
              onClick={() => {
                setStep('upload');
                setSyncedContacts([]);
              }}
            >
              Sync More Contacts
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
