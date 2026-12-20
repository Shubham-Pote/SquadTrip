import { describe, expect, test } from "bun:test";

function jwt(payload: Record<string, unknown>): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "none" })}.${encode(payload)}.sig`;
}

describe("Cognito hosted login helper", () => {
  test("builds a PKCE authorize URL, exchanges the code and signs out", async () => {
    const store = new Map<string, string>();
    let assigned = "";
    let tokenRequest: URLSearchParams | undefined;
    const g = globalThis as unknown as Record<string, unknown>;
    g.__SQUADTRIP_COGNITO_DOMAIN__ = "https://squadtrip-test.auth.ap-south-1.amazoncognito.com";
    g.__SQUADTRIP_COGNITO_CLIENT_ID__ = "client123";
    g.sessionStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
    };
    g.location = {
      origin: "https://main.example.amplifyapp.com",
      assign: (url: string) => { assigned = url; },
      replace: () => {},
    };
    g.fetch = async (_url: string, init: RequestInit) => {
      tokenRequest = new URLSearchParams(String(init.body));
      return new Response(JSON.stringify({ access_token: "access-1", id_token: jwt({ name: "Asha Nair" }) }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    try {
      const auth = (await import(`./auth.ts?test=${Date.now()}`)) as typeof import("./auth");
      expect(auth.cognitoEnabled).toBe(true);
      await auth.startCognitoSignIn();
      const authorize = new URL(assigned);
      expect(`${authorize.origin}${authorize.pathname}`).toBe("https://squadtrip-test.auth.ap-south-1.amazoncognito.com/oauth2/authorize");
      expect(authorize.searchParams.get("client_id")).toBe("client123");
      expect(authorize.searchParams.get("response_type")).toBe("code");
      expect(authorize.searchParams.get("code_challenge_method")).toBe("S256");
      expect(authorize.searchParams.get("code_challenge")).toBeTruthy();
      expect(authorize.searchParams.get("redirect_uri")).toBe("https://main.example.amplifyapp.com/auth/callback");
      expect(authorize.searchParams.get("scope")).toBe("openid email profile squadtrip/api");
      const state = authorize.searchParams.get("state")!;
      const stored = JSON.parse(store.get("squadtrip.pkce")!) as { verifier: string; state: string };
      expect(stored.state).toBe(state);

      await expect(auth.completeCognitoSignIn("?code=abc&state=wrong")).rejects.toThrow("expired");
      await auth.startCognitoSignIn();
      const secondState = new URL(assigned).searchParams.get("state")!;
      const result = await auth.completeCognitoSignIn(`?code=abc&state=${secondState}`);
      expect(result).toEqual({ token: "access-1", name: "Asha Nair" });
      expect(tokenRequest?.get("grant_type")).toBe("authorization_code");
      expect(tokenRequest?.get("client_id")).toBe("client123");
      expect(tokenRequest?.get("code")).toBe("abc");
      expect(tokenRequest?.get("code_verifier")).toBeTruthy();
      expect(tokenRequest?.get("redirect_uri")).toBe("https://main.example.amplifyapp.com/auth/callback");
      expect(store.has("squadtrip.pkce")).toBe(false);

      auth.setToken("access-1");
      expect(auth.getToken()).toBe("access-1");
      auth.signOut();
      expect(auth.getToken()).toBeNull();
      const logout = new URL(assigned);
      expect(`${logout.origin}${logout.pathname}`).toBe("https://squadtrip-test.auth.ap-south-1.amazoncognito.com/logout");
      expect(logout.searchParams.get("logout_uri")).toBe("https://main.example.amplifyapp.com/");
    } finally {
      for (const key of ["__SQUADTRIP_COGNITO_DOMAIN__", "__SQUADTRIP_COGNITO_CLIENT_ID__", "sessionStorage", "location", "fetch"]) delete g[key];
    }
  });
});
