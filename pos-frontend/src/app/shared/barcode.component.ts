import { Component, ElementRef, effect, input, viewChild } from '@angular/core';
import JsBarcode from 'jsbarcode';
import { FormatoCodigo } from '../core/models';

/** Dibuja un código de barras en SVG (nítido en pantalla e impresión). */
@Component({
  selector: 'app-barcode',
  template: `<svg #svg class="barcode-svg"></svg>`,
  styles: [':host{display:inline-block;line-height:0} svg{max-width:100%;height:auto}'],
})
export class BarcodeComponent {
  readonly valor = input.required<string>();
  readonly formato = input<FormatoCodigo | 'CODE128'>('CODE128');
  readonly alto = input(50);
  readonly ancho = input(2);
  readonly mostrarTexto = input(true);
  readonly tamTexto = input(14);

  private svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');

  constructor() {
    effect(() => {
      const valor = this.valor();
      const el = this.svg().nativeElement;
      if (!valor) {
        el.innerHTML = '';
        return;
      }
      const formato = this.formato() === 'EAN13' && /^\d{12,13}$/.test(valor) ? 'EAN13' : 'CODE128';
      try {
        JsBarcode(el, valor, {
          format: formato,
          height: this.alto(),
          width: this.ancho(),
          displayValue: this.mostrarTexto(),
          fontSize: this.tamTexto(),
          margin: 4,
          background: '#ffffff',
        });
      } catch {
        el.innerHTML = '';
      }
    });
  }
}
