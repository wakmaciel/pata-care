import { motion } from "framer-motion";
import {
  addDaysISO,
  daysBetween,
  dueStatus,
  fmtDate,
  fmtDateTime,
  parseISODate,
  todayISO,
} from "@/lib/dates";
import { careRecordsFor } from "@/domain/care";
import {
  appointmentCountdown,
  appointmentTitle,
  appointmentWhen,
  REMINDERS_HORIZON_DAYS,
  upcomingAppointments,
  type UpcomingAppointment,
} from "@/domain/appointments";
import { categoryConfig, recordDisplayTitle, type CategoryConfig } from "@/domain/categories";
import { isDosePending, isPendingExpired, withDoseStatus } from "@/domain/medications";
import { useDataStore } from "@/store/data";
import { useUiStore } from "@/store/ui";
import { navigate } from "@/router";
import { Icon } from "@/components/ui/Icon";
import { SectionTitle } from "@/components/ui/Field";
import { EmptyState } from "@/components/ui/EmptyState";
import { PetAvatar } from "@/features/pets/PetAvatar";
import { CalendarSheet } from "@/features/forms/CalendarSheet";
import type { CareRecord, Dose, DueStatusInfo, MedicationRecord, Pet } from "@/types";

interface CareItem {
  pet: Pet;
  rec: CareRecord;
  cfg: CategoryConfig;
  st: DueStatusInfo;
}

function MedReminderRow({ pet, med, next }: { pet: Pet; med: MedicationRecord; next: Dose }) {
  const { putRecord } = useDataStore();
  const { toast } = useUiStore();
  const overdue = new Date(next.scheduledAt) < new Date();
  const expired = isPendingExpired(next, med.frequencyHours);
  const metaStyle: React.CSSProperties = expired
    ? { color: "var(--red)", fontWeight: 700 }
    : overdue
      ? { color: "var(--peach)", fontWeight: 700 }
      : {};
  const metaTxt = expired ? "Provavelmente não aplicada — " : overdue ? "Atrasada — " : "";

  const mark = async (status: "done" | "missed") => {
    const idx = med.doses.indexOf(next);
    const updated: MedicationRecord = {
      ...med,
      doses: med.doses.map((d, i) => (i === idx ? withDoseStatus(d, status) : d)),
    };
    await putRecord(updated);
    toast(status === "done" ? "Dose marcada como aplicada!" : "Dose marcada como não aplicada");
  };

  return (
    <div className="pet-card">
      <PetAvatar pet={pet} style={{ width: 46, height: 46 }} />
      <div
        className="pet-card-info"
        style={{ cursor: "pointer" }}
        onClick={() => navigate(`#/pet/${pet.id}/medication`)}
      >
        <h3 style={{ fontSize: 15 }}>{med.name}</h3>
        <div className="meta" style={metaStyle}>
          {pet.name} · {metaTxt}
          {fmtDateTime(next.scheduledAt)}
        </div>
      </div>
      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
        <button
          className="btn btn-sm btn-primary"
          aria-label="Marcar como aplicada"
          onClick={(e) => {
            e.stopPropagation();
            mark("done");
          }}
        >
          <Icon name="check" />
        </button>
        <button
          className="btn btn-sm btn-danger"
          aria-label="Marcar como não aplicada"
          onClick={(e) => {
            e.stopPropagation();
            mark("missed");
          }}
        >
          <Icon name="close" />
        </button>
      </div>
    </div>
  );
}

function ReminderRow({ item }: { item: CareItem }) {
  const { openSheet } = useUiStore();
  const { pet, rec, cfg, st } = item;
  const color =
    st.status === "overdue" ? "var(--red)" : st.status === "soon" ? "var(--peach)" : "var(--mint)";
  const txt = st.status === "overdue" ? `Atrasado há ${st.days}d` : `Em ${st.days}d`;
  const title = recordDisplayTitle(rec, cfg);
  return (
    <div className="pet-card">
      <PetAvatar pet={pet} style={{ width: 46, height: 46 }} />
      <div
        className="pet-card-info"
        style={{ cursor: "pointer" }}
        onClick={() => navigate(`#/pet/${pet.id}/${rec.category}`)}
      >
        <h3 style={{ fontSize: 15 }}>{title}</h3>
        <div className="meta">
          {pet.name} · {cfg.title} · {fmtDate(rec.nextDate)}
        </div>
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
        <span className="chip" style={{ background: "transparent", color, fontWeight: 800 }}>
          {txt}
        </span>
        <button
          className="btn btn-sm btn-secondary"
          aria-label="Agendar no calendário"
          style={{ padding: "6px 8px", fontSize: 16 }}
          onClick={(e) => {
            e.stopPropagation();
            openSheet(
              <CalendarSheet
                petName={pet.name}
                title={title}
                dateISO={rec.nextDate!}
                notes={rec.notes || ""}
              />
            );
          }}
        >
          📅
        </button>
      </div>
    </div>
  );
}

function AppointmentRow({ item }: { item: UpcomingAppointment }) {
  const { openSheet } = useUiStore();
  const { pet, rec } = item;
  const title = appointmentTitle(rec);
  const who = rec.vet ? " · " + rec.vet : "";
  return (
    <div className="pet-card">
      <PetAvatar pet={pet} style={{ width: 46, height: 46 }} />
      <div
        className="pet-card-info"
        style={{ cursor: "pointer" }}
        onClick={() => navigate(`#/pet/${pet.id}/${rec.category}`)}
      >
        <h3 style={{ fontSize: 15 }}>{title}</h3>
        <div className="meta">
          {pet.name} · {appointmentWhen(rec)}
          {who}
        </div>
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
        <span
          className="chip"
          style={{ background: "transparent", color: "var(--pink-strong)", fontWeight: 800 }}
        >
          {appointmentCountdown(rec.date)}
        </span>
        <button
          className="btn btn-sm btn-secondary"
          aria-label="Agendar no calendário"
          style={{ padding: "6px 8px", fontSize: 16 }}
          onClick={(e) => {
            e.stopPropagation();
            openSheet(
              <CalendarSheet
                petName={pet.name}
                title={title}
                dateISO={rec.date}
                time={rec.time}
                notes={rec.notes || ""}
              />
            );
          }}
        >
          📅
        </button>
      </div>
    </div>
  );
}

export function RemindersView() {
  const { pets, records } = useDataStore();
  const today = todayISO();
  // Lembretes mostram só o que vence até daqui a 30 dias; atrasados sempre aparecem.
  const horizon = addDaysISO(today, REMINDERS_HORIZON_DAYS);
  let hiddenLater = 0;

  const items: CareItem[] = [];
  pets.forEach((pet) => {
    careRecordsFor(records, pets, pet.id).forEach((rec) => {
      if (!rec.nextDate) return;
      if (rec.nextDate > horizon) {
        hiddenLater++;
        return;
      }
      items.push({ pet, rec, cfg: categoryConfig(rec.category), st: dueStatus(rec.nextDate) });
    });
  });

  const horizonEnd = parseISODate(horizon);
  horizonEnd.setHours(23, 59, 59, 999);
  const medItems: { pet: Pet; med: MedicationRecord; next: Dose }[] = [];
  pets.forEach((pet) => {
    records
      .filter((r): r is MedicationRecord => r.petId === pet.id && r.category === "medication")
      .forEach((med) => {
        const next = med.doses.find(isDosePending);
        if (!next) return;
        if (new Date(next.scheduledAt) > horizonEnd) {
          hiddenLater++;
          return;
        }
        medItems.push({ pet, med, next });
      });
  });
  medItems.sort(
    (a, b) => new Date(a.next.scheduledAt).getTime() - new Date(b.next.scheduledAt).getTime()
  );

  const allAppointments = upcomingAppointments(records, pets);
  const appointments = allAppointments.filter((a) => a.rec.date <= horizon);
  hiddenLater += allAppointments.length - appointments.length;

  const laterNote = hiddenLater > 0 && (
    <p style={{ fontSize: 13, color: "var(--text-muted)", textAlign: "center", margin: "18px 0" }}>
      + {hiddenLater} {hiddenLater === 1 ? "lembrete" : "lembretes"} depois dos próximos{" "}
      {REMINDERS_HORIZON_DAYS} dias — veja na ficha de cada pet.
    </p>
  );

  if (items.length === 0 && medItems.length === 0 && appointments.length === 0) {
    return (
      <>
        <EmptyState
          icon="bell"
          title="Tudo certo por aqui!"
          text={`Nada vence nos próximos ${REMINDERS_HORIZON_DAYS} dias. Próximas doses de vacina, antipulgas, vermífugo e medicamentos, e consultas, exames e cirurgias agendados aparecem aqui.`}
        />
        {laterNote}
      </>
    );
  }

  items.sort(
    (a, b) => daysBetween(today, a.rec.nextDate!) - daysBetween(today, b.rec.nextDate!)
  );
  const overdue = items.filter((i) => i.st.status === "overdue");
  const soon = items.filter((i) => i.st.status === "soon");
  const later = items.filter((i) => i.st.status === "ok");

  const section = (title: string, arr: CareItem[]) =>
    arr.length > 0 && (
      <>
        <SectionTitle>{title}</SectionTitle>
        {arr.map((it) => (
          <ReminderRow key={it.rec.id} item={it} />
        ))}
      </>
    );

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
    >
      {medItems.length > 0 && (
        <>
          <SectionTitle>Medicamentos</SectionTitle>
          {medItems.map((it) => (
            <MedReminderRow key={it.med.id} pet={it.pet} med={it.med} next={it.next} />
          ))}
        </>
      )}
      {appointments.length > 0 && (
        <>
          <SectionTitle>Agendamentos</SectionTitle>
          {appointments.map((it) => (
            <AppointmentRow key={it.rec.id} item={it} />
          ))}
        </>
      )}
      {section("Atrasados", overdue)}
      {section("Próximos 7 dias", soon)}
      {section(`Até ${REMINDERS_HORIZON_DAYS} dias`, later)}
      {laterNote}
    </motion.div>
  );
}
