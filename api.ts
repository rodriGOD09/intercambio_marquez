const URL_BASE: string = import.meta.env.VITE_SUPABASE_URL;
const LLAVE: string = import.meta.env.VITE_SUPABASE_ANON_KEY;

export interface Regalo { id: string; texto: string; origen: 'personal' | 'ia' }
export interface Yo { nombre: string; celular: string | null; correo: string | null; sorteo_hecho: boolean; regalos: Regalo[] }
export interface Persona { nombre: string; personal: string[]; ia: string[] }
export interface Registrado { id: string; nombre: string; celular: string | null; correo: string | null; token: string; regalos: number }
export interface Resumen { sorteo_hecho: boolean; participantes: Registrado[] }

function cabeceras(): Record<string, string> {
  const h: Record<string, string> = { apikey: LLAVE, 'Content-Type': 'application/json' };
  // Las llaves antiguas (anon) son JWT y también van en Authorization
  if (LLAVE.startsWith('eyJ')) h.Authorization = `Bearer ${LLAVE}`;
  return h;
}

async function pedir<T>(ruta: string, cuerpo: object): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${URL_BASE}${ruta}`, { method: 'POST', headers: cabeceras(), body: JSON.stringify(cuerpo) });
  } catch {
    throw new Error('No hay conexión. Revisa tu internet.');
  }
  const texto = await r.text();
  const datos = texto ? JSON.parse(texto) : null;
  if (!r.ok) throw new Error(datos?.message ?? datos?.error ?? 'Algo salió mal. Intenta de nuevo.');
  return datos as T;
}

export const rpc = <T = void>(funcion: string, datos: object) => pedir<T>(`/rest/v1/rpc/${funcion}`, datos);

export const pedirIdeas = (token: string, gustos: string) =>
  pedir<{ regalos: string[] }>('/functions/v1/lista-ia', { token, gustos });

// localStorage puede fallar en modo privado; en ese caso se usa la memoria
const memoria: Record<string, string> = {};
export const guardado = {
  leer(k: string): string | null {
    try { return localStorage.getItem(k) ?? memoria[k] ?? null; } catch { return memoria[k] ?? null; }
  },
  poner(k: string, v: string) {
    memoria[k] = v;
    try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ }
  },
  quitar(k: string) {
    delete memoria[k];
    try { localStorage.removeItem(k); } catch { /* sin almacenamiento */ }
  },
};

export const enlacePersonal = (token: string) => `${location.origin}${location.pathname}#/e/${token}`;

export const urlWhatsApp = (celular: string | null, mensaje: string) =>
  `https://wa.me/${(celular ?? '').replace(/\D/g, '')}?text=${encodeURIComponent(mensaje)}`;
