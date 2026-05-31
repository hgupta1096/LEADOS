/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Lead, LeadList, SupabaseConfig, ProductInterest, LeadStatus } from '../types';

const STORAGE_KEYS = {
  LEADS: 'lead_os_leads',
  LISTS: 'lead_os_lists',
  SUPABASE_CONFIG: 'lead_os_supabase_config',
};

// High-fidelity precompiled mock leads so the user has beautiful interactive data instantly
const DEFAULT_LEADS: Lead[] = [
  {
    id: 'lead-1',
    fullName: 'Sarah Jenkins',
    companyName: 'Apex Healthtech',
    location: 'Boston, MA',
    emailId: 'sjenkins@apexhealth.com',
    phoneNumber: '+1-617-555-0145',
    linkedinUrl: 'https://linkedin.com/in/sarah-jenkins-apex',
    websiteUrl: 'https://apexhealth.com',
    titleDepartment: 'VP of Benefits & HR Ops',
    productInterest: ['Rewards & Recognition Platform', 'Wellness Platform'],
    leadStatus: 'Not Answered',
    // Created 3 days ago, no activity logs -> Rule 1 should trigger "Contact Again" after 2 days
    createdDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    lastActivityDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    activityLogs: [
      {
        id: 'log-1-0',
        timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        message: 'Lead ingested automatically via LinkedIn Sales Navigator.',
      }
    ],
    listId: 'list-enterprise',
  },
  {
    id: 'lead-2',
    fullName: 'Robert Chen',
    companyName: 'Zetta Global Services',
    location: 'Austin, TX',
    emailId: 'r_chen@zetta-global.io',
    phoneNumber: '+1-512-555-9831',
    linkedinUrl: 'https://linkedin.com/in/robertchen-global',
    websiteUrl: 'https://zetta-global.io',
    titleDepartment: 'HRBP - Rewards Program',
    productInterest: ['Sales Incentives Platform', 'Multi Wallet Visa Cards'],
    leadStatus: 'Had a Conversation',
    // Conversation happened 5 days ago, NO call logs since -> Rule 2 should trigger yellow/red "Follow Up Now" after 4 days
    createdDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    lastActivityDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    activityLogs: [
      {
        id: 'log-2-0',
        timestamp: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
        message: 'Lead created.',
      },
      {
        id: 'log-2-1',
        timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
        message: 'Call logged: Robert was interested in corporate incentive solutions. Requested a quotation on Multi Wallet cards.',
      }
    ],
    listId: 'list-enterprise',
  },
  {
    id: 'lead-3',
    fullName: 'Amanda Sterling',
    companyName: 'Finatech Software',
    location: 'London, UK',
    emailId: 'amanda.sterling@finatech.co.uk',
    phoneNumber: '+44-20-7946-0958',
    linkedinUrl: 'https://linkedin.com/in/amanda-sterling-rewards',
    websiteUrl: 'https://finatech.co.uk',
    titleDepartment: 'Chief Human Resources Officer (CHRO)',
    productInterest: ['Rewards & Recognition Platform'],
    leadStatus: 'Meeting Set',
    // Meeting Set -> Rule 3 says no follow-up warnings should show, regardless of days elapsed
    createdDate: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
    lastActivityDate: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
    activityLogs: [
      {
        id: 'log-3-0',
        timestamp: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
        message: 'Discovery call held, meeting set for next Monday to pitch the wellness suites.',
      }
    ],
    listId: 'list-tech-q4',
  },
  {
    id: 'lead-4',
    fullName: 'Karan Malhotra',
    companyName: 'Blink Logistics',
    location: 'Mumbai, IN',
    emailId: 'karan@blinklogistics.com',
    phoneNumber: '+91-98200-11223',
    linkedinUrl: 'https://linkedin.com/in/karan-malhotra-blink',
    websiteUrl: 'https://blinklogistics.com',
    titleDepartment: 'HR Operations Lead',
    productInterest: ['Multi Wallet Visa Cards'],
    leadStatus: 'Not Answered',
    // Created today -> No warning flags yet, active Gray row
    createdDate: new Date().toISOString(),
    lastActivityDate: new Date().toISOString(),
    activityLogs: [
      {
        id: 'log-4-0',
        timestamp: new Date().toISOString(),
        message: 'Lead setup: newly added via raw LinkedIn AI Paste.',
      }
    ],
    listId: null,
  },
];

const DEFAULT_LISTS: LeadList[] = [
  {
    id: 'list-enterprise',
    name: 'Enterprise Prospects',
    description: 'Tier 1 accounts with headcount > 2000',
    createdDate: new Date().toISOString(),
  },
  {
    id: 'list-tech-q4',
    name: 'Tech Q4 Accounts',
    description: 'High priority tech verticals closing before year end',
    createdDate: new Date().toISOString(),
  },
];

let cachedSupabase: SupabaseClient | null = null;

function getSupabaseClient(config: SupabaseConfig): SupabaseClient | null {
  if (!config.enabled || !config.url || !config.anonKey) {
    cachedSupabase = null;
    return null;
  }
  if (!cachedSupabase) {
    try {
      cachedSupabase = createClient(config.url, config.anonKey);
    } catch (e) {
      console.error('Failed to create Supabase client', e);
      cachedSupabase = null;
    }
  }
  return cachedSupabase;
}

export function loadSupabaseConfig(): SupabaseConfig {
  const data = localStorage.getItem(STORAGE_KEYS.SUPABASE_CONFIG);
  if (data) {
    try {
      return JSON.parse(data);
    } catch {
      // fallback
    }
  }
  return { url: '', anonKey: '', enabled: false };
}

export function saveSupabaseConfig(config: SupabaseConfig) {
  localStorage.setItem(STORAGE_KEYS.SUPABASE_CONFIG, JSON.stringify(config));
  cachedSupabase = null; // force re-instantiation
}

// Leads Operations
export async function getLeads(): Promise<Lead[]> {
  const config = loadSupabaseConfig();
  const supabase = getSupabaseClient(config);

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('leads')
        .select('*')
        .order('createdDate', { ascending: false });

      if (error) throw error;
      if (data) {
        // Map postgres shape back to JS Lead structure (eg, array stored as jsonb or postgres arrays)
        return data.map((d: any) => ({
          ...d,
          productInterest: Array.isArray(d.productInterest) ? d.productInterest : JSON.parse(d.productInterest || '[]'),
          activityLogs: Array.isArray(d.activityLogs) ? d.activityLogs : JSON.parse(d.activityLogs || '[]'),
        }));
      }
    } catch (err) {
      console.error('Failed fetching leads from Supabase, falling back to local', err);
    }
  }

  // Fallback to localStorage
  const localData = localStorage.getItem(STORAGE_KEYS.LEADS);
  if (localData) {
    try {
      return JSON.parse(localData);
    } catch {
      // corrupt data resets
    }
  }

  // Write default set to localStorage on first access
  localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify(DEFAULT_LEADS));
  return DEFAULT_LEADS;
}

export async function saveLead(lead: Lead): Promise<void> {
  const config = loadSupabaseConfig();
  const supabase = getSupabaseClient(config);

  // Always write locally for fast, reliable UI
  const leads = await getLeads();
  const existingIndex = leads.findIndex((l) => l.id === lead.id);
  if (existingIndex >= 0) {
    leads[existingIndex] = lead;
  } else {
    leads.unshift(lead);
  }
  localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify(leads));

  // Sync to Supabase
  if (supabase) {
    try {
      // Format properties for Postgres JSON compatibility
      const { error } = await supabase.from('leads').upsert({
        id: lead.id,
        fullName: lead.fullName,
        companyName: lead.companyName,
        location: lead.location,
        emailId: lead.emailId,
        phoneNumber: lead.phoneNumber,
        linkedinUrl: lead.linkedinUrl,
        websiteUrl: lead.websiteUrl,
        titleDepartment: lead.titleDepartment,
        productInterest: lead.productInterest, // Supabase maps jsonb or array type
        leadStatus: lead.leadStatus,
        createdDate: lead.createdDate,
        lastActivityDate: lead.lastActivityDate,
        activityLogs: lead.activityLogs,
        listId: lead.listId || null,
      });
      if (error) throw error;
    } catch (err) {
      console.error('Failed syncing lead to Supabase', err);
      throw new Error('Local update saved, but Supabase sync failed. Verify network or database table structure.');
    }
  }
}

export async function deleteLead(leadId: string): Promise<void> {
  const config = loadSupabaseConfig();
  const supabase = getSupabaseClient(config);

  const leads = await getLeads();
  const filtered = leads.filter((l) => l.id !== leadId);
  localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify(filtered));

  if (supabase) {
    try {
      const { error } = await supabase.from('leads').delete().eq('id', leadId);
      if (error) throw error;
    } catch (err) {
      console.error('Failed deleting lead from Supabase', err);
      throw new Error('Local item deleted, but sync with Supabase failed.');
    }
  }
}

// Custom lists segment management
export function getLeadLists(): LeadList[] {
  const localData = localStorage.getItem(STORAGE_KEYS.LISTS);
  if (localData) {
    try {
      return JSON.parse(localData);
    } catch {
      // fallback
    }
  }

  localStorage.setItem(STORAGE_KEYS.LISTS, JSON.stringify(DEFAULT_LISTS));
  return DEFAULT_LISTS;
}

export function saveLeadList(list: LeadList): void {
  const lists = getLeadLists();
  const existingIndex = lists.findIndex((l) => l.id === list.id);
  if (existingIndex >= 0) {
    lists[existingIndex] = list;
  } else {
    lists.push(list);
  }
  localStorage.setItem(STORAGE_KEYS.LISTS, JSON.stringify(lists));
}

export function deleteLeadList(listId: string): void {
  const lists = getLeadLists();
  const filtered = lists.filter((l) => l.id !== listId);
  localStorage.setItem(STORAGE_KEYS.LISTS, JSON.stringify(filtered));

  // Nullify lead list references pointing here
  const localLeads = localStorage.getItem(STORAGE_KEYS.LEADS);
  if (localLeads) {
    try {
      const leads: Lead[] = JSON.parse(localLeads);
      const updated = leads.map((l) => {
        if (l.listId === listId) {
          return { ...l, listId: null };
        }
        return l;
      });
      localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify(updated));
    } catch {
      // fallback
    }
  }
}

// Rule warning calculations
// Let's take an input targetTime (simulation offset supported!)
export interface LeadWarning {
  warningType: 'Contact Again' | 'Follow Up Now' | null;
  urgency: 'high' | 'medium' | 'default';
  label: string;
}

export function evaluateLeadWarnings(lead: Lead, simulatedCurrentTimeMs?: number): LeadWarning {
  const now = simulatedCurrentTimeMs || Date.now();
  const lastActivityMs = new Date(lead.lastActivityDate).getTime();
  const diffInDays = (now - lastActivityMs) / (1000 * 60 * 60 * 24);

  // Rule 3: Meeting Set leads should remain visible without follow-up warnings.
  if (lead.leadStatus === 'Meeting Set') {
    return { warningType: null, urgency: 'default', label: 'Meeting Set' };
  }

  if (lead.leadStatus === 'Not Interested') {
    return { warningType: null, urgency: 'default', label: 'Not Interested' };
  }

  // Rule 1: if a lead remains in "Not Answered" status for 2 days without activity, show warning "Contact Again" (Medium urgency)
  if (lead.leadStatus === 'Not Answered' && diffInDays >= 2) {
    return { warningType: 'Contact Again', urgency: 'medium', label: 'Contact Again' };
  }

  // Rule 2: if no new call/update log has been added for 4 days after the last activity
  // and status is not Meeting Set or Not Interested -> show "Follow Up Now" (High urgency)
  if (diffInDays >= 4) {
    return { warningType: 'Follow Up Now', urgency: 'high', label: 'Follow Up Now' };
  }

  return { warningType: null, urgency: 'default', label: lead.leadStatus };
}
