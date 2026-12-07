import { useState } from 'react';
import { enlacePersonal, rpc, urlWhatsApp, type Registrado, type Resumen } from './api';

const mensaje = (p: Registrado, hecho: boolean) =>
  hecho
    ? `¡Hola ${p.nombre}! 🎄 Ya se hizo el sorteo. Abre tu enlace para ver a quién te tocó (es solo tuyo, no lo reenvíes): ${enlacePersonal(p.token)}`
    : `¡Hola ${p.nombre}! 🎄 Este es tu enlace del intercambio (es solo tuyo, no lo reenvíes): ${enlacePersonal(p.token)}`;

export function Organizador() {
  const [clave, setClave] = useState('');
  const [datos, setDatos] = useState<Resumen | null>(null);
  const [todos, setTodos] = useState(false);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const hacer = async (antes?: () => Promise<unknown>) => {
    setError('');
    setOcupado(true);
    try {
      if (antes) await antes();
      setDatos(await rpc<Resumen>('org_resumen', { p_clave: clave }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };

  if (!datos) {
    return (
      <form onSubmit={(e) => { e.preventDefault(); hacer(); }}>
        <h2>Organizador</h2>
        <label>Clave de organizador
          <input type="password" value={clave} onChange={(e) => setClave(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button disabled={ocupado || !clave}>Entrar</button>
      </form>
    );
  }

  const { participantes, sorteo_hecho: hecho } = datos;
  return (
    <section>
      <h2>{participantes.length} registrados</h2>
      <button className="suave" disabled={ocupado} onClick={() => hacer()}>Actualizar</button>
      {error && <p className="error" role="alert">{error}</p>}
      {participantes.map((p) => (
        <div className="tarjeta" key={p.id}>
          <h3>{p.nombre}</h3>
          <p>{p.celular ?? p.correo} · {p.regalos} regalos en su lista</p>
          {p.celular ? (
            <>
              <a className="boton" href={urlWhatsApp(p.celular, mensaje(p, hecho))} target="_blank" rel="noreferrer">Enviar por WhatsApp</a>
              <a className="boton suave" href={`sms:${p.celular}?&body=${encodeURIComponent(mensaje(p, hecho))}`}>Enviar por SMS</a>
            </>
          ) : (
            <a className="boton" href={`mailto:${p.correo}?subject=${encodeURIComponent('Intercambio navideño')}&body=${encodeURIComponent(mensaje(p, hecho))}`}>Enviar por correo</a>
          )}
          {!hecho && (
            <button
              className="suave"
              disabled={ocupado}
              onClick={() => confirm(`¿Borrar a ${p.nombre}?`) && hacer(() => rpc('org_borrar', { p_clave: clave, p_id: p.id }))}
            >
              Borrar
            </button>
          )}
        </div>
      ))}
      <div className="tarjeta">
        {hecho ? (
          <p className="exito">El sorteo ya se hizo. Ahora envía a cada persona su enlace.</p>
        ) : (
          <>
            <label className="casilla">
              <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} />
              Ya están todos registrados
            </label>
            <p>El sorteo se hace una sola vez y no se puede cambiar.</p>
            <button disabled={ocupado || !todos || participantes.length < 3} onClick={() => hacer(() => rpc('org_sortear', { p_clave: clave }))}>
              Hacer el sorteo
            </button>
            {participantes.length < 3 && <p>Se necesitan al menos 3 participantes.</p>}
          </>
        )}
      </div>
    </section>
  );
}
