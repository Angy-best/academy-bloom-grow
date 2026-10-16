import { describe, expect, it } from 'vitest';
import { classifyTransaction } from '@/lib/flutterwave.server';
const expected = { txRef: 'SCA-00000000-0000-4000-8000-000000000001', amount: 160000, currency: 'NGN' };
const ok = { status: 'successful', amount: 160000, currency: 'NGN', tx_ref: expected.txRef, id: 123 };
describe('Flutterwave verification', () => {
  it('grants payment only for a successful matching transaction', () => expect(classifyTransaction(ok, expected).outcome).toBe('paid'));
  it('rejects a successful transaction below the certification price', () => expect(classifyTransaction({ ...ok, amount: 159999 }, expected).outcome).toBe('failed'));
  it('requires the exact price, not a rounded or higher amount', () => {
    expect(classifyTransaction({ ...ok, amount: 160000.5 }, expected).outcome).toBe('failed');
    expect(classifyTransaction({ ...ok, amount: 160001 }, expected).outcome).toBe('failed');
  });
  it('rejects another currency', () => expect(classifyTransaction({ ...ok, currency: 'USD' }, expected).outcome).toBe('failed'));
  it('rejects another reference', () => expect(classifyTransaction({ ...ok, tx_ref: 'SCA-other' }, expected).outcome).toBe('failed'));
  it('requires a provider transaction id before granting access', () => expect(classifyTransaction((({ id: _id, ...rest }) => rest)(ok), expected).outcome).toBe('failed'));
  it('records failed payments', () => expect(classifyTransaction({ ...ok, status: 'failed' }, expected).outcome).toBe('failed'));
  it('records cancelled payments', () => expect(classifyTransaction({ ...ok, status: 'cancelled' }, expected).outcome).toBe('cancelled'));
  it('does not grant pending payments', () => expect(classifyTransaction({ ...ok, status: 'pending' }, expected).outcome).toBe('pending'));
});