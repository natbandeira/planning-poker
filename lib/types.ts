export type Phase = "discuss" | "vote" | "reveal";

export interface Sprint {
  number: string;
  start: string; // dd/mm/aaaa ou vazio
  end: string;
}

export interface Note {
  id: string;
  text: string;
}

export interface Card {
  id: string;
  key: string; // ex.: T07, PLA-3781 (pode ser vazio)
  title: string;
  tags: string[];
  description: string; // markdown
  url?: string; // link externo (Jira/Outline)
  notes: Note[]; // ajustes de descrição anotados pela PO
  final: number | null; // nota final fechada pela PO
  closedAt?: number;
}

export interface Participant {
  id: string;
  nick: string;
  icon: number;
  color: number;
  observer: boolean;
  /** verso da carta escolhido */
  back: number;
  lastSeen: number;
}

export interface RoomMeta {
  id: string;
  name: string;
  sprint: Sprint;
  createdAt: number;
  hostKeyHash: string;
}

export interface RoomState {
  phase: Phase;
  currentCardId: string | null;
  /** a host abriu a planning (antes disso, todo mundo fica no lobby) */
  started: boolean;
  /** a host encerrou a planning */
  finished: boolean;
}

/** O que o servidor devolve para o navegador. Votos da rodada aberta vêm mascarados. */
export interface RoomView {
  id: string;
  name: string;
  sprint: Sprint;
  phase: Phase;
  currentCardId: string | null;
  started: boolean;
  finished: boolean;
  cards: Card[];
  /** todo mundo que já entrou; active = deu sinal nos últimos 90 s */
  participants: (Participant & { active: boolean })[];
  /** votos por card. Na rodada aberta (antes de revelar) só vem quem votou, com valor null. */
  votes: Record<string, Record<string, number | null>>;
  myVote: number | null;
  isHost: boolean;
  integrations: { jira: boolean; outline: boolean };
  storage: "redis" | "memory";
  now: number;
}
