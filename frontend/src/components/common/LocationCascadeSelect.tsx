import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { apiClient } from '../../lib/api';
import type { LocationUnit } from '../../types/domain';

interface Props {
  lgaId: number | '';
  wardId: number | '';
  puId: number | '';
  onChange: (selection: { lgaId: number | ''; wardId: number | ''; puId: number | '' }) => void;
  requirePu?: boolean;
  blockPlaceholders?: boolean;
}

export const LocationCascadeSelect: React.FC<Props> = ({
  lgaId,
  wardId,
  puId,
  onChange,
  requirePu = true,
  blockPlaceholders = true,
}) => {
  const [lgas, setLgas] = useState<LocationUnit[]>([]);
  const [wards, setWards] = useState<LocationUnit[]>([]);
  const [pus, setPus] = useState<LocationUnit[]>([]);

  useEffect(() => {
    apiClient
      .get<{ data: LocationUnit[] }>('/locations', { params: { unit_type: 'lga' } })
      .then((res) => {
        const items = res.data.data;
        setLgas(items);
        if (items.length === 1 && !lgaId) {
          onChange({ lgaId: items[0].id, wardId: '', puId: '' });
        }
      })
      .catch(() => setLgas([]));
  }, []);

  useEffect(() => {
    if (!lgaId) {
      setWards([]);
      setPus([]);
      return;
    }
    apiClient
      .get<{ data: LocationUnit[] }>('/locations', {
        params: { unit_type: 'ward', parent_id: lgaId },
      })
      .then((res) => {
        const items = res.data.data;
        setWards(items);
        if (items.length === 1 && !wardId) {
          onChange({ lgaId, wardId: items[0].id, puId: '' });
        }
      })
      .catch(() => setWards([]));
  }, [lgaId]);

  useEffect(() => {
    if (!wardId) {
      setPus([]);
      return;
    }
    apiClient
      .get<{ data: LocationUnit[] }>('/locations', {
        params: { unit_type: 'pu', parent_id: wardId },
      })
      .then((res) => {
        const items = res.data.data;
        setPus(items);
        if (items.length === 1 && !puId && items[0].verification_status === 'verified') {
          onChange({ lgaId, wardId, puId: items[0].id });
        }
      })
      .catch(() => setPus([]));
  }, [wardId]);

  const hasPlaceholderWarning = pus.some((p) => p.verification_status === 'unverified_placeholder');

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div>
        <label htmlFor="loc-lga" className="block text-sm font-semibold text-slate-800 mb-1">
          Local Government Area <span className="text-red-700">*</span>
        </label>
        <select
          id="loc-lga"
          value={lgaId}
          onChange={(e) =>
            onChange({
              lgaId: e.target.value ? Number(e.target.value) : '',
              wardId: '',
              puId: '',
            })
          }
          required
          className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-xs"
        >
          <option value="">Select LGA (Jigawa State)...</option>
          {lgas.map((l) => (
            <option key={l.id} value={l.id}>
              {l.code} — {l.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="loc-ward" className="block text-sm font-semibold text-slate-800 mb-1">
          Registration Area / Ward <span className="text-red-700">*</span>
        </label>
        <select
          id="loc-ward"
          value={wardId}
          disabled={!lgaId}
          onChange={(e) =>
            onChange({
              lgaId,
              wardId: e.target.value ? Number(e.target.value) : '',
              puId: '',
            })
          }
          required
          className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-xs disabled:bg-slate-100"
        >
          <option value="">Select Ward...</option>
          {wards.map((w) => (
            <option key={w.id} value={w.id}>
              {w.code} — {w.name}
            </option>
          ))}
        </select>
      </div>

      {requirePu && (
        <div>
          <label htmlFor="loc-pu" className="block text-sm font-semibold text-slate-800 mb-1">
            Polling Unit (Code — Name) <span className="text-red-700">*</span>
          </label>
          <select
            id="loc-pu"
            value={puId}
            disabled={!wardId}
            onChange={(e) =>
              onChange({
                lgaId,
                wardId,
                puId: e.target.value ? Number(e.target.value) : '',
              })
            }
            required={requirePu}
            className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-xs disabled:bg-slate-100"
          >
            <option value="">Select Polling Unit...</option>
            {pus.map((p) => {
              const disabled =
                blockPlaceholders && p.verification_status === 'unverified_placeholder';
              return (
                <option key={p.id} value={p.id} disabled={disabled}>
                  {p.display_label}
                  {p.verification_status === 'unverified_placeholder'
                    ? ' [Locked: Pending OD-07 INEC Verification]'
                    : ''}
                </option>
              );
            })}
          </select>
          {hasPlaceholderWarning && blockPlaceholders && (
            <p className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                Unlisted source units (OD-07) are locked from live member assignment until sponsor
                master confirmation.
              </span>
            </p>
          )}
        </div>
      )}
    </div>
  );
};
