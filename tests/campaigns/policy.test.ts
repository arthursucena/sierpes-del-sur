import { describe, expect, it } from 'vitest';
import {
  canReadCampaign,
  canManageCampaign,
  canReadCampaignSecrets,
  campaignLocalDateTime,
  campaignText,
  campaignId,
} from '../../functions/src/campaigns/policy';
const campaign = { masterMemberId: 'master', participantIds: ['master', 'player'] };
describe('campaign authorization', () => {
  it('allows a director to manage only their assigned campaign', () => {
    expect(canManageCampaign({ uid: 'u', role: 'member', memberId: 'master' }, campaign)).toBe(
      true,
    );
    expect(canManageCampaign({ uid: 'u', role: 'member', memberId: 'player' }, campaign)).toBe(
      false,
    );
    expect(canManageCampaign({ uid: 'u', role: 'member', memberId: 'other' }, campaign)).toBe(
      false,
    );
  });
  it('keeps master secrets private even from unrelated administrators', () => {
    expect(canReadCampaignSecrets({ uid: 'u', role: 'admin' }, campaign)).toBe(false);
    expect(canReadCampaignSecrets({ uid: 'u', role: 'member', memberId: 'player' }, campaign)).toBe(
      false,
    );
    expect(canReadCampaignSecrets({ uid: 'u', role: 'member', memberId: 'master' }, campaign)).toBe(
      true,
    );
  });
  it('rejects outsiders and unlinked member accounts', () => {
    expect(canReadCampaign({ uid: 'u', role: 'member', memberId: 'outsider' }, campaign)).toBe(
      false,
    );
    expect(canReadCampaign({ uid: 'u', role: 'member' }, campaign)).toBe(false);
    expect(canReadCampaign({ uid: 'u', role: 'admin' }, campaign)).toBe(true);
  });
});
describe('campaign input validation', () => {
  it('rejects nonexistent dates and invalid clocks', () => {
    for (const value of ['2026-02-30T20:00', '2026-10-25T24:00', '2026-10-25T20:60', 'invalid'])
      expect(() => campaignLocalDateTime(value)).toThrow();
    expect(campaignLocalDateTime('2028-02-29T20:00')).toBe('2028-02-29T20:00');
  });
  it('bounds notes and rejects document paths', () => {
    expect(() => campaignText('x'.repeat(21), 20)).toThrow();
    expect(() => campaignText(' ', 20, true)).toThrow();
    expect(() => campaignId('../private/master')).toThrow();
  });
});
