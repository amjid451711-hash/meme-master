'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';

/**
 * Admin login — UI ONLY (Stage 1 Step 1 skeleton).
 * No authentication happens here: Supabase Auth is wired in Step 3.
 * There are no hard-coded credentials and no fake login success.
 */
export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('Admin login connects to Supabase in Step 3 — not wired yet.');
  }

  return (
    <main>
      <h1>Meme Master Admin</h1>
      <p>Sign in to manage memes, questions, users and rewards.</p>

      <form onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="admin@example.com"
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="••••••••"
        />

        <button type="submit">Login</button>
      </form>

      {message ? <p role="status">{message}</p> : null}
    </main>
  );
}
