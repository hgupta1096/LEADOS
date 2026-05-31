/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Globe, Linkedin, Mail, Phone, Calendar, Clock, ChevronRight, PlusCircle, AlertTriangle, Building, MapPin, UserCheck } from 'lucide-react';
import { Lead } from '../types';
import { evaluateLeadWarnings } from '../lib/storage';

interface LeadDetailsModalProps {
  isOpen: boolean;
  lead: Lead | null;
  onClose: () => void;
  onLogActivity: (leadId: string, message: string) => void;
  simulatedTimeMs?: number;
}

export default function LeadDetailsModal({
  isOpen,
  lead,
  onClose,
  onLogActivity,
  simulatedTimeMs,
}: LeadDetailsModalProps) {
  const [logText, setLogText] = useState('');

  if (!isOpen || !lead) return null;

  const warning = evaluateLeadWarnings(lead, simulatedTimeMs);

  const handleSubmitLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logText.trim()) return;
    onLogActivity(lead.id, logText.trim());
    setLogText('');
  };

  // Human date formatting helpers
  const formatDate = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div id="lead-details-modal-backdrop" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs animate-fade-in">
      <div id="lead-details-modal-card" className="relative flex h-full max-h-[85vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden transition-all duration-300">
        
        {/* Top Header Card Background */}
        <div className="flex items-center justify-between border-b border-slate-250 px-6 py-5 bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-slate-100 text-slate-700 font-bold border border-slate-200">
              {lead.fullName.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 font-sans tracking-tight">{lead.fullName}</h2>
                
                {/* Warnings/Urgency Tag Banner */}
                {warning.warningType === 'Follow Up Now' && (
                  <span className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white uppercase tracking-wider animate-pulse">
                    <AlertTriangle size={10} />
                    Follow Up Now
                  </span>
                )}
                {warning.warningType === 'Contact Again' && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-white uppercase tracking-wider">
                    <AlertTriangle size={10} />
                    Contact Again
                  </span>
                )}
                {!warning.warningType && (
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                    lead.leadStatus === 'Meeting Set'
                      ? 'bg-green-50 text-green-700 border border-green-100'
                      : lead.leadStatus === 'Not Interested'
                      ? 'bg-slate-100 text-slate-600 border border-slate-200'
                      : 'bg-blue-50 text-blue-700 border border-blue-100'
                  }`}>
                    {lead.leadStatus}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 font-sans flex items-center gap-1.5 mt-0.5">
                <Building size={12} className="text-slate-400" />
                {lead.titleDepartment || 'Representative'} @ <span className="font-semibold text-slate-705">{lead.companyName}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Master Details layout splits into 2 Columns: detail card of fields, and the vertical activity flow feed */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-5 bg-slate-50/20">
          
          {/* Col 1: Lead Information Field Panel */}
          <div className="md:col-span-2 border-r border-slate-200 p-6 overflow-y-auto space-y-6 bg-white">
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Lead Profiler</h3>
            
            <div className="space-y-4 font-sans">
              {/* Company & Role */}
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block tracking-widest">Company / Org</label>
                <div className="text-xs font-semibold text-slate-800 mt-0.5 flex items-center gap-1">
                  <span>{lead.companyName}</span>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block tracking-widest">Title / Department</label>
                <div className="text-xs text-slate-700 mt-0.5">{lead.titleDepartment || '-- Not Specified --'}</div>
              </div>

              {/* Territory/Location */}
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block tracking-widest">Territory / Location</label>
                <div className="text-xs text-slate-700 mt-0.5 flex items-center gap-1">
                  <MapPin size={12} className="text-slate-400" />
                  <span>{lead.location || '-- Not Specified --'}</span>
                </div>
              </div>

              {/* Product Interests Tags */}
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block tracking-widest">Catalog Interest</label>
                <div className="flex flex-wrap gap-1 mt-1.55">
                  {lead.productInterest && lead.productInterest.length > 0 ? (
                    lead.productInterest.map((prod) => (
                      <span key={prod} className="inline-flex rounded-md bg-slate-100/60 border border-slate-200 px-2 py-0.5 text-[10px] text-slate-600 font-medium">
                        {prod}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">None declared</span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick action buttons & links */}
            <div className="pt-6 border-t border-slate-100 space-y-2">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Quick Connects</h4>
              
              {lead.emailId && (
                <a
                  href={`mailto:${lead.emailId}`}
                  className="flex items-center gap-2 rounded border border-slate-200 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 transition font-sans w-full text-left"
                >
                  <Mail size={14} className="text-slate-400" />
                  <span className="truncate">{lead.emailId}</span>
                </a>
              )}

              {lead.phoneNumber && (
                <a
                  href={`tel:${lead.phoneNumber}`}
                  className="flex items-center gap-2 rounded border border-slate-200 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 transition font-sans w-full text-left"
                >
                  <Phone size={14} className="text-slate-400" />
                  <span>{lead.phoneNumber}</span>
                </a>
              )}

              {lead.linkedinUrl && (
                <a
                  href={lead.linkedinUrl}
                  target="_blank"
                  referrerPolicy="no-referrer"
                  className="flex items-center gap-2 rounded border border-slate-200 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 transition font-sans w-full text-left"
                >
                  <Linkedin size={14} className="text-blue-550 fill-blue-550" />
                  <span className="truncate text-blue-660 font-semibold">View LinkedIn Profile</span>
                </a>
              )}

              {lead.websiteUrl && (
                <a
                  href={lead.websiteUrl.startsWith('http') ? lead.websiteUrl : `https://${lead.websiteUrl}`}
                  target="_blank"
                  referrerPolicy="no-referrer"
                  className="flex items-center gap-2 rounded border border-slate-200 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 transition font-sans w-full text-left"
                >
                  <Globe size={14} className="text-slate-400" />
                  <span className="truncate">Corporate Website</span>
                </a>
              )}
            </div>

            {/* Timestamps info */}
            <div className="pt-6 border-t border-slate-100 space-y-2 text-[10px] text-slate-450 font-mono">
              <div className="flex items-center justify-between">
                <span>Created Date:</span>
                <span>{formatDate(lead.createdDate)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Last Modified:</span>
                <span>{formatDate(lead.lastActivityDate)}</span>
              </div>
            </div>
          </div>

          {/* Col 2: Activity Logs Feed and update forms */}
          <div className="md:col-span-3 flex flex-col h-full overflow-hidden">
            
            {/* Real-time Update Logger Box */}
            <div className="p-6 border-b border-slate-200 bg-white">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-1.5">
                <PlusCircle size={14} className="text-slate-400" />
                Log Call / Event Update
              </h3>
              
              <form onSubmit={handleSubmitLog} className="relative">
                <input
                  id="input-log-entry"
                  type="text"
                  placeholder="e.g., Cold call made: client requested Multi Wallet presentation tomorrow at 3 PM..."
                  className="w-full rounded-lg border border-slate-200 pl-4 pr-24 py-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition bg-slate-50/20"
                  value={logText}
                  onChange={(e) => setLogText(e.target.value)}
                  required
                />
                <button
                  id="btn-submit-log"
                  type="submit"
                  className="absolute right-2 top-2 rounded bg-blue-600 text-white px-3 py-1.5 text-xs font-bold hover:bg-blue-700 transition cursor-pointer shadow-xs"
                >
                  Log Update
                </button>
              </form>
            </div>

            {/* Scrollable Chronological Timeline Stream */}
            <div className="flex-1 overflow-y-auto p-6 bg-slate-50/10">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-4">Chronological Event Stream</h4>
              
              {lead.activityLogs && lead.activityLogs.length > 0 ? (
                <div className="relative border-l border-slate-200 pl-4 ml-2 space-y-5">
                  {/* Map reversed array so modern updates appear at the top, or sorted chronologically */}
                  {[...lead.activityLogs]
                    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                    .map((log) => (
                      <div key={log.id} className="relative group">
                        {/* Circle Bullet indicator */}
                        <span className="absolute -left-[20.5px] top-1 flex h-2 w-2 rounded-full bg-slate-900 ring-4 ring-white" />
                        
                        <div className="space-y-1">
                          <p className="text-[10px] font-semibold text-slate-400 flex items-center gap-1">
                            <Clock size={11} />
                            {formatDate(log.timestamp)}
                          </p>
                          <div className="rounded border border-slate-100 bg-white p-3 shadow-xs">
                            <p className="text-xs text-slate-700 font-sans leading-relaxed break-words">{log.message}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400">
                  <Clock size={24} className="mx-auto text-slate-300 mb-1" />
                  <p className="text-xs">No CRM log timestamps tracked yet.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
