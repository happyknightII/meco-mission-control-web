import type {
  OnshapeOverview
} from "../model/onshapeCadTypes";
import { defaultOnshapeOverview } from "../model/onshapeIntegrationState";

export type OnshapeConnectionHealth = "connected" | "expired" | "disconnected" | "unavailable";

export function CadStatusPanels({
  overview,
  overviewError,
  isConnectingOAuth = false,
  onConnectOAuth,
}: {
  overview: OnshapeOverview | null;
  overviewError?: string | null;
  isConnectingOAuth?: boolean;
  onConnectOAuth?: () => void;
}) {
  const budget = overview?.budget;
  const connection = overview?.connection;
  const oauth = connection?.oauth;
  const health = getOnshapeConnectionHealth(overview, overviewError);
  const healthCopy = getOnshapeHealthCopy(health);
  const credentialSource = getCredentialSourceCopy(oauth?.credentialSource);
  const connectActionLabel = getConnectActionLabel(health);

  return (
    <div className="cad-grid cad-grid-two">
      <article className="cad-card cad-status-card" data-onshape-health={health}>
        <div className="cad-status-title-row">
          <h3>Onshape status</h3>
          <span className={`cad-health-badge cad-health-${health}`}>{healthCopy.label}</span>
        </div>
        <p>{healthCopy.description}</p>
        <dl className="cad-key-values">
          <div><dt>Auth mode</dt><dd>{connection?.authMode === "oauth" ? "OAuth2" : "not configured"}</dd></div>
          <div><dt>Base URL</dt><dd>{connection?.baseUrl ?? defaultOnshapeOverview.connection.baseUrl}</dd></div>
          <div><dt>OAuth app</dt><dd>{oauth?.clientConfigured ? "configured" : "not configured"}</dd></div>
          <div><dt>Credential source</dt><dd>{credentialSource}</dd></div>
          <div><dt>Scopes</dt><dd>{oauth?.scopes.length ? oauth.scopes.join(", ") : "not configured"}</dd></div>
          <div><dt>Token expiry</dt><dd>{oauth?.tokenExpiresAt ? new Date(oauth.tokenExpiresAt).toLocaleString() : "unknown"}</dd></div>
          <div><dt>Backend</dt><dd>{health === "unavailable" ? "unavailable" : "reachable"}</dd></div>
          {connection?.lastError ? <div><dt>Last error</dt><dd>{connection.lastError}</dd></div> : null}
        </dl>
        {connectActionLabel && oauth?.authorizationUrlAvailable && onConnectOAuth ? (
          <button className="secondary-action cad-oauth-button" disabled={isConnectingOAuth} onClick={onConnectOAuth} type="button">
            {isConnectingOAuth ? "Opening Onshape..." : connectActionLabel}
          </button>
        ) : null}
      </article>

      <article className="cad-card cad-status-card">
        <h3>Onshape API usage</h3>
        <p>Local request counts. Other apps can also use the Onshape account allowance.</p>
        <dl className="cad-key-values">
          <div><dt>Today</dt><dd>{budget?.callsUsedToday ?? "—"}</dd></div>
          <div><dt>Month</dt><dd>{budget?.callsUsedThisMonth ?? "—"}</dd></div>
          <div><dt>Year</dt><dd>{budget?.callsUsedThisYear ?? "—"}</dd></div>
          <div><dt>Annual limit</dt><dd>{budget?.annualCallBudget ?? "Unset"}</dd></div>
          {budget?.providerBlockedAt && <div><dt>Onshape quota</dt><dd>Exhausted</dd></div>}
          {budget?.retryAfterUntil && <div><dt>Retry after</dt><dd>{new Date(budget.retryAfterUntil).toLocaleString()}</dd></div>}
        </dl>
      </article>
    </div>
  );
}

export function getOnshapeConnectionHealth(
  overview: OnshapeOverview | null | undefined,
  overviewError?: string | null,
  now: Date = new Date(),
): OnshapeConnectionHealth {
  if (overviewError) {
    return "unavailable";
  }

  const connection = overview?.connection;
  const oauth = connection?.oauth;
  if (!connection?.configured || !oauth?.clientConfigured) {
    return "disconnected";
  }

  const expiresAt = oauth.tokenExpiresAt ? Date.parse(oauth.tokenExpiresAt) : Number.NaN;
  if (Number.isFinite(expiresAt) && expiresAt <= now.getTime()) {
    return "expired";
  }

  if (oauth.connected) {
    return "connected";
  }

  return "disconnected";
}

function getOnshapeHealthCopy(health: OnshapeConnectionHealth) {
  if (health === "connected") {
    return {
      label: "Connected",
      description: "Onshape is connected. Explicit sync actions can use the server-held OAuth grant.",
    };
  }
  if (health === "expired") {
    return {
      label: "Expired",
      description: "Onshape authorization has expired. Reconnect before running syncs.",
    };
  }
  if (health === "unavailable") {
    return {
      label: "Unavailable",
      description: "Connection health is unavailable because the Onshape overview service could not be reached.",
    };
  }

  return {
    label: "Disconnected",
    description: "Onshape is disconnected. Connect before running syncs.",
  };
}

function getCredentialSourceCopy(source?: "runtime" | "env" | "none") {
  if (source === "runtime") {
    return "runtime session";
  }
  if (source === "env") {
    return "server environment";
  }
  return "not connected";
}

function getConnectActionLabel(health: OnshapeConnectionHealth) {
  if (health === "unavailable") {
    return null;
  }
  if (health === "connected" || health === "expired") {
    return "Reconnect Onshape OAuth2";
  }
  return "Connect Onshape OAuth2";
}
