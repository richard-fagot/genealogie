// Mot de passe, clés et chiffrement. Rien d'inventé : PBKDF2-SHA-256, AES-256-GCM et HMAC de WebCrypto.
import { webcrypto as C, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const ITERATIONS = 600_000;
const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789', enc = new TextEncoder();

/** 24 signes sans ambiguïté, 120 bits de hasard. */
export const nouveauMotDePasse = () => [...randomBytes(24)].map((o) => ALPHABET[o & 31]).join('').match(/.{4}/g).join('-');
/** Tirets, espaces et majuscules ne comptent pas. Même règle dans le navigateur. */
export const normaliser = (m) => m.toLowerCase().replace(/[^a-z0-9]/g, '');

export function lireSecret(dossier) { const f = join(dossier, 'mot-de-passe.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; }
export function creerSecret(dossier) {
  const s = { motDePasse: nouveauMotDePasse(), sel: randomBytes(16).toString('base64'), iterations: ITERATIONS, cree: new Date().toISOString().slice(0, 10) };
  const f = join(dossier, 'mot-de-passe.json'); mkdirSync(dirname(f), { recursive: true, mode: 0o700 });
  writeFileSync(`${f}.neuf`, JSON.stringify(s), { mode: 0o600 }); renameSync(`${f}.neuf`, f);
  return s;
}

export async function deriver({ motDePasse, sel, iterations }) {
  const base = await C.subtle.importKey('raw', enc.encode(normaliser(motDePasse)), 'PBKDF2', false, ['deriveBits']);
  const bits = await C.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Buffer.from(sel, 'base64'), iterations }, base, 512);
  return { aes: await C.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), hmac: await C.subtle.importKey('raw', bits.slice(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']) };
}
const hex = (b) => Buffer.from(b).toString('hex');
/** Nom de fichier opaque : sans le mot de passe, il ne dit rien. */
export const nomOpaque = async (cles, nom) => hex(await C.subtle.sign('HMAC', cles.hmac, enc.encode(`nom:${nom}`))).slice(0, 40);
export const empreinte = async (cles, octets) => hex(await C.subtle.sign('HMAC', cles.hmac, octets));
/** vecteur (12 octets) + chiffré + sceau. Le nom du fichier est authentifié : on ne peut pas intervertir deux fichiers. */
export async function chiffrer(cles, nom, octets) {
  const iv = randomBytes(12);
  return Buffer.concat([iv, Buffer.from(await C.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(nom) }, cles.aes, octets))]);
}
export const dechiffrer = async (cles, nom, b) => Buffer.from(await C.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: enc.encode(nom) }, cles.aes, b.subarray(12)));
