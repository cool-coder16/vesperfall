import { describe, it, expect } from 'vitest';
import { friendlyError } from '../src/firebase/app';

const authErr = (code: string, message = `Firebase: Error (${code}).`) => Object.assign(new Error(message), { code });

describe('friendlyError', () => {
  it('maps common sign-up failures to readable text', () => {
    expect(friendlyError(authErr('auth/email-already-in-use'))).toMatch(/already exists/);
    expect(friendlyError(authErr('auth/weak-password'))).toMatch(/at least 6/);
    expect(friendlyError(authErr('auth/invalid-email'))).toMatch(/email/);
    expect(friendlyError(authErr('auth/operation-not-allowed'))).toMatch(/not enabled/);
    expect(friendlyError(authErr('auth/network-request-failed'))).toMatch(/Network/);
  });
  it('never collapses an unknown auth error to a bare "Error"', () => {
    const msg = friendlyError(authErr('auth/something-new'));
    expect(msg).not.toBe('Error');
    expect(msg).toContain('auth/something-new');
  });
  it('keeps plain Error messages (e.g. username taken) intact', () => {
    expect(friendlyError(new Error('That name is already taken. Try another.'))).toBe('That name is already taken. Try another.');
  });
  it('does not call a rules rejection a taken name', () => {
    expect(friendlyError(Object.assign(new Error('x'), { code: 'permission-denied' }))).toMatch(/security rules/);
  });
});
