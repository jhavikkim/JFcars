'use client';

import { useSyncExternalStore, useState, type SyntheticEvent } from 'react';
import type { Lang } from '@/lib/marketplace/types';

const copy = {
  en: [
    'Reset your JFcars password',
    'New password',
    'Confirm password',
    'Save password',
    'This link is invalid or expired. Request a new link from Sign in.',
    'The passwords must match.',
    'Password updated. Sign in with your new password.',
    'Back to JFcars',
    'Show passwords',
  ],
  fr: [
    'Réinitialiser votre mot de passe JFcars',
    'Nouveau mot de passe',
    'Confirmer le mot de passe',
    'Enregistrer',
    'Ce lien est invalide ou expiré. Demandez un nouveau lien depuis la connexion.',
    'Les mots de passe doivent être identiques.',
    'Mot de passe modifié. Vous pouvez vous connecter.',
    'Retour à JFcars',
    'Afficher les mots de passe',
  ],
  es: [
    'Restablecer tu contraseña de JFcars',
    'Nueva contraseña',
    'Confirmar contraseña',
    'Guardar contraseña',
    'Este enlace no es válido o caducó. Solicita otro desde el inicio de sesión.',
    'Las contraseñas deben coincidir.',
    'Contraseña actualizada. Inicia sesión con tu nueva contraseña.',
    'Volver a JFcars',
    'Mostrar contraseñas',
  ],
  pt: [
    'Redefinir a sua palavra-passe JFcars',
    'Nova palavra-passe',
    'Confirmar palavra-passe',
    'Guardar palavra-passe',
    'Esta ligação é inválida ou expirou. Peça outra no início de sessão.',
    'As palavras-passe devem coincidir.',
    'Palavra-passe atualizada. Inicie sessão com a nova palavra-passe.',
    'Voltar à JFcars',
    'Mostrar palavras-passe',
  ],
};

const subscribeToHash = (callback: () => void) => {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
};

export default function ResetPassword() {
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => null,
  );
  const params = new URLSearchParams(hash?.slice(1));
  const token = params.get('token') || '';
  const language = params.get('lang');
  const lang: Lang =
    language === 'fr' || language === 'es' || language === 'pt'
      ? language
      : 'en';
  const [error, setError] = useState<'link' | 'match' | 'retry' | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [visible, setVisible] = useState(false);
  const [
    title,
    password,
    confirm,
    save,
    invalid,
    mismatch,
    success,
    back,
    show,
  ] = copy[lang];

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (data.get('password') !== data.get('confirm')) {
      setError('match');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'reset-password',
          token,
          password: data.get('password'),
        }),
      });
      if (!response.ok) {
        setError(response.status === 400 ? 'link' : 'retry');
        return;
      }
      window.history.replaceState(null, '', window.location.pathname);
      setDone(true);
    } catch {
      setError('retry');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="operations ebuy-page">
      <h1>{title}</h1>
      {done ? (
        <output>{success}</output>
      ) : (
        hash !== null &&
        (/^[A-Za-z0-9_-]{43}$/.test(token) ? (
          <form className="operations-form" onSubmit={submit}>
            <label>
              {password}
              <input
                name="password"
                type={visible ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                required
              />
            </label>
            <label>
              {confirm}
              <input
                name="confirm"
                type={visible ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                required
              />
            </label>
            <button
              type="button"
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
            >
              {show}
            </button>
            <button className="dialog-primary" disabled={busy}>
              {save}
            </button>
          </form>
        ) : (
          <p role="alert">{invalid}</p>
        ))
      )}
      {error && (
        <p role="alert" className="auth-error">
          {error === 'match'
            ? mismatch
            : error === 'link'
              ? invalid
              : {
                  en: 'Could not update the password. Try again later.',
                  fr: 'Impossible de modifier le mot de passe. Réessayez plus tard.',
                  es: 'No se pudo cambiar la contraseña. Inténtalo más tarde.',
                  pt: 'Não foi possível alterar a palavra-passe. Tente mais tarde.',
                }[lang]}
        </p>
      )}
      <a href={`/?lang=${lang}`}>{back}</a>
    </main>
  );
}
