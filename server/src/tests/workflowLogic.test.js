import {
  statusForStageIndex,
  isFinalStage,
  assertSegregationOfDuties,
  canActOnStage,
  computeNextState,
} from '../services/workflowService.js';
import { ROLES, PR_STATUS, APPROVAL_DECISION, APPROVAL_SEQUENCE } from '../config/constants.js';

const CHAIN = [...APPROVAL_SEQUENCE]; // ED, CFO, MD

describe('Approval workflow pure logic (FR-11..FR-16, NFR-06)', () => {
  describe('statusForStageIndex', () => {
    it('maps ED/CFO/MD stages to pending statuses', () => {
      expect(statusForStageIndex(CHAIN, 0)).toBe(PR_STATUS.PENDING_ED);
      expect(statusForStageIndex(CHAIN, 1)).toBe(PR_STATUS.PENDING_CFO);
      expect(statusForStageIndex(CHAIN, 2)).toBe(PR_STATUS.PENDING_MD);
    });
    it('throws for a non-approver role', () => {
      expect(() => statusForStageIndex([ROLES.SYSTEM_ADMIN], 0)).toThrow();
    });
  });

  describe('isFinalStage', () => {
    it('detects the last stage', () => {
      expect(isFinalStage(CHAIN, 2)).toBe(true);
      expect(isFinalStage(CHAIN, 0)).toBe(false);
    });
  });

  describe('assertSegregationOfDuties (NFR-06)', () => {
    it('throws when initiator equals approver', () => {
      const req = { initiatedBy: 'user1' };
      expect(() => assertSegregationOfDuties(req, 'user1')).toThrow(/Segregation/);
    });
    it('passes when initiator differs from approver', () => {
      const req = { initiatedBy: 'user1' };
      expect(() => assertSegregationOfDuties(req, 'user2')).not.toThrow();
    });
    it('handles populated initiator object', () => {
      const req = { initiatedBy: { _id: 'user1' } };
      expect(() => assertSegregationOfDuties(req, 'user1')).toThrow(/Segregation/);
    });
  });

  describe('canActOnStage (FR-16 delegation)', () => {
    it('allows the stage role holder directly', () => {
      const res = canActOnStage({ user: { _id: 'u1', role: ROLES.EXECUTIVE_DIRECTOR }, requiredRole: ROLES.EXECUTIVE_DIRECTOR });
      expect(res).toEqual({ allowed: true, viaDelegation: false });
    });
    it('allows an active delegate', () => {
      const res = canActOnStage({
        user: { _id: 'delegateUser', role: ROLES.PROCUREMENT_OFFICER },
        requiredRole: ROLES.EXECUTIVE_DIRECTOR,
        delegators: [{ delegationActive: true, delegateTo: 'delegateUser' }],
      });
      expect(res.allowed).toBe(true);
      expect(res.viaDelegation).toBe(true);
    });
    it('rejects a non-matching, non-delegate user', () => {
      const res = canActOnStage({
        user: { _id: 'x', role: ROLES.CHIEF_FINANCE_OFFICER },
        requiredRole: ROLES.EXECUTIVE_DIRECTOR,
        delegators: [{ delegationActive: false, delegateTo: 'x' }],
      });
      expect(res.allowed).toBe(false);
    });
  });

  describe('computeNextState', () => {
    it('advances ED -> CFO on approval', () => {
      const s = computeNextState({ decision: APPROVAL_DECISION.APPROVE, chainStages: CHAIN, currentStageIndex: 0 });
      expect(s.status).toBe(PR_STATUS.PENDING_CFO);
      expect(s.currentStageIndex).toBe(1);
      expect(s.isFullyApproved).toBe(false);
    });
    it('advances CFO -> MD on approval', () => {
      const s = computeNextState({ decision: APPROVAL_DECISION.APPROVE, chainStages: CHAIN, currentStageIndex: 1 });
      expect(s.status).toBe(PR_STATUS.PENDING_MD);
    });
    it('marks fully approved after final MD approval', () => {
      const s = computeNextState({ decision: APPROVAL_DECISION.APPROVE, chainStages: CHAIN, currentStageIndex: 2 });
      expect(s.status).toBe(PR_STATUS.FULLY_APPROVED);
      expect(s.isFullyApproved).toBe(true);
    });
    it('halts the chain on rejection (FR-15)', () => {
      const s = computeNextState({ decision: APPROVAL_DECISION.REJECT, chainStages: CHAIN, currentStageIndex: 0 });
      expect(s.status).toBe(PR_STATUS.REJECTED);
      expect(s.isFullyApproved).toBe(false);
    });
    it('returns for correction', () => {
      const s = computeNextState({ decision: APPROVAL_DECISION.RETURN, chainStages: CHAIN, currentStageIndex: 1 });
      expect(s.status).toBe(PR_STATUS.RETURNED);
    });
  });
});
