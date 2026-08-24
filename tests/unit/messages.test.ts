import { describe, expect, it } from 'vitest';
import { describeFlag, describeRejection, describeSourceError, describeUnknownReport } from '../../src/ui/messages.js';
import { runSample, readSample } from '../helpers.js';

/** SC-006: no value from the report may appear in any message the leader sees. */
describe('message redaction', () => {
  const fixtureValues = readSample('purchase-order.sample.csv')
    .split(/\r?\n/)
    .slice(1)
    .flatMap((line) => line.split(','))
    .map((v) => v.trim())
    .filter((v) => v.length > 3);

  it('never leaks a field value from a record flag', () => {
    const { members } = runSample();
    const messages = members.flatMap((m) => m.flags.map(describeFlag));

    for (const message of messages) {
      for (const value of fixtureValues) expect(message).not.toContain(value);
    }
  });

  it('identifies rejected rows by position, not content', () => {
    expect(describeRejection('no-member-key', 4)).toContain('row 5');
    for (const value of fixtureValues) expect(describeRejection('no-member-key', 4)).not.toContain(value);
  });

  it('explains why a file was refused without echoing it', () => {
    expect(describeSourceError('no-header-row')).toContain('header row');
  });

  it('names columns in the unknown-report error, which are structure rather than member data', () => {
    const lines = describeUnknownReport(['First Name'], ['Alpha']);
    expect(lines.join(' ')).toContain('First Name');
    expect(lines.join(' ')).toContain('Alpha');
  });
});
