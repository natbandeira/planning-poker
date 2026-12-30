// Ícones e cores da tela "Entrar na sala" (mesmos do design).
export const ICONS: [string, string][] = [
  ["fantasma", "M5 21V10a7 7 0 0 1 14 0v11l-2.5-2-2.5 2-2-2-2 2-2.5-2zM10 10h.01M14 10h.01"],
  ["gato", "M4 20V8l4 3h8l4-3v12zM9 15h.01M15 15h.01"],
  ["foguete", "M9 15l-3-3c1-4 4-8 12-9-1 8-5 11-9 12zM5 15c-1 1-1.5 3-1.5 5.5 2.5 0 4.5-.5 5.5-1.5"],
  ["raio", "M13 2 4 14h7l-1 8 9-12h-7z"],
  ["estrela", "M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"],
  ["bug", "M8 9a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0zM8 12H4M20 12h-4M9 5 7 3M15 5l2-2M8 17l-3 2M16 17l3 2"],
  ["café", "M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a2 2 0 0 1 0 4h-2"],
  ["planta", "M12 21v-9M12 12c0-4 3-7 8-7 0 5-3 7-8 7zM12 15c0-3-2-5-7-5 0 4 2 5 7 5z"],
  ["coração", "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"],
  ["lua", "M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"],
  ["coroa", "M3 8l4 4 5-7 5 7 4-4-2 11H5z"],
  ["pizza", "M12 21 3 8c6-3.5 12-3.5 18 0zM10 10h.01M14 13h.01M12 16h.01"],
  ["controle", "M7 9h10a4 4 0 0 1 4 4v1a3 3 0 0 1-5.2 2L14 14h-4l-1.8 2A3 3 0 0 1 3 14v-1a4 4 0 0 1 4-4zM7.5 11.5v3M6 13h3M16 12h.01M18 14h.01"],
  ["peixe", "M3 12c3-5 10-6 15 0-5 6-12 5-15 0zM18 12l3-3v6zM8 11h.01"],
  ["sol", "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"],
  ["nuvem", "M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 11.5a3.5 3.5 0 0 1 0 6.5z"],
];

export const COLORS: [string, string][] = [
  ["roxo", "#6453D1"],
  ["azul", "#0071E3"],
  ["ciano", "#0b95a3"],
  ["rosa", "#d9467f"],
  ["laranja", "#c77700"],
  ["verde", "#2a9d5c"],
];

// Mão de cartas: de 4 a 30.
export const HAND = [4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 24, 30];

/** Cor da carta da mão: roxo nas baixas, azul no meio, ciano nas altas. */
export function handColor(v: number): string {
  if (v <= 6) return "#6453D1";
  if (v <= 12) return "#0071E3";
  if (v <= 20) return "#0a6fb8";
  return "#0b8a99";
}
