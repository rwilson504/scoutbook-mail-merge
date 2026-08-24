import { describe, expect, it } from 'vitest';
import { parseCsvText } from '../../src/adapters/csv/parse-csv.js';
import { runPipeline } from '../../src/core/pipeline.js';
import { runSample } from '../helpers.js';

describe('grouping', () => {
  it('collapses one row per item into one record per member (FR-005)', () => {
    const { members, summary } = runSample();

    expect(summary.sourceRowCount).toBe(264);
    expect(summary.memberCount).toBe(42);
    expect(members.every((m) => m.items.length >= 2)).toBe(true);
    expect(Math.max(...members.map((m) => m.items.length))).toBe(12);
  });

  it('accounts for every source row exactly once', () => {
    const { members, summary } = runSample();
    const claimed = members.flatMap((m) => m.sourceRowIndexes);

    expect(claimed.length + summary.rejectedRows.length).toBe(summary.sourceRowCount);
    expect(new Set(claimed).size).toBe(claimed.length);
  });

  it('merges members whose names differ only in casing', () => {
    const report = parseCsvText(
      'casing.csv',
      [
        'First Name,Last Name,Den Type,Den Number,SKU,Item Name',
        'JACOB,smith,wolves,3,1,Call of the Wild',
        'Jacob,Smith,WOLVES,3,2,Germs Alive!',
      ].join('\n'),
    );
    const { members } = runPipeline(report);

    expect(members).toHaveLength(1);
    expect(members[0]?.firstName).toBe('Jacob');
    expect(members[0]?.subgroup).toBe('Wolf Den 3');
    expect(members[0]?.items).toHaveLength(2);
  });

  it('composes the den from two columns and names the rank canonically (FR-006a, FR-006b)', () => {
    const { members } = runSample();
    const subgroups = new Set(members.map((m) => m.subgroup));

    expect(subgroups.has('Arrow of Light Den 1')).toBe(true);
    expect([...subgroups].some((s) => s?.startsWith('Wolf Den'))).toBe(true);
    expect([...subgroups].some((s) => s?.includes('2 (Girls)'))).toBe(true);

    // The source spells these `aol`, `wolves`, `bears`, `tigers`.
    expect([...subgroups].some((s) => /aol|wolves|bears|tigers/.test(s ?? ''))).toBe(false);
  });

  it('passes through a den type it does not know', () => {
    const report = parseCsvText(
      'unknown-den.csv',
      'First Name,Last Name,Den Type,Den Number,SKU,Item Name\nJane,Doe,Pathfinders,7,1,Bobcat\n',
    );
    const { members } = runPipeline(report);
    expect(members[0]?.subgroup).toBe('Pathfinders Den 7');
  });

  it('drops the connector when the den number is blank rather than stranding it', () => {
    const { members } = runSample();
    const unassigned = members.filter((m) => m.subgroup?.startsWith('Unassigned'));

    expect(unassigned.length).toBeGreaterThan(0);
    expect(unassigned.every((m) => m.subgroup === 'Unassigned')).toBe(true);
    expect(members.every((m) => !m.subgroup?.trimEnd().endsWith('Den'))).toBe(true);
  });

  it('keeps quantity on the item rather than expanding or collapsing it (FR-005d)', () => {
    const report = parseCsvText(
      'qty.csv',
      [
        'First Name,Last Name,Den Type,Den Number,Quantity,SKU,Item Name',
        'Jane,Doe,wolves,3,2,1,Paws on the Path',
        'Jane,Doe,wolves,3,3,2,Germs Alive!',
      ].join('\n'),
    );
    const { members } = runPipeline(report);

    expect(members[0]?.items.map((i) => i.quantity)).toEqual([2, 3]);
  });

  it('carries item type, sku, and price for later templates (FR-005e)', () => {
    const { members } = runSample();
    const item = members[0]?.items[0];

    expect(item?.sku).toMatch(/^\d+$/);
    expect(['Adventure', 'Badges of Rank']).toContain(item?.itemType);
    expect(item?.price).toMatch(/^\d+\.\d{2}$/);
  });

  it('normalizes every date to one format (FR-008)', () => {
    const { members } = runSample();
    const dates = members.flatMap((m) => m.items.map((i) => i.earnedDate)).filter(Boolean);

    expect(dates.length).toBeGreaterThan(0);
    expect(dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d!))).toBe(true);
  });

  it('defaults quantity to 1 when the report has no quantity column', () => {
    const report = parseCsvText(
      'n.csv',
      'First Name,Last Name,Den Type,Den Number,SKU,Item Name\nA,B,wolves,1,1,Bobcat\n',
    );
    const { members } = runPipeline(report);
    expect(members[0]?.items[0]?.quantity).toBe(1);
  });

  it('preserves unrecognized columns rather than dropping them (FR-010)', () => {
    const report = parseCsvText(
      'extra.csv',
      'First Name,Last Name,Den Type,Den Number,SKU,Item Name,Pack Note\njane,doe,wolves,3,1,Bobcat,Needs pickup\n',
    );
    const { members } = runPipeline(report);
    expect(members[0]?.passthrough).toEqual({ 'Pack Note': 'Needs pickup' });
  });

  it('rejects a row with no identifiable member instead of attaching it elsewhere', () => {
    const report = parseCsvText(
      'orphan.csv',
      'First Name,Last Name,Den Type,Den Number,SKU,Item Name\njane,doe,wolves,3,1,Bobcat\n,,wolves,3,2,Ghost\n',
    );
    const { members, summary } = runPipeline(report);
    expect(members).toHaveLength(1);
    expect(summary.rejectedRows).toEqual([{ sourceRowIndex: 1, reason: 'no-member-key' }]);
  });

  it('flags a possible duplicate when one member shows the same award twice', () => {
    const report = parseCsvText(
      'dupe.csv',
      'First Name,Last Name,Den Type,Den Number,SKU,Item Name\njane,doe,wolves,3,1,Bobcat\njane,doe,wolves,3,1,Bobcat\n',
    );
    const { members } = runPipeline(report);
    expect(members[0]?.flags.some((f) => f.kind === 'possible-duplicate')).toBe(true);
  });

  it('keeps members in source order so output is stable (FR-011)', () => {
    const first = runSample().members.map((m) => m.key);
    const second = runSample().members.map((m) => m.key);

    expect(first).toEqual(second);
    expect(first).toHaveLength(42);
  });

  it('reports rows read and members grouped as different numbers (FR-005b)', () => {
    const { summary } = runSample();
    expect(summary.sourceRowCount).toBe(264);
    expect(summary.memberCount).toBe(42);
    expect(summary.memberCount).toBeLessThan(summary.sourceRowCount);
  });
});
