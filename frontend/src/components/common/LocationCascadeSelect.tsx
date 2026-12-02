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
  required?: boolean;
}

export const LocationCascadeSelect: React.FC<Props> = ({
  lgaId,
  wardId,
  puId,
  onChange,
  requirePu = true,
  blockPlaceholders = true,
  required = true,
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
        if (items.length === 1 && !lgaId && required) {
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
        if (items.length === 1 && !wardId && required) {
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
        if (
          items.length === 1 &&
          !puId &&
          required &&
          items[0].verification_status === 'verified'
        ) {
          onChange({ lgaId, wardId, puId: items[0].id });
        }
      })
      .catch(() => setPus([]));
  }, [wardId]);

  const hasPlaceholderWarning = pus.some(
    (p) => p.verification_status === 'unverified_placeholder'
  );

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div>
        <label htmlFor="loc-lga" className="block text-sm font-medium text-[#172B3A] mb-1">
          LGA {required && <span className="text-[#C62828]">*</span>}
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
          required={required}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#172B3A]"
        >
          <option value="">{required ? 'Select LGA...' : 'All LGAs'}</option>
          {lgas.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} ({l.code})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="loc-ward" className="block text-sm font-medium text-[#172B3A] mb-1">
          Ward {required && <span className="text-[#C62828]">*</span>}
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
          required={required}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#172B3A] disabled:bg-slate-100 disabled:text-[#667085]"
        >
          <option value="">{required ? 'Select Ward...' : 'All Wards'}</option>
          {wards.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name} ({w.code})
            </option>
          ))}
        </select>
      </div>

      {requirePu && (
        <div>
          <label htmlFor="loc-pu" className="block text-sm font-medium text-[#172B3A] mb-1">
            Polling Unit {required && <span className="text-[#C62828]">*</span>}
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
            required={required && requirePu}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#172B3A] disabled:bg-slate-100 disabled:text-[#667085]"
          >
            <option value="">{required ? 'Select Polling Unit...' : 'All Polling Units'}</option>
            {pus.map((p) => {
              const disabled =
                blockPlaceholders && p.verification_status === 'unverified_placeholder';
              return (
                <option key={p.id} value={p.id} disabled={disabled}>
                  {p.display_label}
                  {p.verification_status === 'unverified_placeholder'
                    ? ' (Pending Verification)'
                    : ''}
                </option>
              );
            })}
          </select>
          {hasPlaceholderWarning && blockPlaceholders && (
            <p className="mt-1.5 flex items-start gap-1.5 text-xs text-[#B45309]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#F28C28] mt-0.5" />
              <span>Units pending verification cannot accept new registrations yet.</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
};
