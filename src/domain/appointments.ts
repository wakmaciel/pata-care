/* Agendamentos — consultas, exames e cirurgias marcados para uma data futura.
   Não há um "status" salvo: um registro é agendamento enquanto sua data (e
   horário, se houver) ainda não chegou. Passada a data, ele vira histórico
   sozinho, sem nenhuma migração. */
import { daysBetween, fmtDate, pad, todayISO } from "@/lib/dates";
import type { AnyRecord, AppointmentRecord, Pet } from "@/types";

export function isAppointment(r: AnyRecord): r is AppointmentRecord {
  return r.category === "consultation" || r.category === "surgery" || r.category === "exam";
}

/** Até onde a tela de Lembretes olha para frente, em dias. */
export const REMINDERS_HORIZON_DAYS = 30;

function nowHHMM(): string {
  const d = new Date();
  return pad(d.getHours()) + ":" + pad(d.getMinutes());
}

/** Data futura → agendado. Hoje só conta como agendado se tiver horário ainda por vir. */
export function isScheduled(rec: Pick<AppointmentRecord, "date" | "time">): boolean {
  if (!rec.date) return false;
  const today = todayISO();
  if (rec.date > today) return true;
  return rec.date === today && !!rec.time && rec.time > nowHHMM();
}

/** "15/01/2027 às 14:30" ou só "15/01/2027". */
export function appointmentWhen(rec: Pick<AppointmentRecord, "date" | "time">): string {
  return fmtDate(rec.date) + (rec.time ? " às " + rec.time : "");
}

/** "Hoje", "Amanhã" ou "Em 5 dias". */
export function appointmentCountdown(dateISO: string): string {
  const d = daysBetween(todayISO(), dateISO);
  if (d <= 0) return "Hoje";
  if (d === 1) return "Amanhã";
  return `Em ${d} dias`;
}

export function appointmentTitle(rec: AppointmentRecord): string {
  if (rec.category === "surgery") return rec.surgeryType || "Cirurgia";
  if (rec.category === "exam") return rec.examType || "Exame";
  return rec.reason ? `Consulta — ${rec.reason}` : "Consulta";
}

export interface UpcomingAppointment {
  pet: Pet;
  rec: AppointmentRecord;
}

/** Agendamentos de todos os pets, do mais próximo para o mais distante. */
export function upcomingAppointments(records: AnyRecord[], pets: Pet[]): UpcomingAppointment[] {
  const byId = new Map(pets.map((p) => [p.id, p]));
  const out: UpcomingAppointment[] = [];
  records.forEach((r) => {
    if (!isAppointment(r) || !isScheduled(r)) return;
    const pet = byId.get(r.petId);
    if (pet) out.push({ pet, rec: r });
  });
  return out.sort((a, b) =>
    (a.rec.date + (a.rec.time || "")).localeCompare(b.rec.date + (b.rec.time || ""))
  );
}
