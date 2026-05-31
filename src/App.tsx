/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Briefcase,
  Search,
  Plus,
  Settings,
  Database,
  Trash2,
  Calendar,
  AlertTriangle,
  FolderOpen,
  Mail,
  Phone,
  ArrowUpDown,
  ListPlus,
  Filter,
  CheckCircle,
  HelpCircle,
  Eye,
  LogOut,
  ChevronRight,
  ShieldCheck,
  User,
  Clock,
  Sparkles,
  Download,
} from 'lucide-react';

import { Lead, LeadList, ProductInterest, LeadStatus, SupabaseConfig, LEAD_STATUS_OPTIONS } from './types';
import {
  getLeads,
  saveLead,
  deleteLead,
  getLeadLists,
  saveLeadList,
  deleteLeadList,
  evaluateLeadWarnings,
  loadSupabaseConfig,
} from './lib/storage';

import LeadManageModal from './components/LeadManageModal';
import LeadDetailsModal from './components/LeadDetailsModal';
import SupabaseSettingsModal from './components/SupabaseSettingsModal';

export default function App() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [lists, setLists] = useState<LeadList[]>([]);
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>(() => loadSupabaseConfig());

  // Database Connection Indicator
  const [dbSynced, setDbSynced] = useState(false);

  // Layout Filters
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [productFilter, setProductFilter] = useState<string>('ALL');
  const [warningFilter, setWarningFilter] = useState<string>('ALL');

  // Sorting
  const [sortField, setSortField] = useState<keyof Lead>('lastActivityDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Time-Shift Warp Simulator (Rule testing sandbox gadget)
  const [timeWarpDays, setTimeWarpDays] = useState<number>(0);

  // Modal Interactions
  const [activeDetailsLead, setActiveDetailsLead] = useState<Lead | null>(null);
  const [activeEditLead, setActiveEditLead] = useState<Lead | null>(null);
  const [isManageModalOpen, setIsManageModalOpen] = useState(false);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState(false);

  // Custom List Creator Inline State
  const [showNewListForm, setShowNewListForm] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');

  // Hydrate CRM details into state from source
  const loadCRMData = async () => {
    try {
      const records = await getLeads();
      setLeads(records);
      const segments = getLeadLists();
      setLists(segments);
      
      const config = loadSupabaseConfig();
      setSupabaseConfig(config);
      setDbSynced(config.enabled && config.url !== '' && config.anonKey !== '');
    } catch (err) {
      console.error('Failed loading database items', err);
    }
  };

  // CSV Export utility
  const handleExportCSV = (leadsToExport: Lead[], filenameLabel: string) => {
    try {
      // Columns Header Row
      const headers = [
        'Lead ID',
        'Full Name',
        'Company Name',
        'Email Address',
        'Phone Number',
        'Title / Department',
        'Location / Territory',
        'LinkedIn URL',
        'Corporate Website',
        'Lead Status',
        'Assigned List Segment',
        'Products of Interest',
        'Created Date',
        'Last Activity Date',
        'Urgency Warning Status',
        'Urgency Warning Message',
        'Activity Logs & CRM Notes'
      ];

      // Safe escaper for values in CSV format
      const escapeCSV = (val: any): string => {
        if (val === undefined || val === null) return '""';
        // Double up existing quotes and wrap in quotes
        const cleaned = String(val).replace(/"/g, '""');
        return `"${cleaned}"`;
      };

      // Formatter for logs
      const formatLogs = (leadRecord: Lead): string => {
        if (!leadRecord.activityLogs || leadRecord.activityLogs.length === 0) return '';
        return leadRecord.activityLogs
          .slice() // avoid mutating
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()) // latest first
          .map((log) => {
            const d = new Date(log.timestamp);
            const timeLabel = !isNaN(d.getTime()) 
              ? d.toISOString().substring(0, 19).replace('T', ' ')
              : log.timestamp;
            return `[${timeLabel}] ${log.message}`;
          })
          .join('\n');
      };

      // Find the name of any custom segment this lead is in
      const findListSegmentName = (listId?: string | null): string => {
        if (!listId) return 'Unassigned';
        const found = lists.find((l) => l.id === listId);
        return found ? found.name : 'Unknown Segment';
      };

      // Build each lead row
      const rows = leadsToExport.map((lead) => {
        const warn = (lead as any).evaluation || evaluateLeadWarnings(lead, simulatedTimeMs);
        
        return [
          escapeCSV(lead.id),
          escapeCSV(lead.fullName),
          escapeCSV(lead.companyName),
          escapeCSV(lead.emailId),
          escapeCSV(lead.phoneNumber),
          escapeCSV(lead.titleDepartment),
          escapeCSV(lead.location),
          escapeCSV(lead.linkedinUrl),
          escapeCSV(lead.websiteUrl),
          escapeCSV(lead.leadStatus),
          escapeCSV(findListSegmentName(lead.listId)),
          escapeCSV(lead.productInterest ? lead.productInterest.join(', ') : ''),
          escapeCSV(lead.createdDate),
          escapeCSV(lead.lastActivityDate),
          escapeCSV(warn.warningType || 'None'),
          escapeCSV(warn.label || ''),
          escapeCSV(formatLogs(lead))
        ];
      });

      // Construct final CSV document string
      const csvContent = [
        headers.join(','),
        ...rows.map(r => r.join(','))
      ].join('\r\n');

      // Create physical payload blob
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      
      // Temporary download trigger element anchor
      const link = document.createElement('a');
      link.setAttribute('href', url);
      
      // Filename like leads_os_export_all_2026-05-31.csv or leads_os_export_filtered_2026-05-31.csv
      const dateStr = new Date().toISOString().substring(0, 10);
      link.setAttribute('download', `leads_os_export_${filenameLabel}_${dateStr}.csv`);
      link.style.visibility = 'hidden';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      setIsExportDropdownOpen(false);
    } catch (error: any) {
      console.error('Error exporting leads:', error);
      alert('An error occurred while generating the CSV export.');
    }
  };

  useEffect(() => {
    loadCRMData();
  }, [timeWarpDays]);

  // Simulated timestamp based on time warp
  const simulatedTimeMs = useMemo(() => {
    return Date.now() + timeWarpDays * 24 * 60 * 60 * 1000;
  }, [timeWarpDays]);

  // Lead modifications
  const handleSaveLead = async (leadRecord: Lead) => {
    try {
      await saveLead(leadRecord);
      await loadCRMData();
      
      // Keep active details lead model synced if it is currently open
      if (activeDetailsLead && activeDetailsLead.id === leadRecord.id) {
        setActiveDetailsLead(leadRecord);
      }
    } catch (err: any) {
      alert(err.message || 'Error occurred updating lead details.');
    }
  };

  const handleDeleteLead = async (leadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you absolutely sure you wish to permanently delete this lead from LeadOS?')) return;
    try {
      await deleteLead(leadId);
      await loadCRMData();
      if (activeDetailsLead?.id === leadId) {
        setActiveDetailsLead(null);
      }
    } catch (err: any) {
      alert(err.message || 'Failed deleting row.');
    }
  };

  const handleLogActivity = async (leadId: string, messageText: string) => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;

    // Create current activity timestamp honoring selected time warp settings
    const logTimeISO = new Date(Date.now() + timeWarpDays * 24 * 60 * 60 * 1000).toISOString();

    const updatedLogs = [
      ...lead.activityLogs,
      {
        id: `activity-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: logTimeISO,
        message: messageText,
      },
    ];

    const updatedLead: Lead = {
      ...lead,
      activityLogs: updatedLogs,
      lastActivityDate: logTimeISO,
    };

    await handleSaveLead(updatedLead);
  };

  // List Management
  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;

    const newList: LeadList = {
      id: `list-${Date.now()}`,
      name: newListName.trim(),
      description: newListDesc.trim() || undefined,
      createdDate: new Date().toISOString(),
    };

    saveLeadList(newList);
    setNewListName('');
    setNewListDesc('');
    setShowNewListForm(false);
    loadCRMData();
  };

  const handleDeleteList = (listId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this custom list? Included leads will remain active as unassigned.')) return;
    deleteLeadList(listId);
    if (selectedListId === listId) {
      setSelectedListId(null);
    }
    loadCRMData();
  };

  // Apply search query, custom lists, filters, warnings mappings, & sorts
  const processedLeads = useMemo(() => {
    return leads
      .map((lead) => {
        const evaluation = evaluateLeadWarnings(lead, simulatedTimeMs);
        return { ...lead, evaluation };
      })
      .filter((lead) => {
        // 1. Sidebar List assignment filter
        if (selectedListId && lead.listId !== selectedListId) {
          return false;
        }

        // 2. Text Search match
        if (searchQuery.trim() !== '') {
          const query = searchQuery.toLowerCase();
          const matchName = lead.fullName.toLowerCase().includes(query);
          const matchCompany = lead.companyName.toLowerCase().includes(query);
          const matchLoc = lead.location.toLowerCase().includes(query);
          const matchTitle = lead.titleDepartment.toLowerCase().includes(query);
          const matchEmail = lead.emailId.toLowerCase().includes(query);
          if (!matchName && !matchCompany && !matchLoc && !matchTitle && !matchEmail) {
            return false;
          }
        }

        // 3. Status filter
        if (statusFilter !== 'ALL' && lead.leadStatus !== statusFilter) {
          return false;
        }

        // 4. Catalog Product Interest filter
        if (productFilter !== 'ALL' && !lead.productInterest.includes(productFilter as ProductInterest)) {
          return false;
        }

        // 5. Warning / rules filter
        if (warningFilter !== 'ALL') {
          if (warningFilter === 'Contact Again' && lead.evaluation.warningType !== 'Contact Again') {
            return false;
          }
          if (warningFilter === 'Follow Up Now' && lead.evaluation.warningType !== 'Follow Up Now') {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        let valueA = a[sortField];
        let valueB = b[sortField];

        // Format values nicely for comparison string operations
        if (typeof valueA === 'string') valueA = valueA.toLowerCase();
        if (typeof valueB === 'string') valueB = valueB.toLowerCase();

        if (valueA < valueB) return sortOrder === 'asc' ? -1 : 1;
        if (valueA > valueB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
  }, [leads, selectedListId, searchQuery, statusFilter, productFilter, warningFilter, sortField, sortOrder, simulatedTimeMs]);

  // Counts for sidebar quick visibility
  const segmentStats = useMemo(() => {
    const stats: Record<string, number> = { all: leads.length };
    lists.forEach((lst) => {
      stats[lst.id] = leads.filter((lead) => lead.listId === lst.id).length;
    });
    return stats;
  }, [leads, lists]);

  const rulesStats = useMemo(() => {
    const warnings = leads.map((l) => evaluateLeadWarnings(l, simulatedTimeMs));
    return {
      contactAgain: warnings.filter((w) => w.warningType === 'Contact Again').length,
      followUpNow: warnings.filter((w) => w.warningType === 'Follow Up Now').length,
    };
  }, [leads, simulatedTimeMs]);

  // Click sorting helper
  const triggerSort = (field: keyof Lead) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#f8fafc] font-sans text-slate-900 antialiased">
      
      {/* SIDEBAR NAVIGATION PANEL */}
      <aside className="w-60 border-r border-slate-200 bg-white flex flex-col h-full shrink-0 shadow-xs">
        
        {/* App Title Head */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <div className="w-4 h-4 bg-white rounded-sm rotate-45"></div>
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-800 font-sans">LeadOS</span>
          </div>

          {/* Database indicator */}
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[9px] font-semibold ${
            dbSynced 
              ? 'bg-blue-50 text-blue-700 border border-blue-100' 
              : 'bg-slate-100 text-slate-500 border border-slate-200'
          }`}>
            <Database size={10} />
            {dbSynced ? 'Supabase' : 'Local'}
          </span>
        </div>

        {/* Sidebar Nav Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          
          {/* Default list selections */}
          <div className="space-y-1">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-2 mb-2">My CRM Segments</h4>
            
            <button
              onClick={() => setSelectedListId(null)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-semibold tracking-tight transition cursor-pointer select-none ${
                selectedListId === null
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2">
                <FolderOpen size={14} className={selectedListId === null ? 'text-blue-600' : 'text-slate-400'} />
                All Accounts
              </span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                selectedListId === null ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'
              }`}>
                {segmentStats.all}
              </span>
            </button>
          </div>

          {/* User Custom list selections */}
          <div className="space-y-1">
            <div className="flex items-center justify-between px-2 mb-2">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Custom Sales Lists</h4>
              <button
                onClick={() => setShowNewListForm(!showNewListForm)}
                className="text-slate-400 hover:text-slate-900 transition rounded p-0.5"
                title="Create Segment"
              >
                <Plus size={14} />
              </button>
            </div>

            {/* List creation drawer form inline */}
            <AnimatePresence>
              {showNewListForm && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleCreateList}
                  className="px-3 py-2.5 rounded-xl border border-slate-250 bg-slate-50/50 space-y-2 mb-2 overflow-hidden"
                >
                  <input
                    type="text"
                    required
                    placeholder="List Name (e.g. Q4 High Priority)"
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-900 bg-white focus:outline-hidden focus:border-blue-500"
                    value={newListName}
                    onChange={(e) => setNewListName(e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Brief description"
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-500 bg-white focus:outline-hidden focus:border-blue-500"
                    value={newListDesc}
                    onChange={(e) => setNewListDesc(e.target.value)}
                  />
                  <div className="flex justify-end gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowNewListForm(false)}
                      className="rounded px-2  py-1 text-[10px] text-slate-500 hover:bg-slate-200 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded bg-blue-600 text-white px-2.5 py-1 text-[10px] font-semibold hover:bg-blue-700 transition"
                    >
                      Create
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {lists.length > 0 ? (
              <div className="space-y-1">
                {lists.map((lst) => {
                  const isActive = selectedListId === lst.id;
                  return (
                    <div
                      key={lst.id}
                      onClick={() => setSelectedListId(lst.id)}
                      className={`group w-full flex items-center justify-between px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition select-none ${
                        isActive
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate pr-2">
                        <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-blue-500' : 'bg-slate-400 group-hover:bg-slate-900'} shrink-0`} />
                        <span className="truncate" title={lst.description}>{lst.name}</span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`text-[9px] px-1 py-0.5 rounded-sm font-semibold ${isActive ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>
                          {segmentStats[lst.id] || 0}
                        </span>
                        <button
                          onClick={(e) => handleDeleteList(lst.id, e)}
                          className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 p-0.5 rounded transition"
                          title="Delete list"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 px-3 py-1 bg-slate-50/20 rounded-lg">No custom segmented lists.</p>
            )}
          </div>

          {/* Quick Stats Summary and Warnings Rules triggers */}
          <div className="space-y-2">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-2 mb-2">Rules Violations</h4>
            
            <button
              onClick={() => setWarningFilter(warningFilter === 'Follow Up Now' ? 'ALL' : 'Follow Up Now')}
              className={`w-full flex items-center justify-between px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                warningFilter === 'Follow Up Now' ? 'bg-red-50 text-red-700 border border-red-100' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2 truncate font-medium">
                <span className="h-2 w-2 rounded-full bg-orange-500 shrink-0 animate-pulse" />
                Follow Up Now
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-red-100 text-red-700">
                {rulesStats.followUpNow}
              </span>
            </button>

            <button
              onClick={() => setWarningFilter(warningFilter === 'Contact Again' ? 'ALL' : 'Contact Again')}
              className={`w-full flex items-center justify-between px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                warningFilter === 'Contact Again' ? 'bg-amber-50 text-amber-700 border border-amber-100' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2 truncate font-medium">
                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                Contact Again
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-700">
                {rulesStats.contactAgain}
              </span>
            </button>
          </div>
        </div>

        {/* TIME WARP SIMULATOR BOTTOM CARD PANEL (Craft element!) */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 font-mono">
            <span className="flex items-center gap-1">
              <Clock size={12} />
              Simulate Days Elapsed
            </span>
          </div>
          
          <div className="grid grid-cols-3 gap-1 text-center font-semibold text-[11px]">
            <button
              onClick={() => setTimeWarpDays(0)}
              className={`rounded-md py-1 transition cursor-pointer ${
                timeWarpDays === 0
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white hover:bg-slate-50 border border-slate-200 text-slate-600'
              }`}
            >
              Today
            </button>
            <button
              onClick={() => setTimeWarpDays(2)}
              className={`rounded-md py-1 transition cursor-pointer ${
                timeWarpDays === 2
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white hover:bg-slate-50 border border-slate-200 text-slate-600'
              }`}
            >
              +2 Days
            </button>
            <button
              onClick={() => setTimeWarpDays(4)}
              className={`rounded-md py-1 transition cursor-pointer ${
                timeWarpDays === 4
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white hover:bg-slate-50 border border-slate-200 text-slate-600'
              }`}
            >
              +4 Days
            </button>
          </div>
          <p className="text-[9px] text-slate-450 mt-2 text-center leading-normal">
            Advancing days triggers real-time follow-up and warning tags.
          </p>
        </div>

        {/* Settings Button */}
        <div className="p-4 border-t border-slate-100 bg-white flex items-center justify-between">
          <button
            onClick={() => setIsSupabaseModalOpen(true)}
            className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-900 transition font-semibold cursor-pointer"
          >
            <Settings size={14} className="text-slate-400" />
            CRM Database Settings
          </button>
        </div>
      </aside>

      {/* PRIMARY CRM DISPLAY WORKSPACE */}
      <main className="flex-1 flex flex-col h-full overflow-hidden bg-[#f8fafc]">
        
        {/* Top Header Controls Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between shrink-0 shadow-xs z-10">
          
          {/* Quick Info & Active lists Title */}
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-800">
              {(() => {
                if (selectedListId) {
                  const activeList = lists.find((l) => l.id === selectedListId);
                  return activeList ? activeList.name : 'Custom List Segment';
                }
                return 'LeadOS Pipeline Accounts';
              })()}
            </h1>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Enterprise workflow pipeline. <span className="font-semibold text-slate-700">{processedLeads.length} record(s)</span> filtered.
            </p>
          </div>

          {/* Quick Lead Action buttons */}
          <div className="flex items-center gap-2">
            <button
              id="btn-open-supabase-direct"
              onClick={() => setIsSupabaseModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition cursor-pointer"
            >
              <Database size={13} className="text-slate-400" />
              Configure DB
            </button>
            
            {/* Export Dropdown Button */}
            <div className="relative">
              <button
                id="btn-export-leads-dropdown-toggle"
                onClick={() => setIsExportDropdownOpen(!isExportDropdownOpen)}
                className="inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition cursor-pointer"
              >
                <Download size={13} className="text-slate-400" />
                Export CRM Data
              </button>
              
              {isExportDropdownOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-10" 
                    onClick={() => setIsExportDropdownOpen(false)} 
                  />
                  <div className="absolute right-0 mt-2 w-56 rounded-lg border border-slate-200 bg-white shadow-lg py-1 z-20 animate-fade-in">
                    <div className="px-3.5 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100">
                      Export Segment Format
                    </div>
                    
                    {/* Option 1: Export Currently Filtered Set */}
                    <button
                      onClick={() => handleExportCSV(processedLeads, 'filtered')}
                      className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition flex flex-col cursor-pointer"
                    >
                      <span className="font-semibold text-xs">Export Active Filtered List</span>
                      <span className="text-[10px] text-slate-400 mt-0.5">
                        Downloads {processedLeads.length} currently filtered record{processedLeads.length === 1 ? '' : 's'}
                      </span>
                    </button>
                    
                    {/* Option 2: Export All Leads */}
                    <button
                      onClick={() => {
                        const allWithEvaluations = leads.map(l => ({
                          ...l,
                          evaluation: evaluateLeadWarnings(l, simulatedTimeMs)
                        }));
                        handleExportCSV(allWithEvaluations, 'all');
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 border-t border-slate-100 transition flex flex-col cursor-pointer"
                    >
                      <span className="font-semibold text-xs">Export All CRM Datasets</span>
                      <span className="text-[10px] text-slate-400 mt-0.5">
                        Downloads all {leads.length} record{leads.length === 1 ? '' : 's'} in the local/cloud cluster
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>

            <button
              id="btn-open-create-lead"
              onClick={() => {
                setActiveEditLead(null);
                setIsManageModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md text-white bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-200 px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer"
            >
              <Plus size={14} />
              Add Pipeline Lead
            </button>
          </div>
        </header>

        {/* Dynamic CRM Metrics Row (Sleek Theme) */}
        <div className="px-8 pt-6 grid grid-cols-4 gap-4 shrink-0">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Leads</div>
            <div className="text-2xl font-bold text-slate-850 mt-1">{leads.length}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="text-[10px] font-bold text-red-500 uppercase tracking-widest">Urgent Follow-Up</div>
            <div className={`text-2xl font-bold mt-1 ${rulesStats.followUpNow > 0 ? 'text-red-600' : 'text-slate-800'}`}>
              {rulesStats.followUpNow}
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs font-sans">
            <div className="text-[10px] font-bold text-amber-500 uppercase tracking-widest">Needs Attention</div>
            <div className={`text-2xl font-bold mt-1 ${rulesStats.contactAgain > 0 ? 'text-amber-600' : 'text-slate-800'}`}>
              {rulesStats.contactAgain}
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">Meetings Set</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              {leads.filter((l) => l.leadStatus === 'Meeting Set').length}
            </div>
          </div>
        </div>

        {/* CRM FILTERS PANEL */}
        <section className="bg-white border border-slate-250 rounded-xl mx-8 mt-6 mb-2 px-6 py-3.5 flex flex-wrap gap-4 items-center justify-between shadow-xs">
          
          {/* Search box & Dropdowns */}
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
            
            {/* Search inputs */}
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3.5 top-2.5 text-slate-400 pointer-events-none" size={14} />
              <input
                id="search-leads-input"
                type="text"
                placeholder="Search leads by name, company, or title..."
                className="w-full pl-10 pr-4 py-1.5 text-sm bg-slate-100 border-transparent rounded-full focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-hidden transition-all text-slate-900 border border-slate-100"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* Status Class filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</span>
              <select
                id="filter-status-select"
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="Not Answered">Not Answered (New)</option>
                <option value="Had a Conversation">Had a Conversation</option>
                <option value="Mailed">Mailed</option>
                <option value="Follow Up Stage (Nurturing)">Follow Up (Nurturing)</option>
                <option value="Meeting Set">Meeting Set</option>
                <option value="Not Interested">Not Interested</option>
              </select>
            </div>

            {/* Catalog Products Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Product</span>
              <select
                id="filter-product-select"
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
              >
                <option value="ALL">All Products</option>
                <option value="Rewards & Recognition Platform">Rewards & Recognition Platform</option>
                <option value="Sales Incentives Platform">Sales Incentives Platform</option>
                <option value="Multi Wallet Visa Cards">Multi Wallet Visa Cards</option>
                <option value="Wellness Platform">Wellness Platform</option>
              </select>
            </div>
          </div>

          {/* Quick active resets */}
          {(searchQuery || statusFilter !== 'ALL' || productFilter !== 'ALL' || warningFilter !== 'ALL') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
                setProductFilter('ALL');
                setWarningFilter('ALL');
              }}
              className="text-xs text-blue-600 hover:text-blue-700 font-semibold underline underline-offset-2 transition"
            >
              Reset view filters
            </button>
          )}
        </section>

        {/* HIGH SPEED DOCK TABLE SCREEN FOR CORE LEADS DATA */}
        <section className="bg-white border border-slate-200 rounded-xl flex-1 flex flex-col overflow-hidden shadow-sm mx-8 mb-8">
          {processedLeads.length > 0 ? (
            <div className="min-w-full inline-block align-middle flex-1 overflow-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left border-collapse table-fixed">
                <thead className="bg-slate-50/80 sticky top-0 z-10 border-b border-slate-200 backdrop-blur-xs">
                  <tr>
                    <th scope="col" className="w-[18%] px-6 py-3.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 cursor-pointer select-none" onClick={() => triggerSort('fullName')}>
                      <div className="flex items-center gap-1 hover:text-slate-700 transition">
                        Full Name
                        <ArrowUpDown size={10} />
                      </div>
                    </th>
                    <th scope="col" className="w-[20%] px-4 py-3.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 cursor-pointer select-none" onClick={() => triggerSort('companyName')}>
                      <div className="flex items-center gap-1 hover:text-slate-700 transition">
                        Company & Title
                        <ArrowUpDown size={10} />
                      </div>
                    </th>
                    <th scope="col" className="w-[18%] px-4 py-3.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Connections
                    </th>
                    <th scope="col" className="w-[14%] px-4 py-3.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Products Interest
                    </th>
                    <th scope="col" className="w-[16%] px-6 py-3.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 cursor-pointer select-none" onClick={() => triggerSort('lastActivityDate')}>
                      <div className="flex items-center gap-1 hover:text-slate-700 transition">
                        Status / Urgency Warning
                        <ArrowUpDown size={10} />
                      </div>
                    </th>
                    <th scope="col" className="w-[14%] px-4 py-3.5 text-right text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Actions
                    </th>
                  </tr>
                </thead>
                
                <tbody className="divide-y divide-slate-100 bg-white">
                  {processedLeads.map((lead) => {
                    const warn = lead.evaluation;
                    
                    // Row Color Mapping based on Status / Urgency Warnings
                    let rowBgClass = 'hover:bg-slate-50/50';
                    let statusColorText = 'bg-slate-50 text-slate-600 border border-slate-200';
                    
                    if (lead.leadStatus === 'Meeting Set') {
                      rowBgClass = 'bg-emerald-50/10 hover:bg-emerald-50/20'; // Green row
                      statusColorText = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
                    } else if (lead.leadStatus === 'Not Interested') {
                      rowBgClass = 'bg-slate-50/40 hover:bg-slate-100/30'; // Dark Grey row
                      statusColorText = 'bg-slate-100 text-slate-500 border border-slate-200';
                    } else if (warn.warningType === 'Follow Up Now') {
                      rowBgClass = 'bg-red-50/20 hover:bg-red-50/40'; // Red row
                      statusColorText = 'bg-red-100 text-red-700 border border-red-200 font-semibold';
                    } else if (warn.warningType === 'Contact Again') {
                      rowBgClass = 'bg-amber-50/15 hover:bg-amber-50/30'; // Yellow row
                      statusColorText = 'bg-amber-100 text-amber-700 border border-amber-200 font-semibold';
                    } else if (lead.leadStatus === 'Had a Conversation' || lead.leadStatus === 'Mailed' || lead.leadStatus === 'Follow Up Stage (Nurturing)') {
                      rowBgClass = 'bg-blue-50/10 hover:bg-blue-50/20'; // Blue row
                      statusColorText = 'bg-blue-50 text-blue-700 border border-blue-200';
                    }
 
                    return (
                      <tr
                        key={lead.id}
                        onClick={() => setActiveDetailsLead(lead)}
                        className={`transition duration-100 cursor-pointer ${rowBgClass}`}
                      >
                        {/* Name Column */}
                        <td className="px-6 py-4 truncate">
                          <div className="font-semibold text-slate-900 font-sans tracking-tight truncate" title={lead.fullName}>
                            {lead.fullName}
                          </div>
                          {lead.location ? (
                            <span className="text-[11px] text-slate-400 block mt-0.5 truncate">{lead.location}</span>
                          ) : (
                            <span className="text-[11px] text-slate-300 block mt-0.5 font-sans">No location</span>
                          )}
                        </td>
 
                        {/* Company & Role Column */}
                        <td className="px-4 py-4 truncate">
                          <div className="font-semibold text-slate-850 font-sans truncate" title={lead.companyName}>
                            {lead.companyName}
                          </div>
                          <span className="text-xs text-slate-500 block mt-0.5 truncate" title={lead.titleDepartment}>
                            {lead.titleDepartment || 'Representative'}
                          </span>
                        </td>
 
                        {/* Connections profiles Column */}
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-1.5 text-xs text-slate-650">
                            {lead.emailId && (
                              <a
                                href={`mailto:${lead.emailId}`}
                                onClick={(e) => e.stopPropagation()}
                                className="p-1 rounded bg-slate-50 text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition inline-block"
                                title={lead.emailId}
                              >
                                <Mail size={12} />
                              </a>
                            )}
                            {lead.phoneNumber && (
                              <a
                                href={`tel:${lead.phoneNumber}`}
                                onClick={(e) => e.stopPropagation()}
                                className="p-1 rounded bg-slate-50 text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition inline-block"
                                title={lead.phoneNumber}
                              >
                                <Phone size={12} />
                              </a>
                            )}
                            {lead.linkedinUrl && (
                              <a
                                href={lead.linkedinUrl}
                                target="_blank"
                                referrerPolicy="no-referrer"
                                onClick={(e) => e.stopPropagation()}
                                className="p-1 rounded bg-blue-550 text-blue-600 hover:bg-blue-100 border border-blue-100/80 transition inline-block"
                                title="Open LinkedIn Profile"
                              >
                                <User size={12} />
                              </a>
                            )}
                          </div>
                        </td>
 
                        {/* Products interests */}
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-1 max-h-[64px] overflow-hidden">
                            {lead.productInterest && lead.productInterest.length > 0 ? (
                                lead.productInterest.slice(0, 2).map((prod) => (
                                  <span key={prod} className="inline-flex rounded-md bg-slate-100/60 border border-slate-200 px-1.5 py-0.5 text-[9px] text-slate-500 truncate max-w-[120px]" title={prod}>
                                    {prod.replace(' Platform', '').replace(' Cards', '')}
                                  </span>
                                ))
                            ) : (
                              <span className="text-[10px] text-slate-450">Unspecified</span>
                            )}
                            {lead.productInterest && lead.productInterest.length > 2 && (
                              <span className="inline-flex rounded-md bg-slate-100 px-1 py-0.5 text-[9px] text-slate-500 font-bold">
                                +{lead.productInterest.length - 2}
                              </span>
                            )}
                          </div>
                        </td>
 
                        {/* Warnings / Status Column */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1 items-start">
                            {/* Warnings overrides if active */}
                            {warn.warningType === 'Follow Up Now' && (
                              <span className="inline-flex items-center gap-1 rounded bg-red-600 px-2.5 py-0.5 text-[9px] font-black text-white uppercase tracking-wider animate-pulse shadow-xs">
                                <AlertTriangle size={10} />
                                Follow Up Now
                              </span>
                            )}
                            {warn.warningType === 'Contact Again' && (
                              <span className="inline-flex items-center gap-1 rounded bg-amber-500 px-2.5 py-0.5 text-[9px] font-black text-white uppercase tracking-wider shadow-xs">
                                <AlertTriangle size={10} />
                                Contact Again
                              </span>
                            )}
                            
                            {/* Status Pills as Interactive Select Dropdown */}
                            <select
                              value={lead.leadStatus}
                              onClick={(e) => e.stopPropagation()}
                              onChange={async (e) => {
                                e.stopPropagation();
                                const newStatus = e.target.value as LeadStatus;
                                await handleSaveLead({
                                  ...lead,
                                  leadStatus: newStatus,
                                });
                              }}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-tight transition cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 font-sans border appearance-none max-w-[150px] inline-block ${statusColorText}`}
                              style={{
                                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor' stroke-width='2.5'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' d='M19 9l-7 7-7-7' /%3E%3C/svg%3E")`,
                                backgroundPosition: 'right 6px center',
                                backgroundRepeat: 'no-repeat',
                                backgroundSize: '10px',
                                paddingRight: '20px',
                              }}
                            >
                              {LEAD_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt} className="bg-white text-slate-800 font-medium text-xs">
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
 
                        {/* Row Actions */}
                        <td className="px-4 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              id={`btn-view-${lead.id}`}
                              onClick={() => setActiveDetailsLead(lead)}
                              className="p-1 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-900 transition"
                              title="Details Flow & logs"
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              id={`btn-edit-${lead.id}`}
                              onClick={() => {
                                setActiveEditLead(lead);
                                setIsManageModalOpen(true);
                              }}
                              className="p-1 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-900 transition"
                              title="Edit Details Record"
                            >
                              <Settings size={14} />
                            </button>
                            <button
                              onClick={(e) => handleDeleteLead(lead.id, e)}
                              className="p-1 rounded-md hover:bg-red-50 text-slate-300 hover:text-red-600 transition"
                              title="Delete Lead"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-20 px-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-50 text-gray-450 border border-gray-100 mx-auto mb-3">
                <Briefcase size={20} />
              </span>
              <h3 className="text-sm font-semibold text-gray-950 font-sans">No Sales Pipeline Leads Found</h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto leading-normal">
                There are no currently tracked records reflecting selected criteria. Click "Add Pipeline Lead" to inject manually or import tables.
              </p>
            </div>
          )}
        </section>
      </main>

      {/* MODALS GATEWAY LISTINGS */}
      
      {/* Lead Create / Edit Modal Container */}
      {isManageModalOpen && (
        <LeadManageModal
          isOpen={isManageModalOpen}
          onClose={() => {
            setIsManageModalOpen(false);
            setActiveEditLead(null);
          }}
          onSave={handleSaveLead}
          lists={lists}
          initialLead={activeEditLead}
        />
      )}

      {/* Lead Chronological Details Container */}
      {activeDetailsLead && (
        <LeadDetailsModal
          isOpen={!!activeDetailsLead}
          lead={activeDetailsLead}
          onClose={() => setActiveDetailsLead(null)}
          onLogActivity={handleLogActivity}
          simulatedTimeMs={simulatedTimeMs}
        />
      )}

      {/* Cloud Database Integration Modal Container */}
      {isSupabaseModalOpen && (
        <SupabaseSettingsModal
          isOpen={isSupabaseModalOpen}
          onClose={() => setIsSupabaseModalOpen(false)}
          onSave={(config) => {
            setSupabaseConfig(config);
            setDbSynced(config.enabled && config.url !== '' && config.anonKey !== '');
          }}
        />
      )}
    </div>
  );
}
