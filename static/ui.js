// What every screen shares: the renderer, calls to the server, and small bits of wording.
import { html, render, useEffect, useRef, useState } from './vendor/htm-preact.js';

export { html, render, useEffect, useRef, useState };

export const call = async (path, body, keepalive) => {
  const post = body === undefined ? {} : { method: 'POST', keepalive: !!keepalive, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  let answer;
  try { answer = await fetch(path, post); } catch { throw new Error("The game can't reach home right now. Check the Wi-Fi and try again."); }
  const data = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Something went wrong. Try that again.');
  return data;
};

export const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
export const cap = (t) => t[0].toUpperCase() + t.slice(1);
export const day = (iso) => new Date(iso + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
// An animal's kind inside a sentence: "emperor penguin", but "Japanese macaque".
export const lower = (kind) => kind.toLowerCase().replace(/american|atlantic|japanese|african|bengal|bactrian|galápagos|komodo|north(?= american)/g, cap);
