import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../auth/hooks/useAuth';
import { useAccount } from '../auth/hooks/useAccount';
import { formatEventDateTime } from '../events/utils/eventDateTime';
import { formatMemberDate } from '../members/presentation/legajoPresentation';
import { campaignCommand, campaignDirectory, getCampaign, listCampaigns } from './service';
import type { Campaign, CampaignDetail, CampaignMember } from './types';
import '../../styles/campaigns.css';

function CampaignForm({
  campaign,
  directory,
  isAdmin,
  busy,
  onSave,
}: {
  campaign?: Campaign;
  directory: CampaignMember[];
  isAdmin: boolean;
  busy: boolean;
  onSave: (data: Record<string, unknown>) => Promise<unknown>;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void onSave({
      title: data.get('title'),
      system: data.get('system'),
      premise: data.get('premise'),
      tone: data.get('tone'),
      agreements: data.get('agreements'),
      masterMemberId: isAdmin ? data.get('masterMemberId') : campaign?.masterMemberId,
      participantIds: data.getAll('participantIds'),
    });
  };
  return (
    <form className="campaign-form" onSubmit={submit}>
      <label>
        Nombre de la campaña
        <input name="title" required maxLength={100} defaultValue={campaign?.title} />
      </label>
      <label>
        Sistema
        <input name="system" required maxLength={100} defaultValue={campaign?.system} />
      </label>
      {isAdmin && (
        <label>
          Director/a
          <select name="masterMemberId" required defaultValue={campaign?.masterMemberId || ''}>
            <option value="" disabled>
              Seleccionar socio activo
            </option>
            {directory.map((member) => (
              <option key={member.id} value={member.id}>
                {member.displayName}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Propuesta
        <textarea name="premise" maxLength={2000} defaultValue={campaign?.premise} />
      </label>
      <label>
        Tono y estilo de juego
        <textarea name="tone" maxLength={500} defaultValue={campaign?.tone} />
      </label>
      <label>
        Acuerdos, límites de contenido y reglas de la casa
        <textarea name="agreements" maxLength={2000} defaultValue={campaign?.agreements} />
      </label>
      <fieldset>
        <legend>Jugadores vinculados</legend>
        <p>El director queda vinculado automáticamente. Hasta 30 socios en total.</p>
        <div className="campaign-roster-options">
          {directory.map((member) => (
            <label key={member.id}>
              <input
                type="checkbox"
                name="participantIds"
                value={member.id}
                defaultChecked={campaign?.participantIds.includes(member.id)}
              />
              {member.displayName}
            </label>
          ))}
        </div>
      </fieldset>
      <button disabled={busy || directory.length === 0}>
        {busy ? 'Guardando…' : campaign ? 'Guardar campaña' : 'Crear campaña'}
      </button>
    </form>
  );
}

function CampaignHub({ embedded = false }: { embedded?: boolean }) {
  const { account } = useAccount();
  const admin = account?.role === 'admin';
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selected, setSelected] = useState('');
  const [detail, setDetail] = useState<CampaignDetail | null>(null);
  const [directory, setDirectory] = useState<CampaignMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      setDetail((previous) => (previous?.campaign.id === selected ? previous : null));
      try {
        const list = await listCampaigns();
        if (!active) return;
        setCampaigns(list);
        if (selected && list.some((c) => c.id === selected)) {
          const result = await getCampaign(selected);
          if (!active) return;
          setDetail(result);
          if (result.canManage) {
            const members = await campaignDirectory();
            if (active) setDirectory(members);
          }
        } else if (admin) {
          const members = await campaignDirectory();
          if (active) setDirectory(members);
        }
      } catch (reason) {
        if (active)
          setError(reason instanceof Error ? reason.message : 'No pudimos cargar tus campañas.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [selected, reload, admin]);
  async function save(command: string, data: Record<string, unknown> = {}) {
    if (busy) return false;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await campaignCommand(command, { campaignId: selected, ...data });
      setNotice('Cambios guardados.');
      if (
        command === 'create' &&
        result &&
        typeof result === 'object' &&
        'id' in result &&
        typeof result.id === 'string'
      )
        setSelected(result.id);
      else setReload((value) => value + 1);
      return true;
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'No pudimos guardar. Tus cambios siguen en el formulario.',
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function submit(command: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const saved = await save(command, Object.fromEntries(new FormData(form).entries()));
    if (saved && (command === 'session' || command === 'journal')) form.reset();
  }
  const current = detail?.campaign.id === selected ? detail.campaign : undefined;
  const active = current?.status === 'active';
  return (
    <section className="campaign-workspace" aria-labelledby="campaign-workspace-title">
      <header>
        <div>
          <p className="eyebrow">SIERPES / CAMPAÑAS</p>
          {embedded ? (
            <h2 id="campaign-workspace-title">Historias en juego.</h2>
          ) : (
            <h1 id="campaign-workspace-title">Historias en juego.</h1>
          )}
          <p>Agenda, jugadores y diario de cada campaña.</p>
        </div>
        {admin && (
          <button
            disabled={busy}
            onClick={() => {
              setSelected('');
              setDetail(null);
            }}
          >
            Nueva campaña
          </button>
        )}
      </header>
      {error && (
        <div className="campaign-error" role="alert">
          <p>{error}</p>
          <button disabled={busy} onClick={() => setReload((value) => value + 1)}>
            Volver a cargar
          </button>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      <label className="campaign-selector">
        Campaña
        <select
          disabled={busy || loading}
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          <option value="">{admin ? 'Crear una campaña' : 'Seleccionar campaña'}</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
              {c.status === 'archived' ? ' · Archivada' : ''}
            </option>
          ))}
        </select>
      </label>
      {loading && <p role="status">Cargando campañas…</p>}
      {!loading && !selected && admin && (
        <div className="campaign-panel">
          <h2>Nueva campaña</h2>
          <CampaignForm
            directory={directory}
            isAdmin
            busy={busy}
            onSave={(data) => save('create', data)}
          />
        </div>
      )}
      {!loading && !selected && !admin && (
        <p>
          {campaigns.length
            ? 'Elegí una campaña para consultar su agenda y diario.'
            : 'Todavía no estás vinculado a una campaña. La administración o tu director pueden agregarte.'}
        </p>
      )}
      {current && detail && (
        <>
          <article className="campaign-panel">
            <div className="campaign-title">
              <div>
                <p className="eyebrow">
                  {current.system} / {active ? 'EN CURSO' : 'ARCHIVADA'}
                </p>
                <h2>{current.title}</h2>
              </div>
              {detail.canManage && (
                <button
                  disabled={busy}
                  onClick={() => void save('archive', { status: active ? 'archived' : 'active' })}
                >
                  {active ? 'Archivar campaña' : 'Reabrir campaña'}
                </button>
              )}
            </div>
            <p className="campaign-prose">{current.premise}</p>
            <dl className="campaign-facts">
              <div>
                <dt>Director/a</dt>
                <dd>{detail.roster.find((m) => m.id === current.masterMemberId)?.displayName}</dd>
              </div>
              <div>
                <dt>Jugadores</dt>
                <dd>
                  {detail.roster
                    .filter((m) => m.id !== current.masterMemberId)
                    .map((m) => m.displayName)
                    .join(', ') || 'Todavía sin jugadores vinculados'}
                </dd>
              </div>
              <div>
                <dt>Tono y estilo</dt>
                <dd>{current.tone || 'Por acordar'}</dd>
              </div>
              <div>
                <dt>Acuerdos de la mesa</dt>
                <dd>{current.agreements || 'Por acordar con el grupo'}</dd>
              </div>
            </dl>
            {detail.canManage && (
              <details>
                <summary>Editar campaña y jugadores</summary>
                <CampaignForm
                  key={current.id}
                  campaign={current}
                  directory={directory}
                  isAdmin={admin}
                  busy={busy}
                  onSave={(data) => save('update', data)}
                />
              </details>
            )}
          </article>
          <section className="campaign-panel">
            <h2>Agenda de sesiones</h2>
            <p className="campaign-muted">Fechas y horas de Rosario, Argentina.</p>
            {detail.sessions.length === 0 && <p>Todavía no hay sesiones programadas.</p>}
            {[...detail.sessions]
              .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
              .map((session) => (
                <article className="campaign-session" key={session.id}>
                  <h3>{formatEventDateTime(session.startsAt)}</h3>
                  <p>
                    {session.location} ·{' '}
                    {session.status === 'cancelled' ? 'Cancelada' : 'Programada'}
                  </p>
                  <ul>
                    {detail.roster.map((member) => (
                      <li key={member.id}>
                        {member.displayName}
                        <span>
                          {({ yes: 'Confirmó', no: 'No asiste', maybe: 'Por confirmar' } as const)[
                            session.responses[member.id]
                          ] || 'Sin respuesta'}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {active &&
                    session.status === 'scheduled' &&
                    account?.memberId &&
                    current.participantIds.includes(account.memberId) && (
                      <div className="campaign-actions">
                        {(['yes', 'maybe', 'no'] as const).map((response) => (
                          <button
                            key={response}
                            aria-pressed={session.responses[account.memberId!] === response}
                            disabled={busy}
                            onClick={() => void save('rsvp', { sessionId: session.id, response })}
                          >
                            {response === 'yes'
                              ? 'Asisto'
                              : response === 'no'
                                ? 'No puedo'
                                : 'Por confirmar'}
                          </button>
                        ))}
                      </div>
                    )}
                  {detail.canManage && active && session.status === 'scheduled' && (
                    <button
                      disabled={busy}
                      onClick={() => void save('cancelSession', { sessionId: session.id })}
                    >
                      Cancelar sesión
                    </button>
                  )}
                </article>
              ))}
            {detail.canManage && active && (
              <details>
                <summary>Programar sesión</summary>
                <form className="campaign-form" onSubmit={(event) => submit('session', event)}>
                  <label>
                    Fecha y hora
                    <input type="datetime-local" name="startsAt" required />
                  </label>
                  <label>
                    Lugar o enlace de la mesa
                    <input name="location" required maxLength={200} />
                  </label>
                  <button disabled={busy}>Programar sesión</button>
                </form>
              </details>
            )}
          </section>
          <section className="campaign-panel">
            <h2>Diario compartido</h2>
            {detail.journal.length === 0 && <p>Los resúmenes de las partidas aparecerán acá.</p>}
            {[...detail.journal]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((entry) => (
                <article className="campaign-journal" key={entry.id}>
                  <p className="campaign-muted">{formatMemberDate(entry.date, true)}</p>
                  <h3>{entry.title}</h3>
                  <p className="campaign-prose">{entry.summary}</p>
                </article>
              ))}
            {detail.canManage && active && (
              <details>
                <summary>Agregar resumen de sesión</summary>
                <form className="campaign-form" onSubmit={(event) => submit('journal', event)}>
                  <label>
                    Fecha
                    <input type="date" name="date" required />
                  </label>
                  <label>
                    Título
                    <input name="title" required maxLength={100} />
                  </label>
                  <label>
                    Resumen y pendientes
                    <textarea name="summary" required maxLength={10000} />
                  </label>
                  <button disabled={busy}>Publicar resumen al grupo</button>
                </form>
              </details>
            )}
          </section>
          {detail.canReadSecrets && (
            <section className="campaign-panel campaign-private">
              <h2>Notas privadas del director</h2>
              <p>
                Solo el director asignado puede leer estas notas. Los jugadores y las cuentas
                administrativas sin ese vínculo no las reciben.
              </p>
              <form className="campaign-form" onSubmit={(event) => submit('privateNotes', event)}>
                <label>
                  Preparación, secretos y próximos pasos
                  <textarea
                    name="notes"
                    maxLength={20000}
                    defaultValue={detail.privateNotes}
                    disabled={!active}
                  />
                </label>
                <button disabled={busy || !active}>Guardar notas privadas</button>
              </form>
            </section>
          )}
        </>
      )}
    </section>
  );
}
export function CampaignWorkspace({ embedded = false }: { embedded?: boolean }) {
  const { user } = useAuth();
  return user ? <CampaignHub key={user.uid} embedded={embedded} /> : null;
}
