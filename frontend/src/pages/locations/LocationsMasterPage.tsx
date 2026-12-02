import React, { useEffect, useState } from 'react';
import { MapPin, AlertTriangle } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import type { LocationUnit } from '../../types/domain';

export const LocationsMasterPage: React.FC = () => {
  const [lgas, setLgas] = useState<LocationUnit[]>([]);
  const [selectedLga, setSelectedLga] = useState<number | ''>('');
  const [wards, setWards] = useState<LocationUnit[]>([]);
  const [selectedWard, setSelectedWard] = useState<number | ''>('');
  const [pus, setPus] = useState<LocationUnit[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get<{ data: LocationUnit[] }>('/locations', { params: { unit_type: 'lga' } })
      .then((res) => {
        setLgas(res.data.data);
        if (res.data.data[0]) setSelectedLga(res.data.data[0].id);
      })
      .catch((err) => setError(extractApiError(err)));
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
      .catch((err) => setError(extractApiError(err)));
  }, [selectedLga]);

  useEffect(() => {
    if (!selectedWard) return;
    apiClient
      .get<{ data: LocationUnit[] }>('/locations', {
        params: { unit_type: 'pu', parent_id: selectedWard },
      })
      .then((res) => setPus(res.data.data))
      .catch((err) => setError(extractApiError(err)));
  }, [selectedWard]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Authoritative Location Master Hierarchy
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Jigawa State (17) &rarr; Dutse (17-06, 267 PUs) &amp; Kiyawa (17-19, 188 PUs) across 22
          Wards (FR-10, FR-20, OD-07).
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800 border border-red-200">
          {error}
        </div>
      )}

      <div className="rounded-xl bg-amber-50 p-4 text-xs text-amber-950 border border-amber-300 flex items-start gap-2.5">
        <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0" />
        <div>
          <span className="font-bold">Master Data Provenance Audit (OD-07):</span> All 455 polling
          units from the supplied Jigawa directories are versioned with SHA-256 provenance. The 3
          unlisted Duru Ward units (<span className="font-code">17-06-04-020</span> to{' '}
          <span className="font-code">022</span>) are quarantined as{' '}
          <span className="font-semibold">Unverified (OD-07)</span> until official INEC names are
          confirmed.
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-white p-4 border border-slate-200">
          <label htmlFor="master-lga" className="block text-xs font-bold text-slate-700 mb-1">
            Select Local Government Area
          </label>
          <select
            id="master-lga"
            value={selectedLga}
            onChange={(e) => setSelectedLga(Number(e.target.value))}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {lgas.map((l) => (
              <option key={l.id} value={l.id}>
                {l.code} — {l.name}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl bg-white p-4 border border-slate-200">
          <label htmlFor="master-ward" className="block text-xs font-bold text-slate-700 mb-1">
            Select Ward ({wards.length} Wards)
          </label>
          <select
            id="master-ward"
            value={selectedWard}
            onChange={(e) => setSelectedWard(Number(e.target.value))}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200">
        <div className="flex items-center gap-2 mb-3">
          <MapPin className="h-5 w-5 text-[#0f4c81]" />
          <h2 className="text-base font-bold text-slate-900">
            Polling Units in Selected Ward ({pus.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2.5">INEC PU Code</th>
                <th className="px-3 py-2.5">Official Polling Unit Name</th>
                <th className="px-3 py-2.5">Verification Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {pus.map((pu) => (
                <tr key={pu.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-code font-bold text-[#0f4c81]">{pu.code}</td>
                  <td className="px-3 py-2.5 font-medium text-slate-900">{pu.name}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={pu.verification_status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
