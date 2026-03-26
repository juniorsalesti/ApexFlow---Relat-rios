import { Timestamp } from 'firebase/firestore';

export interface Client {
  id?: string;
  name: string;
  logoUrl?: string;
  contactName?: string;
  segment?: string;
  notes?: string;
  createdAt: Timestamp;
  createdBy: string;
}

export interface Report {
  id?: string;
  clientId: string;
  campaignName: string;
  campaignType: 'Tráfego' | 'Mensagens' | 'Leads' | 'Conversão';
  startDate: string;
  endDate: string;
  spend: number;
  impressions: number;
  reach: number;
  cpc: number;
  result: number;
  costPerResult: number;
  costPerMessage: number;
  createdAt: Timestamp;
  createdBy: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: 'admin' | 'user';
}
