import type { Persona } from './api';

// Dibuja la tarjeta navideña en el propio teléfono (no cuesta nada)
export function crearImagen(p: Persona): Promise<Blob> {
  const ancho = 1080;
  const margen = 100;
  const medir = document.createElement('canvas').getContext('2d')!;

  const partir = (texto: string, fuente: string, max: number) => {
    medir.font = fuente;
    const lineas: string[] = [];
    let linea = '';
    for (const palabra of texto.split(/\s+/)) {
      let resto = palabra;
      // Palabras larguísimas (por ejemplo enlaces) se cortan
      while (medir.measureText(resto).width > max) {
        let i = resto.length - 1;
        while (i > 1 && medir.measureText(resto.slice(0, i)).width > max) i--;
        if (linea) { lineas.push(linea); linea = ''; }
        lineas.push(resto.slice(0, i));
        resto = resto.slice(i);
      }
      const prueba = linea ? `${linea} ${resto}` : resto;
      if (medir.measureText(prueba).width > max) { lineas.push(linea); linea = resto; } else linea = prueba;
    }
    if (linea) lineas.push(linea);
    return lineas;
  };

  type Linea = { texto: string; fuente: string; color: string; x: number; alto: number; centro?: boolean };
  const lineas: Linea[] = [];
  const centrada = (texto: string, fuente: string, color: string, alto: number) =>
    partir(texto, fuente, ancho - margen * 2).forEach((t) => lineas.push({ texto: t, fuente, color, x: ancho / 2, alto, centro: true }));

  centrada('Familia Marqueza', 'italic 52px Georgia, serif', '#1f5c3f', 70);
  centrada('Me tocó regalarle a', '40px Georgia, serif', '#555555', 125);
  centrada(p.nombre, 'bold 96px Georgia, serif', '#a4161a', 110);

  const seccion = (titulo: string, regalos: string[]) => {
    if (!regalos.length) return;
    lineas.push({ texto: titulo, fuente: 'bold 46px Georgia, serif', color: '#1f5c3f', x: margen, alto: 100 });
    const fuente = '40px Arial, sans-serif';
    for (const r of regalos) {
      partir(r, fuente, ancho - margen * 2 - 50).forEach((t, i) =>
        lineas.push({ texto: (i ? '' : '• ') + t, fuente, color: '#222222', x: margen + (i ? 32 : 0), alto: 58 }));
    }
  };
  seccion('Su lista de regalos', p.personal);
  seccion('Ideas que aceptó de la IA', p.ia);
  if (!p.personal.length && !p.ia.length) centrada('Todavía no ha escrito su lista.', '40px Arial, sans-serif', '#555555', 90);

  const alto = Math.max(1350, lineas.reduce((s, l) => s + l.alto, 0) + 320);
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, ancho, alto);
  g.strokeStyle = '#a4161a';
  g.lineWidth = 14;
  g.strokeRect(30, 30, ancho - 60, alto - 60);
  g.strokeStyle = '#c9a227';
  g.lineWidth = 4;
  g.strokeRect(52, 52, ancho - 104, alto - 104);

  const adorno = (x: number, y: number) => {
    g.fillStyle = '#1f5c3f';
    for (const a of [-0.5, 0.5]) {
      g.beginPath();
      g.ellipse(x + a * 70, y, 42, 18, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#a4161a';
    for (const [dx, dy] of [[-12, 6], [12, 6], [0, -12]]) {
      g.beginPath();
      g.arc(x + dx, y + dy, 13, 0, Math.PI * 2);
      g.fill();
    }
  };
  adorno(ancho / 2, 120);
  adorno(ancho / 2, alto - 110);

  let y = 240;
  for (const l of lineas) {
    g.font = l.fuente;
    g.fillStyle = l.color;
    g.textAlign = l.centro ? 'center' : 'left';
    g.fillText(l.texto, l.x, y);
    y += l.alto;
  }
  return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo crear la imagen'))), 'image/png'));
}
