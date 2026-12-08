import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/app/providers/api/client";
import { useCan } from "@/modules/auth/model/permissions";
import { formatDateTime } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Field, inputClass } from "@/shared/ui/Field";
import { ErrorNote, Panel } from "@/shared/ui/Panel";
import { LISTING_STATUS, type ListingStatus } from "../model/fleet.types";
import { fleetService } from "../services/fleet.service";

const ROLE_LABEL: Record<string, string> = { admin: "Administrador", central: "Central" };

/** Situação do cadastro (RN-01.11): só "aprovado" vai ao site e aceita reserva. Aprovar é do admin. */
export function ListingPanel({ vehicleId, status }: { vehicleId: string; status: ListingStatus }) {
  const qc = useQueryClient();
  const canApprove = useCan("frota.aprovar");
  const events = useQuery({ queryKey: ["vehicles", vehicleId, "listing"], queryFn: () => fleetService.listingEvents(vehicleId) });
  const options = (Object.keys(LISTING_STATUS) as ListingStatus[]).filter((s) => s !== status && (s !== "aprovado" || canApprove));
  const [next, setNext] = useState<ListingStatus | "">("");
  const [reason, setReason] = useState("");
  const change = useMutation({
    mutationFn: () => fleetService.setListing(vehicleId, { status: next as ListingStatus, reason: reason.trim() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vehicles"] });
      toast.success("Situação alterada.");
      setNext("");
      setReason("");
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (next) change.mutate();
  };
  const st = LISTING_STATUS[status];

  return (
    <Panel className="space-y-5 p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-light">Situação do cadastro</h2>
          <p className="text-sm text-bone/55">
            {status === "aprovado" ? "Aparece no site e aceita reservas." : "Não aparece no site nem aceita reservas até ser aprovado."}
          </p>
        </div>
        <Badge tone={st.tone}>{st.label}</Badge>
      </div>

      <form onSubmit={submit} className="grid gap-4 md:grid-cols-[1fr_2fr_auto] md:items-end">
        <Field id="listing-status" label="Alterar situação">
          <select id="listing-status" className={inputClass} value={next} onChange={(e) => setNext(e.target.value as ListingStatus)}>
            <option value="">Escolha</option>
            {options.map((s) => <option key={s} value={s}>{LISTING_STATUS[s].label}</option>)}
          </select>
        </Field>
        <Field id="listing-reason" label={next === "aprovado" ? "Motivo (opcional)" : "Motivo"}>
          <input id="listing-reason" className={inputClass} value={reason} maxLength={500} required={next !== "" && next !== "aprovado"} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <Button type="submit" variant="outline" className="px-4 py-3" disabled={!next || change.isPending}>Salvar</Button>
      </form>
      {change.isError && <ErrorNote>{apiErrorMessage(change.error, "Não foi possível alterar a situação.")}</ErrorNote>}

      {(events.data ?? []).length > 0 && (
        <ul className="divide-y divide-white/[0.08] text-sm">
          {events.data!.slice().reverse().map((ev, i) => (
            <li key={i} className="flex flex-wrap items-center gap-3 py-3">
              <Badge tone={LISTING_STATUS[ev.to_status].tone}>{LISTING_STATUS[ev.to_status].label}</Badge>
              <span className="min-w-0 flex-1 text-bone/75">{ev.reason || "—"}</span>
              <span className="text-xs text-bone/45">{formatDateTime(ev.created_at)} · {ROLE_LABEL[ev.role] ?? "Sistema"}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
