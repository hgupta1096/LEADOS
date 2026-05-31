/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { X, Sparkles, FileSpreadsheet, Keyboard, Check, AlertCircle, Info, Loader2 } from 'lucide-react';
import { Lead, ProductInterest, LeadStatus, LeadList, PRODUCT_INTEREST_OPTIONS, LEAD_STATUS_OPTIONS } from '../types';

interface LeadManageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (lead: Lead) => void;
  lists: LeadList[];
  initialLead?: Lead | null;
}

export default function LeadManageModal({ isOpen, onClose, onSave, lists, initialLead }: LeadManageModalProps) {
  const [activeTab, setActiveTab] = useState<'manual' | 'ai' | 'csv'>(initialLead ? 'manual' : 'manual');
  
  // Manual form values
  const [fullName, setFullName] = useState(initialLead?.fullName || '');
  const [companyName, setCompanyName] = useState(initialLead?.companyName || '');
  const [location, setLocation] = useState(initialLead?.location || '');
  const [emailId, setEmailId] = useState(initialLead?.emailId || '');
  const [phoneNumber, setPhoneNumber] = useState(initialLead?.phoneNumber || '');
  const [linkedinUrl, setLinkedinUrl] = useState(initialLead?.linkedinUrl || '');
  const [websiteUrl, setWebsiteUrl] = useState(initialLead?.websiteUrl || '');
  const [titleDepartment, setTitleDepartment] = useState(initialLead?.titleDepartment || '');
  const [productInterest, setProductInterest] = useState<ProductInterest[]>(initialLead?.productInterest || []);
  const [leadStatus, setLeadStatus] = useState<LeadStatus>(initialLead?.leadStatus || 'Not Answered');
  const [selectedListId, setSelectedListId] = useState<string | null>(initialLead?.listId || null);

  // AI Paste State
  const [aiRawText, setAiRawText] = useState('');
  const [aiParsing, setAiParsing] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSuccessMessage, setAiSuccessMessage] = useState('');

  // CSV Drag and Drop state
  const [csvRawText, setCsvRawText] = useState('');
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [csvError, setCsvError] = useState('');
  // Mapping of Lead JSON field to CSV column index (-1 is "ignore" or unmapped)
  const [csvMapping, setCsvMapping] = useState<Record<string, number>>({
    fullName: -1,
    companyName: -1,
    location: -1,
    emailId: -1,
    phoneNumber: -1,
    linkedinUrl: -1,
    websiteUrl: -1,
    titleDepartment: -1,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Toggle multiple product interests selection
  const handleProductToggle = (product: ProductInterest) => {
    if (productInterest.includes(product)) {
      setProductInterest(productInterest.filter((p) => p !== product));
    } else {
      setProductInterest([...productInterest, product]);
    }
  };

  // Submit manual form
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return alert('Name is required');
    if (!companyName.trim()) return alert('Company Name is required');

    const leadId = initialLead?.id || `lead-${Date.now()}`;
    const nowISO = new Date().toISOString();

    const newLead: Lead = {
      id: leadId,
      fullName: fullName.trim(),
      companyName: companyName.trim(),
      location: location.trim(),
      emailId: emailId.trim(),
      phoneNumber: phoneNumber.trim(),
      linkedinUrl: linkedinUrl.trim(),
      websiteUrl: websiteUrl.trim(),
      titleDepartment: titleDepartment.trim(),
      productInterest,
      leadStatus,
      createdDate: initialLead?.createdDate || nowISO,
      lastActivityDate: initialLead?.lastActivityDate || nowISO,
      activityLogs: initialLead?.activityLogs || [
        {
          id: `log-${Date.now()}-init`,
          timestamp: nowISO,
          message: 'Lead created in CRM system.',
        },
      ],
      listId: selectedListId,
    };

    onSave(newLead);
    onClose();
  };

  // Call Gemini Server-side Proxy for AI Smart Paste parsing
  const handleAISmartParse = async () => {
    if (!aiRawText.trim()) {
      setAiError('Please copy/paste some raw text first!');
      return;
    }
    setAiParsing(true);
    setAiError('');
    setAiSuccessMessage('');

    try {
      const response = await fetch('/api/leads/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: aiRawText }),
      });

      if (!response.ok) {
        throw new Error('Parsing failed on server side endpoint.');
      }

      const parsedData = await response.json();
      
      // Populate fields automatically from response
      setFullName(parsedData.fullName || '');
      setCompanyName(parsedData.companyName || '');
      setLocation(parsedData.location || '');
      setEmailId(parsedData.emailId || '');
      setPhoneNumber(parsedData.phoneNumber || '');
      setLinkedinUrl(parsedData.linkedinUrl || '');
      setWebsiteUrl(parsedData.websiteUrl || '');
      setTitleDepartment(parsedData.titleDepartment || '');
      setProductInterest(parsedData.productInterest || []);
      setLeadStatus(parsedData.leadStatus || 'Not Answered');
      
      setAiSuccessMessage('AI successfully interpreted the messy input! Review fields in "Manual Entry" tab now.');
      setActiveTab('manual'); // switch back to verify
    } catch (err: any) {
      console.error(err);
      setAiError(err.message || 'Server did not respond. Verify backend server logs.');
    } finally {
      setAiParsing(false);
    }
  };

  // CSV parsing functions
  const parseCSVData = (text: string) => {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let inQuotes = false;
    let currentCell = '';

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const nextChar = text[i + 1];

      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          currentCell += '"';
          i++; // skip next quote
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if ((char === '\r' || char === '\n') && !inQuotes) {
        if (char === '\r' && nextChar === '\n') {
          i++; // skip DOS linebreak
        }
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }

    if (currentCell !== '' || currentRow.length > 0) {
      currentRow.push(currentCell.trim());
      rows.push(currentRow);
    }

    const filteredRows = rows.filter((r) => r.length > 0 && r.some((cell) => cell !== ''));
    if (filteredRows.length === 0) {
      setCsvError('Unable to detect any valid rows or columns in text or file.');
      return;
    }

    const headers = filteredRows[0];
    const dataRows = filteredRows.slice(1);

    setCsvHeaders(headers);
    setCsvRows(dataRows);
    setCsvError('');

    // Pre-match keywords in headers
    const newMapping = { ...csvMapping };
    headers.forEach((h, idx) => {
      const col = h.toLowerCase().replace(/_|\s/g, '');
      if (col.includes('name') && !col.includes('company')) newMapping.fullName = idx;
      else if (col.includes('company') || col.includes('organization')) newMapping.companyName = idx;
      else if (col.includes('location') || col.includes('city') || col.includes('address')) newMapping.location = idx;
      else if (col.includes('email') || col.includes('mail')) newMapping.emailId = idx;
      else if (col.includes('phone') || col.includes('mobile') || col.includes('contact')) newMapping.phoneNumber = idx;
      else if (col.includes('linkedin')) newMapping.linkedinUrl = idx;
      else if (col.includes('website') || col.includes('web')) newMapping.websiteUrl = idx;
      else if (col.includes('title') || col.includes('department') || col.includes('role')) newMapping.titleDepartment = idx;
    });

    setCsvMapping(newMapping);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvRawText(text);
      parseCSVData(text);
    };
    reader.readAsText(file);
  };

  const handleCsvPasteChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setCsvRawText(text);
    parseCSVData(text);
  };

  // Import bulk CSV leads
  const handleBulkCSVImport = () => {
    // Validate mapping
    if (csvMapping.fullName === -1 || csvMapping.companyName === -1) {
      setCsvError('Full Name and Company Name fields MUST be mapped to complete CRM bulk import.');
      return;
    }

    let successCount = 0;
    csvRows.forEach((row, rowIdx) => {
      const getVal = (field: string) => {
        const idx = csvMapping[field];
        return idx !== -1 ? row[idx] || '' : '';
      };

      const name = getVal('fullName');
      const company = getVal('companyName');

      if (name.trim() && company.trim()) {
        const leadId = `lead-${Date.now()}-${rowIdx}`;
        const nowISO = new Date().toISOString();

        const lead: Lead = {
          id: leadId,
          fullName: name.trim(),
          companyName: company.trim(),
          location: getVal('location').trim(),
          emailId: getVal('emailId').trim(),
          phoneNumber: getVal('phoneNumber').trim(),
          linkedinUrl: getVal('linkedinUrl').trim(),
          websiteUrl: getVal('websiteUrl').trim(),
          titleDepartment: getVal('titleDepartment').trim(),
          productInterest: [], // parsed can toggle later
          leadStatus: 'Not Answered',
          createdDate: nowISO,
          lastActivityDate: nowISO,
          activityLogs: [
            {
              id: `log-${Date.now()}-bulk-${rowIdx}`,
              timestamp: nowISO,
              message: 'Lead imported in bulk CSV process.',
            },
          ],
          listId: selectedListId,
        };

        onSave(lead);
        successCount++;
      }
    });

    alert(`Successfully imported ${successCount} leads from spreadsheet table.`);
    onClose();
  };

  return (
    <div id="lead-manage-modal-backdrop" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs animate-fade-in">
      <div id="lead-manage-modal-card" className="relative flex h-full max-h-[85vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden transition-all duration-300 animate-slide-up">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
          <div>
            <h2 className="text-sm font-bold tracking-tight text-slate-950 font-sans">
              {initialLead ? 'Edit CRM Lead Profile' : 'Add New CRM Sales Leads'}
            </h2>
            <p className="text-[11px] text-slate-500 font-sans mt-0.5">
              Populate lead fields manually, import database lists, or paste raw text to let AI structure details.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Switcher (Only visible for new records) */}
        {!initialLead && (
          <div className="flex border-b border-slate-200 bg-slate-50/30 px-6">
            <button
              id="tab-btn-manual"
              onClick={() => setActiveTab('manual')}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition cursor-pointer ${
                activeTab === 'manual'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Keyboard size={14} />
              Manual Entry
            </button>
            <button
              id="tab-btn-ai"
              onClick={() => setActiveTab('ai')}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition cursor-pointer ${
                activeTab === 'ai'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Sparkles className="text-amber-500 animate-pulse" size={14} />
              LinkedIn Smart Paste (AI)
            </button>
            <button
              id="tab-btn-csv"
              onClick={() => setActiveTab('csv')}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition cursor-pointer ${
                activeTab === 'csv'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet size={14} />
              Bulk CSV Import
            </button>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/10">
          {aiSuccessMessage && activeTab === 'manual' && (
            <div className="mb-4 flex items-center gap-2 rounded-lg bg-green-50 px-4 py-3 text-xs font-semibold text-green-700 border border-green-100">
              <Check size={16} className="text-green-600" />
              {aiSuccessMessage}
            </div>
          )}

          {/* MANUAL ENTRY TAB */}
          {activeTab === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-6">
              {/* Basic Details Section */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Contact Information</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Full Name *</label>
                    <input
                      id="input-fullName"
                      type="text"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition bg-white"
                      placeholder="e.g., Jane Doe"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Company Name *</label>
                    <input
                      id="input-companyName"
                      type="text"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition bg-white"
                      placeholder="e.g., Stripe Technologies"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Email ID</label>
                    <input
                      id="input-emailId"
                      type="email"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition bg-white"
                      placeholder="e.g., jane@company.com"
                      value={emailId}
                      onChange={(e) => setEmailId(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Phone Number</label>
                    <input
                      id="input-phoneNumber"
                      type="text"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition bg-white"
                      placeholder="e.g., +1 (555) 124-5678"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Location / Territory</label>
                    <input
                      id="input-location"
                      type="text"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition bg-white"
                      placeholder="e.g., Austin, TX or Singapore"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Person Title / Department</label>
                    <input
                      id="input-titleDept"
                      type="text"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition bg-white"
                      placeholder="e.g., CHRO, HR Operations, Head of Rewards"
                      value={titleDepartment}
                      onChange={(e) => setTitleDepartment(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* URL profiles */}
              <div className="space-y-4 pt-4 border-t border-slate-200 animate-fade-in">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Corporate URLs</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">LinkedIn URL</label>
                    <input
                      id="input-linkedinUrl"
                      type="url"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition bg-white"
                      placeholder="https://linkedin.com/in/..."
                      value={linkedinUrl}
                      onChange={(e) => setLinkedinUrl(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Company Website URL</label>
                    <input
                      id="input-websiteUrl"
                      type="url"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition bg-white"
                      placeholder="https://company.com"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Categorization and Segmentation */}
              <div className="space-y-4 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">CRM Classification</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Lead Funnel Status</label>
                    <select
                      id="select-leadStatus"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition bg-white"
                      value={leadStatus}
                      onChange={(e) => setLeadStatus(e.target.value as LeadStatus)}
                    >
                      {LEAD_STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Assign to Segment List</label>
                    <select
                      id="select-segmentList"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition bg-white"
                      value={selectedListId || ''}
                      onChange={(e) => setSelectedListId(e.target.value ? e.target.value : null)}
                    >
                      <option value="">-- No custom list assignment --</option>
                      {lists.map((lst) => (
                        <option key={lst.id} value={lst.id}>
                          {lst.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-2">Product Interests (Select Multiple)</label>
                  <div className="flex flex-wrap gap-2">
                    {PRODUCT_INTEREST_OPTIONS.map((prod) => {
                      const selected = productInterest.includes(prod);
                      return (
                        <button
                          key={prod}
                          type="button"
                          onClick={() => handleProductToggle(prod)}
                          className={`rounded px-3 py-1.5 text-xs font-semibold tracking-tight transition cursor-pointer select-none border ${
                            selected
                              ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {prod}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Sync bottom button */}
              <div className="flex justify-end gap-3 pt-5 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded border border-slate-250 bg-white px-5 py-2 text-xs font-bold text-slate-705 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="btn-save-lead"
                  type="submit"
                  className="rounded bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 hover:shadow-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500 transition cursor-pointer"
                >
                  Save Lead Record
                </button>
              </div>
            </form>
          )}

          {/* AI SMART PASTE TAB */}
          {activeTab === 'ai' && (
            <div className="space-y-5">
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-4">
                <div className="flex gap-2">
                  <Sparkles className="text-blue-600 shrink-0 mt-0.5 animate-pulse" size={16} />
                  <div>
                    <h4 className="text-xs font-bold text-blue-900">Enterprise AI Parsing Agent</h4>
                    <p className="text-[11px] text-blue-700 leading-relaxed mt-0.5">
                      Paste a messy unstructured profile, meeting transcript, bio summary, or LinkedIn copy here.
                      The server-side Gemini intelligence will automatically extract key contact, territory, company name, roles, and product interests instantly.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1.5">Paste Unstructured Text</label>
                <textarea
                  id="ai-smart-textarea"
                  className="w-full min-h-[180px] rounded-lg border border-slate-200 p-4 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition font-mono bg-white"
                  placeholder="Example:
Sarah Jenkins operates as the Vice President of HR at Apex Healthtech located in Boston, MA. You can contact her at sjenkins@apexhealth.com or ring +16175550145. They are heavily interested in launching both a Rewards & Recognition Platform and improving corporate wellness modules next quarter. Her LinkedIn is https://linkedin.com/in/sarah-jenkins-apex and their site is apexhealth.com..."
                  value={aiRawText}
                  onChange={(e) => setAiRawText(e.target.value)}
                />
              </div>

              {aiError && (
                <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-150 p-4 text-xs text-red-700">
                  <AlertCircle size={16} className="text-red-500" />
                  {aiError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-5 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded border border-slate-250 bg-white px-5 py-2 text-xs font-bold text-slate-705 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="btn-trigger-ai-parse"
                  disabled={aiParsing}
                  onClick={handleAISmartParse}
                  className="flex items-center gap-2 rounded bg-blue-650 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white px-5 py-2 text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  {aiParsing ? (
                    <>
                      <Loader2 className="animate-spin text-white" size={14} />
                      AI Parsing lead details...
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} className="text-white" />
                      Start Smart AI Parse
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* BULK CSV IMPORT TAB */}
          {activeTab === 'csv' && (
            <div className="space-y-6">
              <div className="rounded-lg border-2 border-dashed border-slate-300 p-8 text-center bg-slate-50/50 hover:bg-slate-50 transition duration-150">
                <FileSpreadsheet className="mx-auto text-slate-400 mb-2" size={32} />
                <h4 className="text-xs font-bold text-slate-800">Select or Drag a spreadsheet file (.csv)</h4>
                <p className="text-[11px] text-slate-500 mt-1">UTF-8 comma-separated files supported.</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded border border-slate-250 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  Browse Files
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept=".csv"
                  className="hidden"
                />
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest text-slate-400">
                  <span className="bg-white px-2">Or Paste CSV table with header row below</span>
                </div>
              </div>

              <div>
                <textarea
                  id="csv-text-paste"
                  className="w-full min-h-[120px] rounded-lg border border-slate-200 p-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15 transition font-mono bg-white"
                  placeholder='FullName,CompanyName,Location,EmailID,PhoneNumber,TitleDepartment,WebsiteUrl
"Robert Chen","Zetta Global Services","Austin, TX","r_chen@zetta-global.io","+1-512-555-9831","HRBP","zetta-global.io" '
                  value={csvRawText}
                  onChange={handleCsvPasteChange}
                />
              </div>

              {/* Excel Columns Mapping */}
              {csvHeaders.length > 0 && (
                <div className="rounded-lg border border-slate-200 p-4 space-y-4 bg-slate-50/30">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    <Info size={14} className="text-slate-400" />
                    Map CSV Columns to Lead CRM Database Columns
                  </div>

                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Select which column from your excel matches each key lead profile property.
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 bg-white p-3 rounded-lg border border-slate-200">
                    {Object.keys(csvMapping).map((targetField) => {
                      // Human label
                      const label = targetField
                        .replace(/([A-Z])/g, ' $1')
                        .replace(/^./, (str) => str.toUpperCase());
                      
                      const optionalMark = (targetField === 'fullName' || targetField === 'companyName') ? ' *' : '';

                      return (
                        <div key={targetField} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                          <span className="text-[11px] font-bold text-slate-700">{label + optionalMark}</span>
                          <select
                            className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 focus:border-blue-500 focus:outline-hidden bg-white"
                            value={csvMapping[targetField]}
                            onChange={(e) =>
                              setCsvMapping({
                                ...csvMapping,
                                [targetField]: parseInt(e.target.value, 10),
                              })
                            }
                          >
                            <option value={-1}>-- Ignore column --</option>
                            {csvHeaders.map((header, colIdx) => (
                              <option key={colIdx} value={colIdx}>
                                Col {colIdx + 1}: {header}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-[11px] text-slate-500 font-medium">
                    Rows detected: <span className="font-bold text-slate-900">{csvRows.length} rows</span>
                  </p>
                </div>
              )}

              {csvError && (
                <div className="flex items-center gap-2 rounded-lg bg-orange-50 border border-orange-200 p-4 text-xs text-orange-700">
                  <AlertCircle size={14} className="text-orange-500" />
                  {csvError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-5 border-t border-slate-200 font-sans">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded border border-slate-250 bg-white px-5 py-2 text-xs font-bold text-slate-705 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="btn-execute-csv-import"
                  type="button"
                  disabled={csvRows.length === 0}
                  onClick={handleBulkCSVImport}
                  className="rounded bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white disabled:text-slate-400 px-5 py-2 text-xs font-bold transition cursor-pointer"
                >
                  Import {csvRows.length} Row Record(s)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
