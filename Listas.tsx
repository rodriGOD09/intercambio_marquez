import { useState } from 'react';
import { guardado, pedirIdeas, rpc, type Persona, type Regalo, type Yo } from './api';

export function VerListas({ persona }: { persona: Persona }) {
  const { personal, ia } = persona;
  if (!personal.length && !ia.length) return <p>Todavía no ha escrito su lista.</p>;
  return (
    <>
      {personal.length > 0 && <><h3>Su lista de regalos</h3><ul>{personal.map((r, i) => <li key={i}>{r}</li>)}</ul></>}
      {ia.length > 0 && <><h3>Ideas que aceptó de la IA</h3><ul>{ia.map((r, i) => <li key={i}>{r}</li>)}</ul></>}
    </>
  );
}

type Accion = (hacer: () => Promise<unknown>) => Promise<boolean>;

function Fila({ regalo, token, accion }: { regalo: Regalo; token: string; accion: Accion }) {
  const [texto, setTexto] = useState(regalo.texto);
  const cambiado = texto.trim() !== regalo.texto && texto.trim() !== '';
  return (
    <li className="fila">
      <input aria-label="Regalo" value={texto} maxLength={200} onChange={(e) => setTexto(e.target.value)} />
      {cambiado && (
        <button onClick={() => accion(() => rpc('editar_regalo', { p_token: token, p_id: regalo.id, p_texto: texto }))}>Guardar</button>
      )}
      <button className="suave" onClick={() => accion(() => rpc('borrar_regalo', { p_token: token, p_id: regalo.id }))}>Borrar</button>
    </li>
  );
}

export function MiLista({ token, yo, recargar }: { token: string; yo: Yo; recargar: () => Promise<void> }) {
  const [nuevo, setNuevo] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const accion: Accion = async (hacer) => {
    setError('');
    setOcupado(true);
    try {
      await hacer();
      await recargar();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section>
      <h2>Mi lista de regalos</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="editor">
        {yo.regalos.filter((r) => r.origen === 'personal').map((r) => <Fila key={r.id} regalo={r} token={token} accion={accion} />)}
      </ul>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await accion(() => rpc('agregar_regalo', { p_token: token, p_texto: nuevo }))) setNuevo('');
        }}
      >
        <label>Agregar un regalo
          <input value={nuevo} maxLength={200} placeholder="Ej. Una taza térmica" onChange={(e) => setNuevo(e.target.value)} />
        </label>
        <button disabled={ocupado || !nuevo.trim()}>Agregar</button>
      </form>
      <ListaIA token={token} aceptada={yo.regalos.filter((r) => r.origen === 'ia').map((r) => r.texto)} recargar={recargar} />
    </section>
  );
}

function ListaIA({ token, aceptada, recargar }: { token: string; aceptada: string[]; recargar: () => Promise<void> }) {
  const claveBorrador = `borrador-ia-${token}`;
  const [borrador, setBorrador] = useState<string[] | null>(() => {
    try { return JSON.parse(guardado.leer(claveBorrador) ?? 'null'); } catch { return null; }
  });
  const [gustos, setGustos] = useState('');
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const visibles = borrador ?? aceptada;

  const cambiar = (lista: string[] | null) => {
    setBorrador(lista);
    setAviso('');
    if (lista) guardado.poner(claveBorrador, JSON.stringify(lista));
    else guardado.quitar(claveBorrador);
  };

  const hacer = async (f: () => Promise<void>) => {
    setError('');
    setOcupado(true);
    try { await f(); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };

  const publicar = (lista: string[], mensaje: string) =>
    hacer(async () => {
      await rpc('guardar_lista_ia', { p_token: token, p_textos: lista });
      await recargar();
      cambiar(null);
      setAviso(mensaje);
    });

  return (
    <div className="tarjeta">
      <h2>Lista con IA (opcional)</h2>
      <label>Cuéntanos tus gustos
        <textarea rows={3} maxLength={600} value={gustos} placeholder="Ej. Me gusta el café, el fútbol y cocinar" onChange={(e) => setGustos(e.target.value)} />
      </label>
      <button disabled={ocupado || gustos.trim().length < 5} onClick={() => hacer(async () => cambiar((await pedirIdeas(token, gustos)).regalos))}>
        {ocupado ? 'Un momento…' : 'Proponer regalos'}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      {aviso && <p className="exito" role="status">{aviso}</p>}
      {visibles.length > 0 && (
        <>
          <p className={borrador ? 'borrador' : 'exito'}>
            {borrador ? 'Borrador: nadie lo ve hasta que lo aceptes.' : 'Lista aceptada: tu familia puede verla.'}
          </p>
          <ul className="editor">
            {visibles.map((texto, i) => (
              <li className="fila" key={i}>
                <input aria-label="Idea de regalo" value={texto} maxLength={200} onChange={(e) => cambiar(visibles.map((t, j) => (j === i ? e.target.value : t)))} />
                <button className="suave" onClick={() => cambiar(visibles.filter((_, j) => j !== i))}>Borrar</button>
              </li>
            ))}
          </ul>
          <button className="suave" onClick={() => cambiar([...visibles, ''])}>Agregar otra idea</button>
        </>
      )}
      {borrador && (
        <>
          <button disabled={ocupado} onClick={() => publicar(borrador, '¡Listo! Tu lista quedó guardada.')}>Aceptar y publicar</button>
          <button className="suave" onClick={() => cambiar(null)}>Descartar cambios</button>
        </>
      )}
      {!borrador && aceptada.length > 0 && (
        <button className="suave" disabled={ocupado} onClick={() => publicar([], 'Quitaste tu lista con IA.')}>Quitar mi lista con IA</button>
      )}
    </div>
  );
}
