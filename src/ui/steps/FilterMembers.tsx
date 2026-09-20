import type { ColumnId, OutputColumn } from '../../core/filter/columns.js';
import type { FilterOptions, MemberFilter, MemberTypeChoice } from '../../core/filter/filter-members.js';
import { NO_SUBGROUP } from '../../core/filter/filter-members.js';

interface Props {
  options: FilterOptions;
  filter: MemberFilter;
  onFilter: (next: MemberFilter) => void;
  columns: readonly OutputColumn[];
  selected: readonly ColumnId[];
  onColumns: (next: ColumnId[]) => void;
  matched: number;
  total: number;
  refusal: string | null;
}

function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function FilterMembers({
  options,
  filter,
  onFilter,
  columns,
  selected,
  onColumns,
  matched,
  total,
  refusal,
}: Props) {
  return (
    <section className="member-section">
      <h2 id="members-stage" tabIndex={-1}>5. Choose who and what to include</h2>

      <fieldset>
        <legend>Member type</legend>
        {options.memberTypeAvailable ? (
          options.memberTypes.map((type: MemberTypeChoice) => (
            <label key={type}>
              <input
                type="checkbox"
                checked={filter.memberTypes.includes(type)}
                onChange={() =>
                  onFilter({ ...filter, memberTypes: toggle(filter.memberTypes, type) })
                }
              />{' '}
              {type === 'unknown' ? 'Not stated' : type}
            </label>
          ))
        ) : (
          <p>This report does not say who is a youth and who is an adult, so this filter is off.</p>
        )}
      </fieldset>

      <fieldset>
        <legend>Den or patrol</legend>
        {options.subgroupAvailable ? (
          options.subgroups.map((subgroup) => (
            <label key={subgroup}>
              <input
                type="checkbox"
                checked={filter.subgroups.includes(subgroup)}
                onChange={() =>
                  onFilter({ ...filter, subgroups: toggle(filter.subgroups, subgroup) })
                }
              />{' '}
              {subgroup === NO_SUBGROUP ? 'No den or patrol' : subgroup}
            </label>
          ))
        ) : (
          <p>This report has no den or patrol column, so this filter is off.</p>
        )}
      </fieldset>

      <fieldset>
        <legend>Spreadsheet columns</legend>
        {columns.map((column) => (
          <label key={column.fieldId}>
            <input
              type="checkbox"
              checked={selected.includes(column.fieldId)}
              onChange={() => onColumns(toggle(selected, column.fieldId))}
            />{' '}
            {column.header}
          </label>
        ))}
      </fieldset>

      <p className="member-count" role="status">
        {matched} of {total} members selected.
      </p>
      {refusal && <p role="alert">{refusal}</p>}
    </section>
  );
}
