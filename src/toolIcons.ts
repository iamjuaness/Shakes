// Iconos del menú Herramientas: trazos SVG en una caja de 24×24, por id de herramienta.
export const TOOL_ICONS: Record<string, string> = {
  envios: "M3 6h18v12H3zM3 6l9 7 9-7",
  serial: "M4 5h16v15H4zM8 3v4M16 3v4M4 10h16M8 14l2 2 4-4",
  proceso: "M6 3h9l3 3v15H6zM9 12l2 2 4-4",
  "solo-avanzar": "M4 6l7 6-7 6zM13 6l7 6-7 6z",
  "arbol-genealogico": "M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4",
  "arcos-personaje": "M3 20c4 0 5-14 10-14 4 0 5 6 8 6M3 4v16h18",
  "fichas-auto": "M3 5h18v14H3zM8.500 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.500 16c.5-2 5.500-2 6 0M14 9h4M14 13h4",
  "generador-nombres": "M4 4h16v16H4zM7.500 8.500a1 1 0 1 0 2 0a1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M14.500 15.500a1 1 0 1 0 2 0a1 1 0 1 0-2 0",
  guion: "M3 10h18v10H3zM3 10l1-5 17 1.500M8 5.500l3 4.500M14 6l3 4",
  idiomas: "M3 5h10M8 3v2M11 5c-1 5-4 8-8 9M5.500 9c1 3 3 4.500 6 5.500M13 21l4-10 4 10M14.500 17.500h5",
  magia: "M4 20l11-11M13 7l4 4M6 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 13l.8 1.700 1.700.8-1.700.8-.8 1.700-.8-1.700-1.700-.8 1.700-.8z",
  "kit-publicacion": "M12 3c4 2 6 6 5 11l-3 3h-4l-3-3C6 9 8 5 12 3zM12 9v3M7 15l-3 5 5-2M17 15l3 5-5-2",
  "mapa-lugares": "M12 21c-4-5-7-8-7-12a7 7 0 0 1 14 0c0 4-3 7-7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  "maquina-escribir": "M7 9V3h10v6M3 9h18v11H3zM6.500 13h1M11.500 13h1M16.500 13h1M8 16.500h8",
  "notas-laterales": "M3 4h18v16H3zM14 4v16M16.500 9h2M16.500 13h2",
  "obsidian-sync": "M12 2l7 7-3 12-8 1-3-9zM12 2l-1 9 5 10M11 11l-6 2",
  "resumen-escenas": "M3 4h8v7H3zM13 4h8v7h-8zM3 13h8v7H3zM14 15h6M14 18h4",
  "generador-lugares": "M12 21s-7-5.500-7-11a7 7 0 0 1 14 0c0 5.500-7 11-7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  "generador-personajes": "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7M19 3v4M17 5h4",
  "chat-stories": "M4 4h12v9H9l-4 3v-3H4zM10 15v2h5l4 3v-3h1v-6h-3",
  "taller-creativo": "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 11c.5.5.5 1 .5 2h6c0-1 0-1.500.5-2A6 6 0 0 0 12 3z",
  "biblia-mundo": "M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2zM5 19a2 2 0 0 1 2-2h12M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM9 10h6",
  "entrevista-personaje": "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-4 3-6 6-6s6 2 6 6M15 4h6v5h-3l-2 2V9h-1z",
  emociones: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 14c1 1.500 2.500 2 4 2s3-.5 4-2M9 9.500h.01M15 9.500h.01",
};

// pieza de puzzle: herramienta sin icono propio
export const GENERIC_ICON = "M4 8h4a2.500 2.500 0 1 1 5 0h4v4a2.500 2.500 0 1 1 0 5v4H4z";
