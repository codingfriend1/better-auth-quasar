# JWTs

If your own API runs separately from Better Auth, it needs a way to know who's calling. `getToken()` gives you a short-lived JWT (JSON Web Token) for the signed-in user. Send it as `Authorization: Bearer <token>` and your API checks it.

- [Turn it on](#turn-it-on)
- [Call your API](#call-your-api)
- [With axios](#with-axios)
- [Check the token on your API](#check-the-token-on-your-api)
- [How it behaves](#how-it-behaves)

## Turn it on

On the Better Auth server, add the `jwt()` plugin:

```ts
import { betterAuth } from "better-auth";
import { jwt } from "better-auth/plugins";

export const auth = betterAuth({
  // ...
  plugins: [jwt()]
});
```

Run `npx auth migrate` to create its table. Then in the app:

```ts
// src/boot/better-auth.ts
export default defineBetterAuth({
  baseURL: "https://auth.example.com",
  jwt: true
});
```

## Call your API

```ts
import { useBetterAuthStore } from "quasar-app-extension-better-auth-quasar";

const auth = useBetterAuthStore();

const token = await auth.getToken(); // null when signed out

const response = await fetch("https://api.example.com/orders", {
  headers: token ? { Authorization: `Bearer ${token}` } : {}
});
```

## With axios

Add the token to every request in one place:

```ts
// src/boot/axios.ts
import { defineBoot } from "#q-app"; // Quasar CLI 2: "#q-app/wrappers"
import axios from "axios";
import { useBetterAuthStore } from "quasar-app-extension-better-auth-quasar";

export const api = axios.create({ baseURL: "https://api.example.com" });

export default defineBoot(() => {
  const auth = useBetterAuthStore();

  api.interceptors.request.use(async config => {
    const token = await auth.getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });
});
```

## Check the token on your API

Better Auth publishes its public keys at `/api/auth/jwks`, so any API can check tokens without sharing a secret. With [jose](https://github.com/panva/jose) in Node:

```ts
import { createRemoteJWKSet, jwtVerify } from "jose";

const keys = createRemoteJWKSet(
  new URL("https://auth.example.com/api/auth/jwks")
);

export async function getUserFromRequest(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.replace(/^Bearer /, "");
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: "https://auth.example.com",
      audience: "https://auth.example.com"
    });
    return payload; // payload.sub is the user id, payload.email the email
  } catch {
    return null; // expired or not genuine
  }
}
```

Other languages have JWKS libraries too. Look for "JWT verify JWKS" for yours.

## How it behaves

- Tokens last 15 minutes by default (set `jwt({ jwt: { expirationTime: "1h" } })` on the server to change it).
- `getToken()` reuses the same token until 30 seconds before it expires, so calling it before every request is cheap.
- Several calls at the same moment share one request.
- The token is dropped when the user signs out or a different user signs in.
- It returns `null` when nobody is signed in, and never throws for network problems.
