import { httpsCallable } from '../../services/firebase/callable';
import { firebaseFunctions } from '../../services/firebase/functions';
import type { Campaign, CampaignDetail, CampaignMember } from './types';
const callable = httpsCallable<Record<string, unknown>, unknown>(
  firebaseFunctions,
  'campaignWorkspace',
);
export async function campaignCommand(
  command: string,
  data: Record<string, unknown> = {},
): Promise<unknown> {
  try {
    return (await callable({ ...data, command })).data;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No pudimos completar la solicitud.';
    throw new Error(message.replace(/^Firebase: /, '').replace(/ \(functions\/[^)]+\)\.?$/, ''), {
      cause: error,
    });
  }
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('La respuesta de campañas no es válida.');
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== 'string') throw new Error('La respuesta de campañas no es válida.');
  return value;
}
function campaign(value: unknown): Campaign {
  const data = record(value);
  if (!Array.isArray(data.participantIds) || !['active', 'archived'].includes(String(data.status)))
    throw new Error('La respuesta de campañas no es válida.');
  return {
    id: text(data.id),
    title: text(data.title),
    system: text(data.system),
    premise: text(data.premise),
    tone: text(data.tone),
    agreements: text(data.agreements),
    masterMemberId: text(data.masterMemberId),
    participantIds: data.participantIds.map(text),
    status: data.status as Campaign['status'],
  };
}
function members(value: unknown): CampaignMember[] {
  if (!Array.isArray(value)) throw new Error('La respuesta de socios no es válida.');
  return value.map((item) => {
    const data = record(item);
    return { id: text(data.id), displayName: text(data.displayName) };
  });
}
export async function listCampaigns(): Promise<Campaign[]> {
  const data = await campaignCommand('list');
  if (!Array.isArray(data)) throw new Error('La respuesta de campañas no es válida.');
  return data.map(campaign);
}
export async function campaignDirectory(): Promise<CampaignMember[]> {
  return members(await campaignCommand('directory'));
}
export async function getCampaign(id: string): Promise<CampaignDetail> {
  const data = record(await campaignCommand('get', { campaignId: id }));
  if (
    typeof data.canManage !== 'boolean' ||
    typeof data.canReadSecrets !== 'boolean' ||
    !Array.isArray(data.sessions) ||
    !Array.isArray(data.journal)
  )
    throw new Error('La respuesta de campaña no es válida.');
  return {
    campaign: campaign(data.campaign),
    canManage: data.canManage,
    canReadSecrets: data.canReadSecrets,
    roster: members(data.roster),
    sessions: data.sessions.map((item) => {
      const s = record(item);
      if (s.status !== 'scheduled' && s.status !== 'cancelled')
        throw new Error('La sesión no es válida.');
      const responses = record(s.responses);
      if (Object.values(responses).some((value) => !['yes', 'no', 'maybe'].includes(String(value))))
        throw new Error('La presencia no es válida.');
      return {
        id: text(s.id),
        startsAt: text(s.startsAt),
        location: text(s.location),
        status: s.status,
        responses: responses as CampaignDetail['sessions'][number]['responses'],
      };
    }),
    journal: data.journal.map((item) => {
      const j = record(item);
      return { id: text(j.id), date: text(j.date), title: text(j.title), summary: text(j.summary) };
    }),
    ...(data.canReadSecrets ? { privateNotes: text(data.privateNotes) } : {}),
  };
}
