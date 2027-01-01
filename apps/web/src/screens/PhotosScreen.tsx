import { FOTOS_EJEMPLO } from "../ejemplo";
import { Card, ExampleBanner, Label } from "../ui";

export function PhotosScreen({ compact }: { compact: boolean }) {
  return (
    <div className="stack">
      <ExampleBanner>
        Prototipo visual. La subida a almacenamiento de objetos queda para un incremento posterior.
      </ExampleBanner>
      <div className="dropzone">
        <p className="drop-title">Suelta las fotos aquí o elige archivos</p>
        <p className="muted">
          Se enviarían tal cual salen de la cámara: sin redimensionar ni comprimir. JPEG, PNG, TIFF,
          HEIC o RAW.
        </p>
      </div>
      <button className={compact ? "primary" : "primary inline"} type="button">
        Elegir fotos
      </button>
      <Card>
        <Label>Fotos de ejemplo listas para descargar</Label>
        {FOTOS_EJEMPLO.map((foto) => (
          <div key={foto.name} className="photo-row">
            <span className="photo-copy">
              <span>{foto.name}</span>
              <span className="hash">
                {foto.size} · SHA-256 {foto.hash}
              </span>
            </span>
            <button className="secondary inline" type="button">
              Descargar original
            </button>
          </div>
        ))}
      </Card>
    </div>
  );
}
