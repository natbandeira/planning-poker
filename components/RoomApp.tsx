"use client";
import { useCallback, useEffect, useState } from "react";
import { clearJoined, getHostKey, getJoined, getPid, getProfile, saveHostKey, saveJoined, saveProfile, useRoom } from "@/lib/client";
import { Join } from "./Join";
import { Room } from "./Room";
import { Logo, Toast } from "./ui";

export function RoomApp({ id }: { id: string }) {
  const [ids, setIds] = useState<{ pid: string; hostKey: string | null } | null>(null);
  const [joined, setJoined] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);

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

  const { view, error, act, host, refresh } = useRoom(id, ids?.pid ?? null, ids?.hostKey ?? null);
  const notify = useCallback((msg: string, err?: boolean) => setToast({ msg, err }), []);

  if (!ids || (!view && !error)) {
    return (
      <main className="center-page">
        <Logo />
      </main>
    );
  }

  if (!view) {
    const notFound = /não encontrada/i.test(error || "");
    return (
      <main className="center-page">
        <div className="panel join-card" style={{ textAlign: "center", alignItems: "center" }}>
          <Logo />
          <h1 style={{ fontSize: 26 }}>{notFound ? "Sala não encontrada" : "Sem conexão"}</h1>
          <p className="muted">{notFound ? "O link pode estar errado, ou a sala expirou (salas somem depois de 120 dias sem uso)." : error}</p>
          <a className="btn btn-primary" href="/">Criar uma sala</a>
        </div>
      </main>
    );
  }

  const me = view.participants.find((p) => p.id === ids.pid);
  const needsJoin = !joined || !me || me.lastSeen === 0 || editingProfile;

  if (needsJoin) {
    const profile = me ? { nick: me.nick, icon: me.icon, color: me.color } : getProfile();
    return (
      <Join
        initial={profile}
        isHost={view.isHost}
        sprintLabel={`${view.sprint.number ? `Sprint ${view.sprint.number} · ` : ""}${view.name}`}
        onJoin={async (p) => {
          await act({ action: "join", nick: p.nick, icon: p.icon, color: p.color, observer: p.observer });
          saveProfile({ nick: p.nick, icon: p.icon, color: p.color });
          saveJoined(id, p.observer);
          setJoined(true);
          setEditingProfile(false);
        }}
      />
    );
  }

  return (
    <>
      <Room
        view={view}
        pid={ids.pid}
        hostKey={ids.hostKey}
        offline={!!error}
        act={act}
        host={host}
        refresh={refresh}
        notify={notify}
        onProfile={() => setEditingProfile(true)}
        onLeave={async () => {
          await act({ action: "leave" }).catch(() => {});
          clearJoined(id);
          location.href = "/";
        }}
      />
      {toast && <Toast msg={toast.msg} err={toast.err} onDone={() => setToast(null)} />}
    </>
  );
}
