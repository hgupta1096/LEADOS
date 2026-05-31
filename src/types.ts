/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ProductInterest =
  | 'Rewards & Recognition Platform'
  | 'Sales Incentives Platform'
  | 'Multi Wallet Visa Cards'
  | 'Wellness Platform';

export type LeadStatus =
  | 'Not Answered'
  | 'Had a Conversation'
  | 'Mailed'
  | 'Follow Up Stage (Nurturing)'
  | 'Meeting Set'
  | 'Not Interested';

export interface ActivityLog {
  id: string;
  timestamp: string;
  message: string;
}

export interface Lead {
  id: string;
  fullName: string;
  companyName: string;
  location: string;
  emailId: string;
  phoneNumber: string;
  linkedinUrl: string;
  websiteUrl: string;
  titleDepartment: string;
  productInterest: ProductInterest[];
  leadStatus: LeadStatus;
  createdDate: string;
  lastActivityDate: string;
  activityLogs: ActivityLog[];
  listId?: string | null;
}

export interface LeadList {
  id: string;
  name: string;
  description?: string;
  createdDate: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
}

export const PRODUCT_INTEREST_OPTIONS: ProductInterest[] = [
  'Rewards & Recognition Platform',
  'Sales Incentives Platform',
  'Multi Wallet Visa Cards',
  'Wellness Platform'
];

export const LEAD_STATUS_OPTIONS: LeadStatus[] = [
  'Not Answered',
  'Had a Conversation',
  'Mailed',
  'Follow Up Stage (Nurturing)',
  'Meeting Set',
  'Not Interested'
];
