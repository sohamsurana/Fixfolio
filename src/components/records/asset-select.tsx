import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import type { AssetName } from "@/lib/assets/data";

export function AssetSelect({ assets, value, onChange, label, none, error, disabled, className }: {
  assets: AssetName[]; value: string; onChange: (id: string) => void; label: string;
  /** The first choice, which stands for no asset. */
  none: string;
  error?: string; disabled?: boolean; className?: string;
}) {
  return (
    <Field id="asset_id" label={label} error={error} className={className}>
      {(control) => (
        <Select {...control} name="asset_id" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
          <option value="">{none}</option>
          {assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
        </Select>
      )}
    </Field>
  );
}
