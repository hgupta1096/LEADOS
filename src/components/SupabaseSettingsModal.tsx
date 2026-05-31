/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Database, Check, AlertCircle, Terminal, HelpCircle, TableProperties } from 'lucide-react';
import { SupabaseConfig } from '../types';
import { loadSupabaseConfig, saveSupabaseConfig } from '../lib/storage';

interface SupabaseSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (config: SupabaseConfig) => void;
}

export default function SupabaseSettingsModal({ isOpen, onClose, onSave }: SupabaseSettingsModalProps) {
  const [config, setConfig] = useState<SupabaseConfig>(() => loadSupabaseConfig());
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [testMessage, setTestMessage] = useState('');

  if (!isOpen) return null;

  const handleToggle = () => {
    setConfig((prev) => ({ ...prev, enabled: !prev.enabled }));
  };

  const handleSave = () => {
    saveSupabaseConfig(config);
    onSave(config);
    onClose();
  };

  const handleTestConnection = async () => {
    if (!config.url || !config.anonKey) {
      setTestStatus('error');
      setTestMessage('Supabase API URL and Anon API key are required to run connectivity checks.');
      return;
    }

    setTestStatus('testing');
    setTestMessage('Initiating Handshake with Supabase Rest API...');

    try {
      const restUrl = `${config.url.replace(/\/$/, '')}/rest/v1/leads?select=id&limit=1`;
      const response = await fetch(restUrl, {
        method: 'GET',
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`,
        },
      });

      if (response.status === 404) {
        setTestStatus('error');
        setTestMessage('Connected to Supabase, but "leads" table does not exist. Execute SQL schema in your SQL editor.');
      } else if (!response.ok) {
        throw new Error(`Rest Handshake returned ${response.status}`);
      } else {
        setTestStatus('success');
        setTestMessage('API Handshake succeeded! Leads table found and query permissions verified.');
      }
    } catch (err: any) {
      console.error(err);
      setTestStatus('error');
      setTestMessage(`Failed handshake: ${err.message || 'Verify credentials or CORS rules.'}`);
    }
  };

  const sqlSchema = `
-- LeadOS Postgres database schema initialization
-- Copy and paste this directly into your Supabase SQL Editor:

CREATE TABLE IF NOT EXISTS public.leads (
  id TEXT PRIMARY KEY,
  "fullName" TEXT NOT NULL,
  "companyName" TEXT NOT NULL,
  location TEXT,
  "emailId" TEXT,
  "phoneNumber" TEXT,
  "linkedinUrl" TEXT,
  "websiteUrl" TEXT,
  "titleDepartment" TEXT,
  "productInterest" JSONB DEFAULT '[]'::jsonb,
  "leadStatus" TEXT DEFAULT 'Not Answered',
  "createdDate" TIMESTAMPTZ DEFAULT clock_timestamp(),
  "lastActivityDate" TIMESTAMPTZ DEFAULT clock_timestamp(),
  "activityLogs" JSONB DEFAULT '[]'::jsonb,
  "listId" TEXT
);

-- Row Level Security (RLS) policies for full anonymous or shared workspace CRUD:
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public select" ON public.leads FOR SELECT TO anon USING (true);
CREATE POLICY "Allow public insert" ON public.leads FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow public update" ON public.leads FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete" ON public.leads FOR DELETE TO anon USING (true);
`;

  return (
    <div id="supabase-modal-backdrop" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs animate-fade-in">
      <div id="supabase-modal-card" className="relative flex h-full max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden transition-all duration-300">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
          <div className="flex items-center gap-2">
            <Database className="text-slate-800" size={18} />
            <h2 className="text-sm font-bold text-slate-900 font-sans tracking-tight">Supabase Sync Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="flex items-center justify-between rounded-xl bg-slate-50/80 border border-slate-200 px-4 py-3">
            <div>
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                Enable Cloud Database Synchronization
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                When enabled, LeadOS syncs directly to your Supabase PostgreSQL cluster.
              </p>
            </div>
            <button
              id="btn-toggle-supabase-sync"
              type="button"
              onClick={handleToggle}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                config.enabled ? 'bg-blue-600' : 'bg-slate-200'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                  config.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Form Credentials */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1 font-sans">Supabase Project API URL</label>
              <input
                id="supabase-url-input"
                type="url"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition font-mono bg-white disabled:bg-slate-50 disabled:text-slate-450"
                placeholder="https://your-project-ref.supabase.co"
                value={config.url}
                onChange={(e) => setConfig({ ...config, url: e.target.value })}
                disabled={!config.enabled}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1 font-sans">Supabase Anon API Key</label>
              <input
                id="supabase-anon-input"
                type="password"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition font-mono bg-white disabled:bg-slate-50 disabled:text-slate-450"
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                value={config.anonKey}
                onChange={(e) => setConfig({ ...config, anonKey: e.target.value })}
                disabled={!config.enabled}
              />
            </div>
          </div>

          {/* Connection check outcomes */}
          {config.enabled && (
            <div className="space-y-3">
              <div className="flex justify-start">
                <button
                  id="btn-test-supabase-conn"
                  type="button"
                  onClick={handleTestConnection}
                  className="rounded px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-250 hover:bg-slate-50 transition cursor-pointer"
                >
                  Test REST Handshake
                </button>
              </div>

              {testStatus !== 'idle' && (
                <div className={`flex gap-2 rounded-lg p-3.5 text-xs border ${
                  testStatus === 'testing'
                    ? 'bg-blue-50/50 text-blue-800 border-blue-250'
                    : testStatus === 'success'
                    ? 'bg-green-50/50 text-green-800 border-green-250'
                    : 'bg-red-50/50 text-red-800 border-red-250'
                }`}>
                  {testStatus === 'success' ? (
                    <Check className="shrink-0 mt-0.5 text-green-600" size={14} />
                  ) : testStatus === 'error' ? (
                    <AlertCircle className="shrink-0 mt-0.5 text-red-600" size={14} />
                  ) : null}
                  <div>
                    <span className="font-bold block uppercase tracking-wider text-[10px] mb-0.5">
                      {testStatus.toUpperCase()}:
                    </span>
                    <p className="leading-relaxed">{testMessage}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PostgreSQL SQL setup schema guidelines */}
          <div className="space-y-2 border-t border-slate-100 pt-5">
            <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1 font-sans">
              <TableProperties size={14} className="text-slate-500" />
              PostgreSQL Table Initialization Setup
            </h4>
            <p className="text-[11px] text-slate-500">
              Run the following code directly inside your Supabase project SQL dashboard:
            </p>

            <div className="relative">
              <pre className="text-[10px] text-slate-650 font-mono bg-slate-55/65 p-3 rounded-lg border border-slate-200 overflow-x-auto h-[160px]">
                {sqlSchema}
              </pre>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4 bg-slate-55/35">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-250 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            id="btn-save-supabase-config"
            type="button"
            onClick={handleSave}
            className="rounded bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-150 px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
          >
            Apply Sync Configuration
          </button>
        </div>
      </div>
    </div>
  );
}
