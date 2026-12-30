"use client";
import { useCallback, useEffect, useState } from "react";
import { clearJoined, getHostKey, getJoined, getPid, getProfile, saveHostKey, saveJoined, saveProfile, useRoom } from "@/lib/client";
import type { Card } from "@/lib/types";
import { Join } from "./Join";
import { Room } from "./Room";
import { Finished, HostLobby, WaitingRoom } from "./Lobby";
import { ExportModal, FinishModal, ImportModal } from "./Modals";
import { CardEditor, SprintEditor } from "./Editors";
import { Logo, Toast } from "./ui";

type ModalName = "import" | "export" | "finish" | "sprint" | null;

export function RoomApp({ id }: { id: string }) {
  const [ids, setIds] = useState<{ pid: string; hostKey: string | null } | null>(null);
  const [joined, setJoined] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalName>(null);
  const [editing, setEditing] = useState<Card | "new" | null>(null);

  // lê o que fica no navegador (pid, chave de host); um link #host=… vira host neste aparelho
  useEffect(() => {
    const m = location.hash.match(/host=([A-Za-z0-9_-]+)/);
    if (m) {
      saveHostKey(id, m[1]);
      history.replaceState(null, "", location.pathname);
    }
    setIds({ pid: getPid(), hostKey: getHostKey(id) });
    setJoined(!!getJoined(id));
  }, [id]);

  const room = useRoom(id, ids?.pid ?? null, ids?.hostKey ?? null);
  const { view, act } = room;
  const notify = useCallback((msg: string) => setError(msg), []);
  const host = useCallback(
    async (op: Record<string, unknown>) => {
      try {
        await room.host(op);
      } catch (e) {
        notify(e instanceof Error ? e.message : "Erro");
        throw e;
      }
    },
    [room, notify],
  );

  if (!ids || (!view && !room.error)) {
    return (
      <main className="center-page">
        <Logo />
      </main>
    );
  }

  if (!view) {
    const notFound = /não encontrada/i.test(room.error || "");
    return (
      <main className="center-page">
        <div className="panel join-card" style={{ textAlign: "center", alignItems: "center" }}>
          <Logo />
          <h1 style={{ fontSize: 26 }}>{notFound ? "Sala não encontrada" : "Sem conexão"}</h1>
          <p className="muted">{notFound ? "O link pode estar errado, ou a sala expirou (salas somem depois de 120 dias sem uso)." : room.error}</p>
          <a className="btn btn-primary" href="/">Criar uma sala</a>
        </div>
      </main>
    );
  }

  const toast = error && <Toast msg={error} onDone={() => setError(null)} />;

  /* ---------- participante ---------- */
  if (!view.isHost) {
    const me = view.participants.find((p) => p.id === ids.pid);
    const needsJoin = !joined || !me || me.lastSeen === 0 || editingProfile;
    if (needsJoin) {
      const profile = me ? { nick: me.nick, icon: me.icon, color: me.color, back: me.back } : getProfile();
      return (
        <Join
          initial={profile}
          sprintLabel={`${view.sprint.number ? `Sprint ${view.sprint.number} · ` : ""}${view.name}`}
          onCancel={editingProfile && me && me.lastSeen > 0 ? () => setEditingProfile(false) : undefined}
          onJoin={async (p) => {
            await act({ action: "join", ...p });
            saveProfile(p);
            saveJoined(id, false);
            setJoined(true);
            setEditingProfile(false);
          }}
        />
      );
    }
    const leave = async () => {
      await act({ action: "leave" }).catch(() => {});
      clearJoined(id);
      location.href = "/";
    };
    if (view.finished) return <Finished view={view} pid={ids.pid} />;
    if (!view.started)
      return (
        <>
          <WaitingRoom view={view} pid={ids.pid} onProfile={() => setEditingProfile(true)} />
          {toast}
        </>
      );
    return (
      <>
        <Room
          view={view}
          pid={ids.pid}
          offline={!!room.error}
          act={act}
          host={host}
          notify={notify}
          onEditCard={() => {}}
          onImport={() => {}}
          onExport={() => {}}
          onFinish={() => {}}
          onSprint={() => {}}
          onProfile={() => setEditingProfile(true)}
          onLeave={leave}
        />
        {toast}
      </>
    );
  }

  /* ---------- host (PO) ---------- */
  const hostKey = ids.hostKey!;
  let screen: React.ReactNode;
  if (view.finished) {
    screen = <Finished view={view} onExport={() => setModal("finish")} onReopen={() => host({ type: "reopen" }).catch(() => {})} />;
  } else if (!view.started) {
    screen = <HostLobby view={view} onStart={() => host({ type: "start" }).catch(() => {})} onImport={() => setModal("import")} onAdd={() => setEditing("new")} onSprint={() => setModal("sprint")} />;
  } else {
    screen = (
      <Room
        view={view}
        pid={ids.pid}
        offline={!!room.error}
        act={act}
        host={host}
        notify={notify}
        onEditCard={setEditing}
        onImport={() => setModal("import")}
        onExport={() => setModal("export")}
        onFinish={() => setModal("finish")}
        onSprint={() => setModal("sprint")}
        onProfile={() => {}}
        onLeave={() => {}}
      />
    );
  }

  return (
    <>
      {view.storage === "memory" && (
        <div className="banner">
          Banco não conectado: a sala está só na memória do servidor e pode sumir. Abra <a href="/api/health" target="_blank">/api/health</a> pra ver o diagnóstico.
        </div>
      )}
      {screen}
      {modal === "import" && <ImportModal view={view} hostKey={hostKey} host={host} refresh={room.refresh} notify={notify} onClose={() => setModal(null)} />}
      {modal === "export" && <ExportModal view={view} onClose={() => setModal(null)} />}
      {modal === "finish" && (
        <FinishModal
          view={view}
          hostKey={hostKey}
          host={async (op) => {
            await host(op);
            if (op.type === "finish") setModal(null);
          }}
          notify={notify}
          onClose={() => setModal(null)}
        />
      )}
      {modal === "sprint" && (
        <SprintEditor
          name={view.name}
          sprint={view.sprint}
          hostLink={`${location.origin}/r/${view.id}#host=${hostKey}`}
          onClose={() => setModal(null)}
          onSave={(v) => host({ type: "updateRoom", ...v })}
        />
      )}
      {editing && (
        <CardEditor
          card={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onDelete={editing === "new" ? undefined : () => host({ type: "removeCard", cardId: editing.id })}
          onSave={async (c) => {
            if (editing === "new") await host({ type: "addCards", cards: [c] });
            else await host({ type: "updateCard", cardId: editing.id, patch: { ...c, url: c.url ?? "" } });
          }}
        />
      )}
      {toast}
    </>
  );
}
