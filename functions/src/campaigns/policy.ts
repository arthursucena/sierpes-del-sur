export interface CampaignActor {
  uid: string;
  role: string;
  memberId?: string;
}
export interface CampaignAccess {
  masterMemberId: string;
  participantIds: string[];
}
/**
 * Authorize the campaign summary and shared records.
 * @param {CampaignActor} actor Input actor.
 * @param {CampaignAccess} campaign Input campaign.
 * @return {boolean} Validated value or authorization decision.
 */
export function canReadCampaign(
  actor: CampaignActor,
  campaign: CampaignAccess,
): boolean {
  return (
    actor.role === "admin" ||
    Boolean(actor.memberId && campaign.participantIds.includes(actor.memberId))
  );
}
/**
 * Authorize campaign management for admin or assigned director.
 * @param {CampaignActor} actor Input actor.
 * @param {CampaignAccess} campaign Input campaign.
 * @return {boolean} Validated value or authorization decision.
 */
export function canManageCampaign(
  actor: CampaignActor,
  campaign: CampaignAccess,
): boolean {
  return (
    actor.role === "admin" ||
    Boolean(actor.memberId && actor.memberId === campaign.masterMemberId)
  );
}
/**
 * Restrict private notes to the assigned director.
 * @param {CampaignActor} actor Input actor.
 * @param {CampaignAccess} campaign Input campaign.
 * @return {boolean} Validated value or authorization decision.
 */
export function canReadCampaignSecrets(
  actor: CampaignActor,
  campaign: CampaignAccess,
): boolean {
  return Boolean(actor.memberId && actor.memberId === campaign.masterMemberId);
}
/**
 * Validate a bounded plain text field.
 * @param {unknown} value Input value.
 * @param {number} max Input max.
 * @param {boolean} required Input required.
 * @return {string} Validated value or authorization decision.
 */
export function campaignText(
  value: unknown,
  max: number,
  required = false,
): string {
  if (
    typeof value !== "string" ||
    value.trim().length > max ||
    (required && !value.trim())
  ) {
    throw new Error("INVALID_CAMPAIGN_DATA");
  }
  return value.trim();
}
/**
 * Reject paths and malformed document identifiers.
 * @param {unknown} value Input value.
 * @return {string} Validated value or authorization decision.
 */
export function campaignId(value: unknown): string {
  const id = campaignText(value, 128, true);
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error("INVALID_CAMPAIGN_DATA");
  return id;
}
/**
 * Validate an Argentina local date and clock without conversion.
 * @param {unknown} value Input value.
 * @return {string} Validated value or authorization decision.
 */
export function campaignLocalDateTime(value: unknown): string {
  const text = campaignText(value, 16, true);
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(text);
  if (!m) throw new Error("INVALID_CAMPAIGN_DATA");
  const [, y, mo, d, h, mi] = m.map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (
    h > 23 ||
    mi > 59 ||
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== mo - 1 ||
    date.getUTCDate() !== d
  ) {
    throw new Error("INVALID_CAMPAIGN_DATA");
  }
  return text;
}
