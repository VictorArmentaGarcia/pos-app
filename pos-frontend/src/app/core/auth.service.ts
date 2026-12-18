import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { LoginResponse, Usuario } from './models';

const TOKEN_KEY = 'pos.token';
const USER_KEY = 'pos.usuario';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private readonly _usuario = signal<Usuario | null>(this.leerUsuario());
  readonly usuario = this._usuario.asReadonly();
  readonly autenticado = computed(() => this._usuario() !== null && this.tokenVigente());
  readonly esAdmin = computed(() => this._usuario()?.rol === 'ADMIN');

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, { username, password })
      .pipe(
        tap((r) => {
          localStorage.setItem(TOKEN_KEY, r.token);
          localStorage.setItem(USER_KEY, JSON.stringify(r.usuario));
          this._usuario.set(r.usuario);
        }),
      );
  }

  cambiarMiPassword(password: string) {
    return this.http.put<void>(`${environment.apiUrl}/auth/password`, { password });
  }

  logout(redirigir = true): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._usuario.set(null);
    if (redirigir) {
      this.router.navigate(['/login']);
    }
  }

  get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  /** Revisa la fecha de expiración incluida en el JWT. */
  tokenVigente(): boolean {
    const t = this.token;
    if (!t) return false;
    try {
      const payload = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return typeof payload.exp === 'number' && payload.exp * 1000 > Date.now();
    } catch {
      return false;
    }
  }

  private leerUsuario(): Usuario | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as Usuario) : null;
    } catch {
      return null;
    }
  }
}
