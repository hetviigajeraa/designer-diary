import { STATES } from '../lib/format';
import { Field, Select } from './ui';

export interface AddressValues { line1: string; line2: string; city: string; state: string; pincode: string }
export const emptyAddress: AddressValues = { line1: '', line2: '', city: '', state: '', pincode: '' };

export function AddressFields({ value, onChange, errors = {} }: {
  value: AddressValues; onChange: (patch: Partial<AddressValues>) => void; errors?: Record<string, string>;
}) {
  return (
    <>
      <Field className="sm:col-span-2" label="Flat / house no., building, street *" autoComplete="address-line1" required minLength={5} maxLength={200} value={value.line1} error={errors.line1} onChange={(e) => onChange({ line1: e.target.value })} />
      <Field className="sm:col-span-2" label="Area / landmark" autoComplete="address-line2" maxLength={200} value={value.line2} error={errors.line2} onChange={(e) => onChange({ line2: e.target.value })} />
      <Field label="City *" autoComplete="address-level2" required minLength={2} maxLength={80} value={value.city} error={errors.city} onChange={(e) => onChange({ city: e.target.value })} />
      <Select label="State *" autoComplete="address-level1" required value={value.state} error={errors.state} onChange={(e) => onChange({ state: e.target.value })}>
        <option value="">Select state</option>{STATES.map((s) => <option key={s}>{s}</option>)}
      </Select>
      <Field label="PIN code *" autoComplete="postal-code" inputMode="numeric" required pattern="[1-9][0-9]{5}" maxLength={6} value={value.pincode} error={errors.pincode} onChange={(e) => onChange({ pincode: e.target.value.replace(/\D/g, '') })} />
    </>
  );
}
