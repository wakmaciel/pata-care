import type { Dose, DoseStatus, MedicationForm, MedicationRecord } from "@/types";

export const MED_FORM_UNITS: Record<MedicationForm, string> = {
  comprimido: "comprimido(s)",
  gota: "gota(s)",
  liquido: "ml",
  injecao: "aplicação(ões)",
  outro: "dose(s)",
};

export function buildMedicationDoses(
  startDateTimeISO: string,
  frequencyHours: number,
  totalDoses: number
): Dose[] {
  const doses: Dose[] = [];
  const start = new Date(startDateTimeISO);
  for (let i = 0; i < totalDoses; i++) {
    const t = new Date(start.getTime() + i * frequencyHours * 3600000);
    doses.push({ scheduledAt: t.toISOString(), status: "pending", doneAt: null });
  }
  return doses;
}

// "pending" | "done" | "missed" — d.done é mantido apenas para compatibilidade com dados antigos
export function doseStatus(d: Dose): DoseStatus {
  return d.status || (d.done ? "done" : "pending");
}
export function isDosePending(d: Dose): boolean {
  return doseStatus(d) === "pending";
}
export function isDoseDone(d: Dose): boolean {
  return doseStatus(d) === "done";
}
export function isDoseMissed(d: Dose): boolean {
  return doseStatus(d) === "missed";
}
/** Versão imutável — usada nas atualizações do estado React. */
export function withDoseStatus(d: Dose, status: DoseStatus): Dose {
  return {
    ...d,
    status,
    done: status === "done", // compatibilidade
    doneAt: status === "done" ? new Date().toISOString() : null,
  };
}
export function setDoseStatus(d: Dose, status: DoseStatus): void {
  d.status = status;
  d.done = status === "done"; // compatibilidade
  d.doneAt = status === "done" ? new Date().toISOString() : null;
}
export function isDoseCancelled(d: Dose): boolean {
  return doseStatus(d) === "cancelled";
}

/* ── Suspensão ──────────────────────────────────────────────────────────────
   Suspender não apaga nada: as doses pendentes a partir do momento escolhido
   viram "cancelled" e o histórico do que já foi aplicado continua intacto.
   O momento pode ser futuro ("parar depois da dose de amanhã cedo"): até lá as
   doses seguem pendentes e com aviso normalmente. */
export function isSuspended(med: MedicationRecord): boolean {
  return !!med.suspendedAt;
}

/** Marca como canceladas as doses pendentes previstas a partir de `atISO`. */
export function applySuspension(doses: Dose[], atISO: string): Dose[] {
  const at = new Date(atISO).getTime();
  return doses.map((d) =>
    isDosePending(d) && new Date(d.scheduledAt).getTime() >= at
      ? { ...d, status: "cancelled" as const, done: false, doneAt: null }
      : d
  );
}

export function suspendMedication(
  med: MedicationRecord,
  atISO: string,
  reason: string
): MedicationRecord {
  return {
    ...med,
    suspendedAt: atISO,
    suspendReason: reason.trim() || undefined,
    doses: applySuspension(med.doses, atISO),
  };
}

/** Retoma o tratamento: só as doses canceladas que ainda estão por vir voltam a valer. */
export function resumeMedication(med: MedicationRecord): MedicationRecord {
  const now = Date.now();
  return {
    ...med,
    suspendedAt: null,
    suspendReason: undefined,
    doses: med.doses.map((d) =>
      isDoseCancelled(d) && new Date(d.scheduledAt).getTime() > now
        ? { ...d, status: "pending" as const, done: false, doneAt: null }
        : d
    ),
  };
}

export function hoursLate(dose: Dose): number {
  return (Date.now() - new Date(dose.scheduledAt).getTime()) / 3600000;
}
export function isPendingExpired(dose: Dose, frequencyHours: number): boolean {
  return isDosePending(dose) && hoursLate(dose) > frequencyHours;
}
