import { useEffect, useState } from 'react';
import { rpc, urlWhatsApp, type Persona } from './api';
import { crearImagen } from './imagen';
import { VerListas } from './Listas';

function Calcetin() {
  return (
    <svg viewBox="0 0 200 240" className="calcetin-dibujo" aria-hidden="true">
      <path d="M55 45 H135 V135 C135 150 142 156 160 164 C190 178 188 222 155 228 C125 234 60 205 55 170 Z" fill="#a4161a" />
      <path d="M160 164 C190 178 188 222 155 228 C146 230 135 228 125 225 C132 195 145 175 160 164 Z" fill="#1f5c3f" />
      <path d="M55 150 C75 150 90 170 86 192 C68 186 56 175 55 165 Z" fill="#1f5c3f" />
      <rect x="45" y="18" width="100" height="42" rx="16" fill="#fdf6ec" stroke="#c9a227" strokeWidth="4" />
      <g stroke="#fdf6ec" strokeWidth="4" strokeLinecap="round">
        <path d="M95 85 V121 M77 103 H113 M82 90 L108 116 M108 90 L82 116" />
      </g>
    </svg>
  );
}

// directo = llegó con su enlace personal: se muestra el resultado sin esperar el toque
export function MeToco({ token, sorteoHecho, directo, revisar }: {
  token: string; sorteoHecho: boolean; directo: boolean; revisar: () => Promise<void>;
}) {
  const [persona, setPersona] = useState<Persona | null>(null);
  const [fase, setFase] = useState<'calcetin' | 'volteando' | 'papelito' | 'detalle'>(directo ? 'detalle' : 'calcetin');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!sorteoHecho) return;
    rpc<Persona | null>('mi_asignacion', { p_token: token }).then(setPersona, (e) => setError(e.message));
  }, [token, sorteoHecho]);

  if (!sorteoHecho) {
    return (
      <section className="centro">
        <div className="calcetin espera"><Calcetin /></div>
        <h2>Esperando a que se registren todos</h2>
        <p>Mientras tanto puedes llenar tu lista de regalos desde el menú.</p>
        <button onClick={() => revisar()}>Revisar otra vez</button>
      </section>
    );
  }
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!persona) return <p className="centro">Cargando…</p>;

  if (fase === 'detalle') return <Detalle persona={persona} />;

  return (
    <section className="centro">
      <div className="escena">
        <button
          className={`calcetin ${fase === 'calcetin' ? 'espera' : 'volteado'}`}
          aria-label="Voltear el calcetín"
          disabled={fase !== 'calcetin'}
          onClick={() => {
            setFase('volteando');
            setTimeout(() => setFase('papelito'), 900);
          }}
        >
          <Calcetin />
        </button>
        {fase === 'papelito' && (
          <button className="papelito" onClick={() => setFase('detalle')}>
            <span>Te tocó</span>
            <strong>{persona.nombre}</strong>
          </button>
        )}
      </div>
      <h2>{fase === 'papelito' ? 'Toca el nombre para ver su lista' : 'Toca el calcetín'}</h2>
    </section>
  );
}

function Detalle({ persona }: { persona: Persona }) {
  const [imagen, setImagen] = useState<{ archivo: File; url: string } | null>(null);

  // La imagen se prepara antes para que el botón de compartir responda al toque
  useEffect(() => {
    let url = '';
    let vigente = true;
    crearImagen(persona).then((blob) => {
      if (!vigente) return;
      url = URL.createObjectURL(blob);
      setImagen({ archivo: new File([blob], 'intercambio-navideno.png', { type: 'image/png' }), url });
    });
    return () => { vigente = false; URL.revokeObjectURL(url); };
  }, [persona]);

  const compartir = async () => {
    if (!imagen) return;
    if (navigator.canShare?.({ files: [imagen.archivo] })) {
      await navigator.share({ files: [imagen.archivo] }).catch(() => {});
    } else {
      const texto = [`Me tocó regalarle a ${persona.nombre}.`, ...persona.personal, ...persona.ia].join('\n• ');
      window.open(urlWhatsApp(null, texto), '_blank');
    }
  };

  return (
    <section>
      <p className="centro">Te tocó regalarle a</p>
      <h1 className="nombre">{persona.nombre}</h1>
      <div className="tarjeta"><VerListas persona={persona} /></div>
      {imagen && (
        <>
          <a className="boton" href={imagen.url} download="intercambio-navideno.png">Descargar imagen</a>
          <button onClick={compartir}>Compartir por WhatsApp</button>
        </>
      )}
    </section>
  );
}
