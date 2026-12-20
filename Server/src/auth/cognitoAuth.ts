import {
  AdminConfirmSignUpCommand,
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  SignUpCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { DEV_USERS } from '../../../Data/users';

export type CognitoAuthResult = {
  token: string;
  sub: string;
  name: string;
  expiresAt: string;
};

export type CognitoAuthService = {
  register(input: { name: string; email: string; password: string }): Promise<CognitoAuthResult>;
  signIn(input: { email: string; password: string }): Promise<CognitoAuthResult>;
  demoSignIn(userId: string): Promise<CognitoAuthResult>;
};

export function demoEmailFor(userId: string): string {
  return `${userId}@squadtrip.example`;
}

function jwtPayload(token: string): Record<string, unknown> {
  try {
    const part = token.split('.')[1];
    if (!part) return {};
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Server-side Cognito username/password auth so the SPA keeps its local-style sign-in form. */
export class CognitoAuth implements CognitoAuthService {
  private readonly client: CognitoIdentityProviderClient;

  constructor(private readonly config: { region: string; userPoolId: string; clientId: string; demoPassword: string }) {
    if (!config.userPoolId || !config.clientId || !config.demoPassword) {
      throw new Error('COGNITO_USER_POOL_ID, COGNITO_CLIENT_ID and COGNITO_DEMO_PASSWORD are required.');
    }
    this.client = new CognitoIdentityProviderClient({ region: config.region });
  }

  private async initiate(email: string, password: string): Promise<CognitoAuthResult> {
    const response = await this.client.send(new InitiateAuthCommand({
      ClientId: this.config.clientId,
      AuthFlow: 'USER_PASSWORD_AUTH',
      AuthParameters: { USERNAME: email, PASSWORD: password },
    }));
    const accessToken = response.AuthenticationResult?.AccessToken;
    const idToken = response.AuthenticationResult?.IdToken;
    if (!accessToken) throw new Error('Cognito returned no access token.');
    const accessClaims = jwtPayload(accessToken);
    const idClaims = idToken ? jwtPayload(idToken) : {};
    const sub = typeof accessClaims.sub === 'string' ? accessClaims.sub : typeof idClaims.sub === 'string' ? idClaims.sub : '';
    if (!sub) throw new Error('Cognito token has no subject.');
    const nameClaim = [idClaims.name, idClaims.given_name, idClaims.email].find((value) => typeof value === 'string' && value.trim());
    const exp = typeof accessClaims.exp === 'number' ? accessClaims.exp : Math.floor(Date.now() / 1000) + 3600;
    return {
      token: accessToken,
      sub,
      name: typeof nameClaim === 'string' ? nameClaim.trim() : email.split('@')[0] || 'Traveller',
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  async register(input: { name: string; email: string; password: string }): Promise<CognitoAuthResult> {
    const signedUp = await this.client.send(new SignUpCommand({
      ClientId: this.config.clientId,
      Username: input.email,
      Password: input.password,
      UserAttributes: [
        { Name: 'email', Value: input.email },
        { Name: 'name', Value: input.name },
      ],
    }));
    if (!signedUp.UserConfirmed) {
      await this.client.send(new AdminConfirmSignUpCommand({
        UserPoolId: this.config.userPoolId,
        Username: input.email,
      }));
    }
    const result = await this.initiate(input.email, input.password);
    return { ...result, sub: signedUp.UserSub || result.sub, name: input.name };
  }

  async signIn(input: { email: string; password: string }): Promise<CognitoAuthResult> {
    return this.initiate(input.email, input.password);
  }

  async demoSignIn(userId: string): Promise<CognitoAuthResult> {
    if (!DEV_USERS.some((user) => user.userId === userId)) throw new Error('Unknown demo account.');
    return this.initiate(demoEmailFor(userId), this.config.demoPassword);
  }
}
