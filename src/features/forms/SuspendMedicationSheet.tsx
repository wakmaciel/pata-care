import { useState } from "react";
import { fmtDateTime, pad, todayISO } from "@/lib/dates";
import { isDosePending, suspendMedication } from "@/domain/medications";
import { useDataStore } from "@/store/data";
import { useUiStore } from "@/store/ui";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Field } from "@/components/ui/Field";
import { SheetHeader } from "@/components/ui/OverlayHost";
import { MedicationChecklistSheet } from "@/features/forms/MedicationChecklistSheet";
import type { MedicationRecord, Pet } from "@/types";

/** Interrompe um tratamento — agora ou a partir de uma data/hora futura. */
export function SuspendMedicationSheet({ med, pet }: { med: MedicationRecord; pet: Pet }) {
  const { putRecord } = useDataStore();
  const { openSheet, toast } = useUiStore();
  const now = new Date();
  const [at, setAt] = useState(
    todayISO() + "T" + pad(now.getHours()) + ":" + pad(now.getMinutes())
  );
  const [reason, setReason] = useState("");

  const atTime = at ? new Date(at).getTime() : NaN;
  const affected = Number.isFinite(atTime)
    ? med.doses.filter((d) => isDosePending(d) && new Date(d.scheduledAt).getTime() >= atTime)
        .length
    : 0;

  const onConfirm = async () => {
    if (!at || !Number.isFinite(atTime)) return toast("Informe a partir de quando suspender");
    const atISO = new Date(at).toISOString();
    await putRecord(suspendMedication(med, atISO, reason));
    toast(
      atTime > Date.now()
        ? "Medicamento será suspenso em " + fmtDateTime(atISO)
        : "Medicamento suspenso"
    );
    openSheet(<MedicationChecklistSheet medId={med.id} pet={pet} />);
  };

  return (
    <div>
      <SheetHeader title={"Suspender " + med.name} />
      <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 14 }}>
        As doses previstas a partir desse momento deixam de ser cobradas e param de gerar avisos.
        O histórico das doses já aplicadas fica guardado.
      </p>
      <Field label="Parar a partir de">
        <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
      </Field>
      <Field label="Motivo (opcional)">
        <input
          type="text"
          placeholder="Ex: Orientação do veterinário, reação alérgica..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
      <div className="scheduled-hint">
        <Icon name="info" />
        <span>
          {affected === 0
            ? "Nenhuma dose pendente depois desse momento."
            : `${affected} dose${affected === 1 ? "" : "s"} pendente${affected === 1 ? "" : "s"} ${
                affected === 1 ? "será cancelada" : "serão canceladas"
              }.`}
        </span>
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
        <Button
          variant="secondary"
          block
          onClick={() => openSheet(<MedicationChecklistSheet medId={med.id} pet={pet} />)}
        >
          Voltar
        </Button>
        <Button variant="danger" block onClick={onConfirm}>
          <Icon name="close" /> Suspender
        </Button>
      </div>
    </div>
  );
}
