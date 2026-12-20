// Hosted Cognito sign-in (authorization code + PKCE). The production build defines the two globals below;
// local dev leaves them undefined, so local dev keeps the dev shim.
declare const __SQUADTRIP_COGNITO_DOMAIN__: string;
declare const __SQUADTRIP_COGNITO_CLIENT_ID__: string;

const TOKEN_KEY = "squadtrip.token";
const PKCE_KEY = "squadtrip.pkce";
const SCOPE = "openid email profile squadtrip/api";

const config = {
  domain: (typeof __SQUADTRIP_COGNITO_DOMAIN__ === "string" ? __SQUADTRIP_COGNITO_DOMAIN__ : "").trim().replace(/\/+$/, ""),
  clientId: (typeof __SQUADTRIP_COGNITO_CLIENT_ID__ === "string" ? __SQUADTRIP_COGNITO_CLIENT_ID__ : "").trim(),
};

export const cognitoEnabled = Boolean(config.domain && config.clientId);

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

function cognitoBase(): string {
  return /^https?:\/\//.test(config.domain) ? config.domain : `https://${config.domain}`;
}

function callbackUrl(): string {
  return `${location.origin}/auth/callback`;
}

function logoutUrl(): string {
  return `${location.origin}/`;
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomString(bytes: number): string {
  const value = new Uint8Array(bytes);
  crypto.getRandomValues(value);
  return base64Url(value);
}

async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

function jwtPayload(token: string): Record<string, unknown> {
  try {
    const part = token.split(".")[1];
    if (!part) return {};
    const padded = part.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (part.length % 4)) % 4);
    const binary = atob(padded);
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, char => char.charCodeAt(0)))) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function startCognitoSignIn(): Promise<void> {
  const verifier = randomString(48);
  const state = randomString(16);
  sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state }));
  const params = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    scope: SCOPE,
    redirect_uri: callbackUrl(),
    state,
    code_challenge: await codeChallenge(verifier),
    code_challenge_method: "S256",
  });
  location.assign(`${cognitoBase()}/oauth2/authorize?${params}`);
}

export type CognitoCallbackResult = { token: string; name?: string };

/** Exchanges the hosted UI ?code for an access token and returns the display name from the ID token. */
export async function completeCognitoSignIn(search: string): Promise<CognitoCallbackResult> {
  const params = new URLSearchParams(search);
  if (params.get("error")) throw new Error(params.get("error_description") ?? "Sign-in was cancelled.");
  const code = params.get("code");
  const state = params.get("state");
  let stored: { verifier?: string; state?: string } | null = null;
  try {
    stored = JSON.parse(sessionStorage.getItem(PKCE_KEY) ?? "null") as { verifier?: string; state?: string } | null;
  } catch {
    stored = null;
  }
  sessionStorage.removeItem(PKCE_KEY);
  if (!code || !state || !stored?.verifier || stored.state !== state) {
    throw new Error("Sign-in link expired. Try again.");
  }
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: config.clientId,
    code,
    redirect_uri: callbackUrl(),
    code_verifier: stored.verifier,
  });
  const response = await fetch(`${cognitoBase()}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) throw new Error("Could not finish sign-in. Try again.");
  const data = await response.json() as { access_token?: string; id_token?: string };
  if (!data.access_token) throw new Error("Could not finish sign-in. Try again.");
  const payload = data.id_token ? jwtPayload(data.id_token) : {};
  const name = [payload.name, payload.given_name, typeof payload.email === "string" ? payload.email.split("@")[0] : undefined]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0);
  return { token: data.access_token, name: name?.trim() };
}

export function signOut(): void {
  clearToken();
  if (!cognitoEnabled) {
    location.replace("/");
    return;
  }
  const params = new URLSearchParams({ client_id: config.clientId, logout_uri: logoutUrl() });
  location.assign(`${cognitoBase()}/logout?${params}`);
}
