export interface Campaign {
  id: string;
  title: string;
  system: string;
  premise: string;
  tone: string;
  agreements: string;
  masterMemberId: string;
  participantIds: string[];
  status: 'active' | 'archived';
}
export interface CampaignMember {
  id: string;
  displayName: string;
}
export interface CampaignSession {
  id: string;
  startsAt: string;
  location: string;
  status: 'scheduled' | 'cancelled';
  responses: Record<string, 'yes' | 'no' | 'maybe'>;
}
export interface CampaignJournal {
  id: string;
  date: string;
  title: string;
  summary: string;
}
export interface CampaignDetail {
  campaign: Campaign;
  canManage: boolean;
  canReadSecrets: boolean;
  roster: CampaignMember[];
  sessions: CampaignSession[];
  journal: CampaignJournal[];
  privateNotes?: string;
}
