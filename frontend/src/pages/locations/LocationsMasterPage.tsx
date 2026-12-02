import React, { useEffect, useState } from 'react';
import { MapPin, Search, AlertTriangle } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { notify } from '../../lib/notify';
import { StatusBadge } from '../../components/common/StatusBadge';
import { PageHeader } from '../../components/ui/PageHeader';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { InlineAlert } from '../../components/feedback/InlineAlert';
import type { LocationUnit } from '../../types/domain';

export const LocationsMasterPage: React.FC = () => {
  const [lgas, setLgas] = useState<LocationUnit[]>([]);
  const [selectedLga, setSelectedLga] = useState<number | ''>('');
  const [wards, setWards] = useState<LocationUnit[]>([]);
  const [selectedWard, setSelectedWard] = useState<number | ''>('');
  const [pus, setPus] = useState<LocationUnit[]>([]);
  const [puSearch, setPuSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get<{ data: LocationUnit[] }>('/locations', { params: { unit_type: 'lga' } })
      .then((res) => {
        setLgas(res.data.data);
        if (res.data.data[0]) setSelectedLga(res.data.data[0].id);
      })
      .catch((err) => {
        const msg = extractApiError(err, 'Unable to load locations.');
        setError(msg);
        notify.error(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedLga) return;
    apiClient
      .get<{ data: LocationUnit[] }>('/locations', {
        params: { unit_type: 'ward', parent_id: selectedLga },
      })
      .then((res) => {
        setWards(res.data.data);
        if (res.data.data[0]) setSelectedWard(res.data.data[0].id);
      })
      .catch((err) => {
        const msg = extractApiError(err, 'Unable to load locations.');
        setError(msg);
        notify.error(msg);
      });
  }, [selectedLga]);

  useEffect(() => {
    if (!selectedWard) return;
    apiClient
      .get<{ data: LocationUnit[] }>('/locations', {
        params: { unit_type: 'pu', parent_id: selectedWard },
      })
      .then((res) => setPus(res.data.data))
      .catch((err) => {
        const msg = extractApiError(err, 'Unable to load locations.');
        setError(msg);
        notify.error(msg);
      });
  }, [selectedWard]);

  const filteredPus = pus.filter((pu) => {
    const q = puSearch.trim().toLowerCase();
    if (!q) return true;
    return pu.name.toLowerCase().includes(q) || pu.code.toLowerCase().includes(q);
  });

  const pendingCount = pus.filter((p) => p.verification_status !== 'verified').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Locations"
        subtitle="Jigawa State hierarchy across Local Government Areas, Wards, and Polling Units."
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

      {pendingCount > 0 && (
        <div className="rounded-xl bg-[#FFF4E8] px-4 py-3 text-xs text-[#B45309] border border-[#F28C28]/40 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-[#F28C28] shrink-0 mt-0.5" />
          <span>
            {pendingCount} polling unit(s) in this ward are pending official name confirmation and
            are temporarily locked from new registrations.
          </span>
        </div>
      )}

      {/* Filter Controls */}
      <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-2xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="master-lga" className="block text-xs font-medium text-[#667085] mb-1">
            Local Government Area
          </label>
          <select
            id="master-lga"
            value={selectedLga}
            onChange={(e) => setSelectedLga(Number(e.target.value))}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {lgas.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="master-ward" className="block text-xs font-medium text-[#667085] mb-1">
            Ward ({wards.length})
          </label>
          <select
            id="master-ward"
            value={selectedWard}
            onChange={(e) => setSelectedWard(Number(e.target.value))}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pu-search" className="block text-xs font-medium text-[#667085] mb-1">
            Search Polling Units
          </label>
          <div className="relative">
            <Search className="h-4 w-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="pu-search"
              type="text"
              value={puSearch}
              onChange={(e) => setPuSearch(e.target.value)}
              placeholder="Name or code..."
              className="min-h-11 w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Polling Units List */}
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#1769AA]" />
            <h2 className="text-sm font-semibold text-[#172B3A]">
              Polling Units ({filteredPus.length})
            </h2>
          </div>

          <div className="divide-y divide-slate-200 sm:hidden">
            {filteredPus.map((pu) => (
              <div key={pu.id} className="p-4 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#172B3A] truncate">{pu.name}</div>
                  <div className="text-xs font-code text-[#1769AA]">{pu.code}</div>
                </div>
                <StatusBadge status={pu.verification_status} />
              </div>
            ))}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#F7F9FC] text-left text-xs font-medium text-[#667085]">
                <tr>
                  <th className="px-5 py-3">Polling Unit Code</th>
                  <th className="px-4 py-3">Polling Unit Name</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredPus.map((pu) => (
                  <tr key={pu.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3 font-code font-medium text-[#1769AA]">{pu.code}</td>
                    <td className="px-4 py-3 text-[#172B3A]">{pu.name}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={pu.verification_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
