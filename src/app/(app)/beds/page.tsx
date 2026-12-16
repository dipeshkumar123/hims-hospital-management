"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { BedDouble, Plus } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  StatCard,
  cn,
} from "@/components/ui";
import { useSession } from "@/components/Session";
import { useToast } from "@/components/Toast";
import { api, errorMessage, fieldErrors } from "@/lib/client";
import { MANUAL_BED_STATUSES, WARD_TYPES, label } from "@/lib/constants";
import { formatCurrency, statusTone } from "@/lib/format";
import type { Ward, WardBed } from "@/lib/types";

const tileStyles: Record<string, string> = {
  AVAILABLE: "border-emerald-200 bg-emerald-50/60 hover:border-emerald-300",
  OCCUPIED: "border-rose-200 bg-rose-50/60 hover:border-rose-300",
  CLEANING: "border-amber-200 bg-amber-50/60 hover:border-amber-300",
  MAINTENANCE: "border-slate-200 bg-slate-50 hover:border-slate-300",
};

export default function BedsPage() {
  const user = useSession();
  const toast = useToast();
  const [wards, setWards] = useState<Ward[] | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<{ bed: WardBed; ward: Ward } | null>(null);
  const [addBedWard, setAddBedWard] = useState<Ward | null>(null);
  const [addWardOpen, setAddWardOpen] = useState(false);

  const isAdmin = user.role === "ADMIN";
  const canManageBeds = user.role === "ADMIN" || user.role === "NURSE";

  const load = useCallback(async () => {
    try {
      const res = await api<{ wards: Ward[] }>("/api/wards");
      setWards(res.wards);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!wards) return <LoadingBlock label="Loading wards and beds..." />;

  const allBeds = wards.flatMap((w) => w.beds);
  const counts = {
    total: allBeds.length,
    available: allBeds.filter((b) => b.status === "AVAILABLE").length,
    occupied: allBeds.filter((b) => b.status === "OCCUPIED").length,
    cleaning: allBeds.filter((b) => b.status === "CLEANING").length,
    maintenance: allBeds.filter((b) => b.status === "MAINTENANCE").length,
  };

  return (
    <div>
      <PageHeader
        title="Beds & Wards"
        description="Live bed board. Occupied beds are released only through discharge."
        actions={
          isAdmin ? (
            <Button size="sm" onClick={() => setAddWardOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Ward
            </Button>
          ) : undefined
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Total Beds" value={counts.total} icon={<BedDouble className="h-5 w-5" />} tone="teal" />
        <StatCard label="Available" value={counts.available} icon={<BedDouble className="h-5 w-5" />} tone="green" />
        <StatCard label="Occupied" value={counts.occupied} icon={<BedDouble className="h-5 w-5" />} tone="red" />
        <StatCard label="Cleaning" value={counts.cleaning} icon={<BedDouble className="h-5 w-5" />} tone="amber" />
        <StatCard label="Maintenance" value={counts.maintenance} icon={<BedDouble className="h-5 w-5" />} tone="gray" />
      </div>

      {wards.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BedDouble className="h-6 w-6" />}
            title="No wards configured"
            description="Add a ward and beds to start allocating them to admitted patients."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {wards.map((ward) => {
            const occupied = ward.beds.filter((b) => b.status === "OCCUPIED").length;
            const available = ward.beds.filter((b) => b.status === "AVAILABLE").length;
            return (
              <Card key={ward.id}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-slate-900">{ward.name}</h2>
                      <Badge tone="teal">{label(ward.type)}</Badge>
                      {ward.floor && <span className="text-xs text-slate-500">{ward.floor}</span>}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {ward.beds.length} beds · {occupied} occupied · {available} available
                    </p>
                  </div>
                  {isAdmin && (
                    <Button size="sm" variant="secondary" onClick={() => setAddBedWard(ward)}>
                      <Plus className="h-3.5 w-3.5" />
                      Add Bed
                    </Button>
                  )}
                </div>

                {ward.beds.length === 0 ? (
                  <EmptyState title="No beds in this ward" description="Add beds to make them available for admission." />
                ) : (
                  <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                    {ward.beds.map((bed) => {
                      const patient = bed.admissions?.[0]?.patient;
                      const clickable = canManageBeds;
                      return (
                        <button
                          key={bed.id}
                          type="button"
                          disabled={!clickable}
                          onClick={() => clickable && setSelected({ bed, ward })}
                          className={cn(
                            "rounded-xl border p-3 text-left transition-colors",
                            tileStyles[bed.status] ?? tileStyles.MAINTENANCE,
                            clickable ? "cursor-pointer" : "cursor-default"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {bed.bedNumber}
                            </span>
                            <Badge tone={statusTone(bed.status)}>{label(bed.status)}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {bed.roomNumber ? `Room ${bed.roomNumber} · ` : ""}
                            {formatCurrency(bed.dailyRate)}/day
                          </p>
                          {patient ? (
                            <p className="mt-1.5 truncate text-xs font-medium text-slate-700">
                              {patient.fullName}
                            </p>
                          ) : (
                            <p className="mt-1.5 text-xs text-slate-400">
                              {bed.status === "AVAILABLE" ? "Ready" : "Not allocatable"}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {selected && (
        <BedModal
          bed={selected.bed}
          ward={selected.ward}
          isAdmin={isAdmin}
          onClose={() => setSelected(null)}
          onSaved={(message) => {
            toast.success(message);
            setSelected(null);
            load();
          }}
        />
      )}

      {addBedWard && (
        <AddBedModal
          ward={addBedWard}
          onClose={() => setAddBedWard(null)}
          onSaved={(message) => {
            toast.success(message);
            setAddBedWard(null);
            load();
          }}
        />
      )}

      {addWardOpen && (
        <AddWardModal
          onClose={() => setAddWardOpen(false)}
          onSaved={(message) => {
            toast.success(message);
            setAddWardOpen(false);
            load();
          }}
        />
      )}
    </div>
  );
}

function BedModal({
  bed,
  ward,
  isAdmin,
  onClose,
  onSaved,
}: {
  bed: WardBed;
  ward: Ward;
  isAdmin: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [status, setStatus] = useState(bed.status === "OCCUPIED" ? "AVAILABLE" : bed.status);
  const [bedNumber, setBedNumber] = useState(bed.bedNumber);
  const [roomNumber, setRoomNumber] = useState(bed.roomNumber ?? "");
  const [type, setType] = useState<string>(bed.type);
  const [dailyRate, setDailyRate] = useState(String(bed.dailyRate));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const occupied = bed.status === "OCCUPIED";
  const admissionId = bed.admissions?.[0]?.id;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    setSaving(true);
    try {
      const body = isAdmin
        ? {
            status: occupied ? undefined : status,
            bedNumber,
            roomNumber,
            type,
            dailyRate: Number(dailyRate),
          }
        : { status };
      await api(`/api/beds/${bed.id}`, { method: "PATCH", body });
      onSaved(`Bed ${bedNumber} updated.`);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Bed ${bed.bedNumber} · ${ward.name}`}
      description={occupied ? "This bed is currently occupied." : "Update bed status or details."}
      size="md"
    >
      {occupied ? (
        <div className="space-y-4">
          <Alert tone="warning">
            Occupied by{" "}
            <strong>{bed.admissions?.[0]?.patient.fullName ?? "an admitted patient"}</strong>. The
            bed can only be released by completing discharge.
          </Alert>
          {admissionId && (
            <Link
              href={`/admissions/${admissionId}`}
              className="inline-flex text-sm font-medium text-teal-700 hover:underline"
            >
              Open admission record →
            </Link>
          )}
          <div className="flex justify-end">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError && <Alert tone="error">{formError}</Alert>}

          <Field
            label="Bed status"
            htmlFor="bed-status"
            error={errors.status}
            hint="Available beds can be allocated to a new admission."
          >
            <Select id="bed-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              {MANUAL_BED_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </Select>
          </Field>

          {isAdmin && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Bed number" htmlFor="bed-number" error={errors.bedNumber}>
                <Input
                  id="bed-number"
                  value={bedNumber}
                  onChange={(e) => setBedNumber(e.target.value)}
                />
              </Field>
              <Field label="Room number" htmlFor="bed-room" error={errors.roomNumber}>
                <Input
                  id="bed-room"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                />
              </Field>
              <Field label="Bed type" htmlFor="bed-type" error={errors.type}>
                <Select id="bed-type" value={type} onChange={(e) => setType(e.target.value)}>
                  {WARD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {label(t)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Daily rate (₹)" htmlFor="bed-rate" error={errors.dailyRate}>
                <Input
                  id="bed-rate"
                  type="number"
                  min={0}
                  step="1"
                  value={dailyRate}
                  onChange={(e) => setDailyRate(e.target.value)}
                />
              </Field>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save changes
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function AddBedModal({
  ward,
  onClose,
  onSaved,
}: {
  ward: Ward;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [bedNumber, setBedNumber] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [type, setType] = useState<string>(ward.type);
  const [dailyRate, setDailyRate] = useState("1500");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    setSaving(true);
    try {
      await api("/api/beds", {
        method: "POST",
        body: {
          wardId: ward.id,
          bedNumber,
          roomNumber,
          type,
          dailyRate: Number(dailyRate),
        },
      });
      onSaved(`Bed ${bedNumber} added to ${ward.name}.`);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Add bed · ${ward.name}`}
      description="New beds start with status Available."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bed number" htmlFor="new-bed-number" error={errors.bedNumber} required>
            <Input
              id="new-bed-number"
              value={bedNumber}
              onChange={(e) => setBedNumber(e.target.value)}
              placeholder="e.g. A-109"
            />
          </Field>
          <Field label="Room number (optional)" htmlFor="new-bed-room" error={errors.roomNumber}>
            <Input
              id="new-bed-room"
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="e.g. 105"
            />
          </Field>
          <Field label="Bed type" htmlFor="new-bed-type" error={errors.type} required>
            <Select id="new-bed-type" value={type} onChange={(e) => setType(e.target.value)}>
              {WARD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {label(t)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Daily rate (₹)" htmlFor="new-bed-rate" error={errors.dailyRate} required>
            <Input
              id="new-bed-rate"
              type="number"
              min={0}
              step="1"
              value={dailyRate}
              onChange={(e) => setDailyRate(e.target.value)}
            />
          </Field>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Add bed
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function AddWardModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<string>(WARD_TYPES[0]);
  const [floor, setFloor] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    setSaving(true);
    try {
      await api("/api/wards", { method: "POST", body: { name, type, floor } });
      onSaved(`Ward "${name}" created.`);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Add Ward" description="Create a new ward to hold beds.">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}
        <Field label="Ward name" htmlFor="ward-name" error={errors.name} required>
          <Input
            id="ward-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Surgical Ward B"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ward type" htmlFor="ward-type" error={errors.type} required>
            <Select id="ward-type" value={type} onChange={(e) => setType(e.target.value)}>
              {WARD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {label(t)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Floor (optional)" htmlFor="ward-floor" error={errors.floor}>
            <Input
              id="ward-floor"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
              placeholder="e.g. 3rd Floor"
            />
          </Field>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Create ward
          </Button>
        </div>
      </form>
    </Modal>
  );
}
