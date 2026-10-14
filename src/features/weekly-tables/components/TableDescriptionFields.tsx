import { tableDescriptionFields, type TableDescription } from '../utils/tableDescription';

export function TableDescriptionFields({
  value,
  onChange,
  disabled,
}: {
  value: TableDescription;
  onChange: (value: TableDescription) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="weekly-description-fields" disabled={disabled}>
      <legend>La experiencia de juego</legend>
      <p>Opcional. Los campos vacíos no se muestran en la ficha pública.</p>
      {tableDescriptionFields.map(({ key, label, limit, hint }) => (
        <label key={key}>
          {label}
          <span className="weekly-description-fields__hint">{hint}</span>
          <textarea
            rows={key === 'synopsis' || key === 'safetyAgreements' ? 3 : 2}
            maxLength={limit}
            value={value[key] ?? ''}
            onChange={(event) => onChange({ ...value, [key]: event.target.value })}
          />
        </label>
      ))}
    </fieldset>
  );
}
