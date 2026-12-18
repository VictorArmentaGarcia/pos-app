import { Component, OnDestroy, OnInit, output, signal } from '@angular/core';

/**
 * Lector de códigos con la cámara del celular/tablet/laptop.
 * La librería se carga solo cuando se abre (no pesa en la carga inicial).
 * Nota: los navegadores solo permiten la cámara en HTTPS o en localhost.
 */
@Component({
  selector: 'app-scanner',
  template: `
    <div class="modal-fondo" (click)="cerrar.emit()">
      <div class="modal modal-sm" (click)="$event.stopPropagation()">
        <div class="modal-titulo">
          <h3>Escanear código</h3>
          <button class="btn-icono" (click)="cerrar.emit()" aria-label="Cerrar">✕</button>
        </div>
        <div id="lector-camara" class="lector-camara"></div>
        @if (error()) {
          <p class="texto-error">{{ error() }}</p>
        } @else {
          <p class="texto-suave">Apunta la cámara al código de barras.</p>
        }
      </div>
    </div>
  `,
  styles: ['.lector-camara{width:100%;min-height:240px;background:#000;border-radius:10px;overflow:hidden}'],
})
export class ScannerComponent implements OnInit, OnDestroy {
  readonly leido = output<string>();
  readonly cerrar = output<void>();
  readonly error = signal('');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private lector: any = null;
  private terminado = false;

  async ngOnInit() {
    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
      this.lector = new Html5Qrcode('lector-camara', {
        verbose: false,
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.QR_CODE,
        ],
      });
      await this.lector.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 120 } },
        (texto: string) => {
          if (this.terminado) return;
          this.terminado = true;
          if (navigator.vibrate) navigator.vibrate(80);
          this.leido.emit(texto);
        },
        () => {},
      );
    } catch (e) {
      this.error.set(
        'No se pudo abrir la cámara. Revisa los permisos y que la página esté en HTTPS. ' + (e instanceof Error ? e.message : ''),
      );
    }
  }

  ngOnDestroy(): void {
    if (this.lector) {
      this.lector
        .stop()
        .catch(() => {})
        .finally(() => this.lector?.clear?.());
    }
  }
}
