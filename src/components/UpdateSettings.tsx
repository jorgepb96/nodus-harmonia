import { useCallback, useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import type { UpdateStatus, UpdatePreferences } from "../../shared/updates";
type Perform = (work: () => Promise<unknown>) => Promise<unknown>;
import { Button } from "./ui";
import { useT } from "../i18n";
import { updateStatusMessage, type UpdateInstallation } from "./UpdateBanner";
export function UpdateSettings({ installation, perform, onWhatsNew }: {
  installation: UpdateInstallation;
  perform: Perform;
  onWhatsNew?: () => void;
}) {
  const t = useT(),
    [state, setState] = useState<UpdateStatus | null>(null);
  // Notices published between releases: on by default, off stops the request.
  const [notices, setNotices] = useState<boolean | null>(null);
  useEffect(() => {
    const read = () =>
      void window.harmonia
        .call("announcementsList")
        .then((s) => setNotices(s.enabled))
        .catch(() => {});
    read();
    return window.harmonia.onChange((scope) => {
      if (scope === "announcements") read();
    });
  }, []);
  const load = useCallback(
    async () => setState(await window.harmonia.call("updateStatus")),
    [],
  );
  useEffect(() => {
    void load();
    return window.harmonia.onChange((scope) => {
      if (scope === "updates") void load();
    });
  }, [load]);
  const action = (work: () => Promise<unknown>) =>
    void perform(async () => {
      await work();
      await load();
    });
  const configure = (patch: Partial<UpdatePreferences>) =>
    action(() =>
      window.harmonia.call("updateConfigure", { ...state!.preferences, ...patch }),
    );
  if (!state) return null;
  const installing = installation.requested || state.status === "installing" || state.status === "backing-up",
    busy = installing || state.status === "checking" || state.status === "downloading";
  return (
    <section className="settings-section stack">
      <h2>{t("Actualizaciones y novedades")}</h2>
      <p className="row">
        {t("Versión instalada")}: {state.currentVersion}
        {onWhatsNew && (
          <Button onClick={onWhatsNew} data-testid="whats-new-open">
            {t("Ver novedades")}
          </Button>
        )}
      </p>
      <label className="check-label">
        <input
          type="checkbox"
          disabled={busy}
          checked={state.preferences.automaticChecks}
          onChange={(e) => configure({ automaticChecks: e.target.checked })}
        />
        {t("Buscar actualizaciones automáticamente")}
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          disabled={busy}
          checked={state.preferences.autoDownload}
          onChange={(e) => configure({ autoDownload: e.target.checked })}
        />
        {t("Descargar automáticamente las versiones compatibles")}
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          disabled={installing}
          checked={state.preferences.beta}
          onChange={(e) => configure({ beta: e.target.checked })}
        />
        {t("Recibir versiones beta")}
      </label>
      <p className="hint">
        {t(
          "Las versiones estables son el canal predeterminado. No se instalan versiones anteriores ni se instala una actualización por el simple hecho de cerrar Harmonia.",
        )}
      </p>
      {notices !== null && (
        <>
          <label className="check-label">
            <input
              type="checkbox"
              checked={notices}
              data-testid="toggle-announcements"
              onChange={(e) =>
                void perform(async () => setNotices((await window.harmonia.call("announcementsConfigure", { enabled: e.target.checked })).enabled))
              }
            />
            {t("Recibir avisos de Harmonia")}
          </label>
          <p className="hint">
            {t(
              "Avisos publicados entre versiones (encuestas, incidencias conocidas, cambios importantes), en la campana de la cabecera. Se consulta un archivo público cada cuatro horas, sin enviar ningún identificador ni dato tuyo. Al desactivarlo, Harmonia deja de hacer esa consulta.",
            )}
          </p>
        </>
      )}
      <div role="status">{updateStatusMessage(state, t, installation.requested)}</div>
      {state.backupWarning && (
        <p className="hint">
          {t("La copia previa no pudo completarse:")} {state.backupWarning}
        </p>
      )}
      {state.progress !== null && <progress value={state.progress} max={100} />}
      <div className="row wrap">
        <Button
          disabled={busy || state.status === "disabled"}
          onClick={() => action(() => window.harmonia.call("updateCheck"))}
        >
          <RefreshCw size={16} />
          {t("Comprobar actualizaciones")}
        </Button>
        {state.status === "available" && (
          <Button
            onClick={() => action(() => window.harmonia.call("updateDownload"))}
          >
            <Download size={16} />
            {t("Descargar actualización")}
          </Button>
        )}
        {state.status === "downloaded" && (
          <Button primary disabled={installing} onClick={() => void installation.request()}>
            {t("Instalar y reiniciar")}
          </Button>
        )}
      </div>
      <p className="hint">
        {t(
          "Antes de instalar se guarda una copia verificada de tu progreso; una beta no se instala sin ella.",
        )}
      </p>
    </section>
  );
}
