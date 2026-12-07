import { useCallback, useEffect, useState } from 'react';
import { enlacePersonal, guardado, rpc, urlWhatsApp, type Persona, type Yo } from './api';
import { MiLista, VerListas } from './Listas';
import { MeToco } from './MeToco';
import { Organizador } from './Organizador';

const FAMILIA = 'Familia Marqueza';
type Vista = 'inicio' | 'lista' | 'usuario' | 'participantes' | 'organizador' | 'enlace';

// Si la dirección trae un enlace personal (#/e/...), se guarda y se quita de la barra
function leerEnlace(): { token: string | null; directo: boolean } {
  const m = location.hash.match(/^#\/e\/([a-f0-9]{32})$/);
  if (!m) return { token: guardado.leer('token'), directo: false };
  guardado.poner('token', m[1]);
  history.replaceState(null, '', location.pathname);
  return { token: m[1], directo: true };
}
const inicial = leerEnlace();

export function App() {
  const [token, setToken] = useState(inicial.token);
  const [directo, setDirecto] = useState(inicial.directo);
  const [yo, setYo] = useState<Yo | null>(null);
  const [vista, setVista] = useState<Vista>(location.hash === '#/organizador' ? 'organizador' : 'inicio');
  const [menu, setMenu] = useState(false);
  const [visita, setVisita] = useState(0);
  const [error, setError] = useState('');

  const salir = useCallback(() => {
    guardado.quitar('token');
    setToken(null);
    setYo(null);
    setVista('inicio');
  }, []);

  const recargar = useCallback(async () => {
    if (!token) return;
    try {
      setYo(await rpc<Yo>('yo', { p_token: token }));
      setError('');
    } catch (e) {
      const msg = (e as Error).message;
      if (msg === 'ENLACE_INVALIDO') {
        salir();
        setError('Ese enlace ya no es válido. Pide al organizador que te mande el tuyo.');
      } else setError(msg);
    }
  }, [token, salir]);

  useEffect(() => { recargar(); }, [recargar]);

  // Por si abren otro enlace con la página ya abierta
  useEffect(() => {
    const alCambiar = () => {
      if (location.hash === '#/organizador') setVista('organizador');
      else if (location.hash.startsWith('#/e/')) {
        const nuevo = leerEnlace();
        setYo(null);
        setToken(nuevo.token);
        setDirecto(true);
        setVista('inicio');
      }
    };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const ir = (v: Vista) => {
    setVista(v);
    setVisita((n) => n + 1); // vuelve a cargar la sección aunque ya esté abierta
    setMenu(false);
    setDirecto(false);
    history.replaceState(null, '', location.pathname);
    recargar();
  };

  let contenido;
  if (vista === 'organizador') contenido = <Organizador />;
  else if (!token) contenido = <Registro alRegistrar={(t) => { guardado.poner('token', t); setToken(t); setVista('enlace'); }} />;
  else if (!yo) contenido = error ? <button onClick={() => recargar()}>Intentar de nuevo</button> : <p className="centro">Cargando…</p>;
  else if (vista === 'enlace') contenido = <MiEnlace token={token} celular={yo.celular} seguir={() => ir('lista')} />;
  else if (vista === 'lista') contenido = <MiLista token={token} yo={yo} recargar={recargar} />;
  else if (vista === 'usuario') contenido = <MiUsuario token={token} yo={yo} recargar={recargar} salir={salir} />;
  else if (vista === 'participantes') contenido = <Participantes token={token} />;
  else contenido = <MeToco key={token} token={token} sorteoHecho={yo.sorteo_hecho} directo={directo} revisar={recargar} />;

  const opciones: [Vista, string][] = token
    ? [['inicio', 'Ver quién me tocó'], ['lista', 'Mi lista de regalos'], ['usuario', 'Mi usuario'], ['participantes', 'Participantes'], ['organizador', 'Organizador']]
    : [['inicio', 'Registrarme'], ['organizador', 'Organizador']];

  return (
    <>
      <div className="nieve" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i}>❄</i>)}</div>
      <header>
        <button className="menu-boton" aria-expanded={menu} aria-label="Menú" onClick={() => setMenu(!menu)}>☰</button>
        <span className="familia">{FAMILIA} 🎄</span>
      </header>
      {menu && (
        <nav>{opciones.map(([v, texto]) => <button key={v} className="suave" onClick={() => ir(v)}>{texto}</button>)}</nav>
      )}
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        <div key={visita}>{contenido}</div>
      </main>
    </>
  );
}

function Registro({ alRegistrar }: { alRegistrar: (token: string) => void }) {
  const [nombre, setNombre] = useState('');
  const [contacto, setContacto] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError('');
        setOcupado(true);
        const esCorreo = contacto.includes('@');
        try {
          const r = await rpc<{ token: string }>('registrar', {
            p_nombre: nombre, p_celular: esCorreo ? '' : contacto, p_correo: esCorreo ? contacto : '',
          });
          alRegistrar(r.token);
        } catch (err) {
          setError((err as Error).message);
          setOcupado(false);
        }
      }}
    >
      <h1>Intercambio navideño</h1>
      <p>Regístrate para participar.</p>
      <label>Tu nombre
        <input value={nombre} maxLength={40} autoComplete="name" onChange={(e) => setNombre(e.target.value)} />
      </label>
      <label>Tu celular o correo
        <input value={contacto} autoCapitalize="none" placeholder="Ej. 669 123 4567" onChange={(e) => setContacto(e.target.value)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={ocupado || !nombre.trim() || !contacto.trim()}>Registrarme</button>
      <p className="nota">¿Ya te registraste? Abre tu enlace personal o pídeselo al organizador.</p>
    </form>
  );
}

function MiEnlace({ token, celular, seguir }: { token: string; celular: string | null; seguir?: () => void }) {
  const [copiado, setCopiado] = useState(false);
  const enlace = enlacePersonal(token);
  return (
    <div className="tarjeta">
      <h2>Guarda tu enlace personal</h2>
      <p>Con él vuelves a entrar desde cualquier teléfono. No se lo pases a nadie.</p>
      <a className="boton" href={urlWhatsApp(celular, `Mi enlace del intercambio navideño: ${enlace}`)} target="_blank" rel="noreferrer">Enviármelo por WhatsApp</a>
      <button className="suave" onClick={() => navigator.clipboard.writeText(enlace).then(() => setCopiado(true), () => prompt('Copia tu enlace:', enlace))}>
        {copiado ? '¡Copiado!' : 'Copiar enlace'}
      </button>
      {seguir && <button onClick={seguir}>Seguir: crear mi lista</button>}
    </div>
  );
}

function MiUsuario({ token, yo, recargar, salir }: { token: string; yo: Yo; recargar: () => Promise<void>; salir: () => void }) {
  const [nombre, setNombre] = useState(yo.nombre);
  const [celular, setCelular] = useState(yo.celular ?? '');
  const [correo, setCorreo] = useState(yo.correo ?? '');
  const [aviso, setAviso] = useState({ texto: '', mal: false });

  return (
    <section>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await rpc('actualizar_usuario', { p_token: token, p_nombre: nombre, p_celular: celular, p_correo: correo });
            await recargar();
            setAviso({ texto: 'Cambios guardados.', mal: false });
          } catch (err) {
            setAviso({ texto: (err as Error).message, mal: true });
          }
        }}
      >
        <h2>Mi usuario</h2>
        <label>Nombre<input value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} /></label>
        <label>Celular<input type="tel" value={celular} onChange={(e) => setCelular(e.target.value)} /></label>
        <label>Correo<input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} /></label>
        {aviso.texto && <p className={aviso.mal ? 'error' : 'exito'} role="status">{aviso.texto}</p>}
        <button>Guardar cambios</button>
      </form>
      <MiEnlace token={token} celular={yo.celular} />
      <button className="suave" onClick={() => confirm('Para volver a entrar necesitarás tu enlace personal. ¿Salir?') && salir()}>
        Salir de este teléfono
      </button>
    </section>
  );
}

function Participantes({ token }: { token: string }) {
  const [lista, setLista] = useState<Persona[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    rpc<Persona[]>('participantes_y_listas', { p_token: token }).then(setLista, (e) => setError(e.message));
  }, [token]);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!lista) return <p className="centro">Cargando…</p>;
  return (
    <section>
      <h2>Participantes ({lista.length})</h2>
      {lista.map((p) => (
        <details className="tarjeta" key={p.nombre}>
          <summary>{p.nombre}</summary>
          <VerListas persona={p} />
        </details>
      ))}
    </section>
  );
}
