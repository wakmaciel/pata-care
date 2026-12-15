import { appointmentCountdown } from "@/domain/appointments";
import { Icon } from "@/components/ui/Icon";

/** Aviso nos formulários de consulta/cirurgia quando a data escolhida está no futuro. */
export function ScheduledHint({ date }: { date: string }) {
  return (
    <div className="scheduled-hint">
      <Icon name="calendar" />
      <span>
        <b>Agendamento</b> · {appointmentCountdown(date)}. Aparece em Lembretes e você recebe um
        aviso na véspera e no dia.
      </span>
    </div>
  );
}
