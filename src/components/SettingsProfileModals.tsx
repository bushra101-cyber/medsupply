import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Modal } from './ui';
import { useMedSupply } from '../context/MedSupplyContext';

export const SettingsModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { state, updateSettings, resetDemoData } = useMedSupply();
  const [targetCoverDays, setTargetCoverDays] = useState(
    String(state.settings.targetCoverDays)
  );
  const [nearExpiryDays, setNearExpiryDays] = useState(
    String(state.settings.nearExpiryWarningDays)
  );
  const [shortageAlertDays, setShortageAlertDays] = useState(
    String(state.settings.shortageAlertDays)
  );

  React.useEffect(() => {
    if (open) {
      setTargetCoverDays(String(state.settings.targetCoverDays));
      setNearExpiryDays(String(state.settings.nearExpiryWarningDays));
      setShortageAlertDays(String(state.settings.shortageAlertDays));
    }
  }, [open, state.settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      targetCoverDays: Math.max(7, Number(targetCoverDays) || 30),
      nearExpiryWarningDays: Math.max(14, Number(nearExpiryDays) || 45),
      shortageAlertDays: Math.max(3, Number(shortageAlertDays) || 10),
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Network settings"
      subtitle="Adjust planning thresholds used across forecasts, procurement, and expiry watch."
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#293B32]">
            Target procurement cover (days)
          </label>
          <input
            type="number"
            min={7}
            max={90}
            value={targetCoverDays}
            onChange={(e) => setTargetCoverDays(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm"
          />
          <p className="mt-1 text-xs text-[#64756B]">
            Recommended replenishment orders aim to cover this many days plus supplier lead time.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#293B32]">
            Near-expiry watch window (days)
          </label>
          <input
            type="number"
            min={14}
            max={120}
            value={nearExpiryDays}
            onChange={(e) => setNearExpiryDays(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm"
          />
          <p className="mt-1 text-xs text-[#64756B]">
            Batches expiring within this window appear in the FEFO Expiry Watch.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#293B32]">
            Low-stock warning threshold (days remaining)
          </label>
          <input
            type="number"
            min={3}
            max={30}
            value={shortageAlertDays}
            onChange={(e) => setShortageAlertDays(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3EAE4] pt-4">
          <button
            type="button"
            onClick={() => {
              resetDemoData();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3EAE4] px-3 py-2 text-xs font-medium text-[#64756B] hover:bg-[#F7FAF7] hover:text-[#293B32]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset sample data
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E3EAE4] px-4 py-2 text-sm font-medium text-[#64756B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#477B61] px-4 py-2 text-sm font-medium text-white hover:bg-[#24543F]"
            >
              Save settings
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export const ProfileModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { state, updateProfile } = useMedSupply();
  const [name, setName] = useState(state.profile.name);
  const [role, setRole] = useState(state.profile.role);
  const [email, setEmail] = useState(state.profile.email);
  const [primaryFacilityId, setPrimaryFacilityId] = useState(
    state.profile.primaryFacilityId
  );

  React.useEffect(() => {
    if (open) {
      setName(state.profile.name);
      setRole(state.profile.role);
      setEmail(state.profile.email);
      setPrimaryFacilityId(state.profile.primaryFacilityId);
    }
  }, [open, state.profile]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    updateProfile({
      name: name.trim(),
      role: role.trim() || 'Clinical Pharmacist',
      email: email.trim(),
      primaryFacilityId,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Your profile"
      subtitle="Coordinator details stored locally in your browser."
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#293B32]">Full name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#293B32]">Role</label>
          <input
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#293B32]">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#293B32]">
            Primary facility
          </label>
          <select
            value={primaryFacilityId}
            onChange={(e) => setPrimaryFacilityId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm"
          >
            {state.facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E3EAE4] px-4 py-2 text-sm font-medium text-[#64756B]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[#477B61] px-4 py-2 text-sm font-medium text-white hover:bg-[#24543F]"
          >
            Save profile
          </button>
        </div>
      </form>
    </Modal>
  );
};
