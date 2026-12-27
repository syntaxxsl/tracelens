import type {
  Har,
  HarContent,
  HarEntry,
  HarHeader,
  HarPostData,
  HarQueryString,
  HarTimings,
} from '../types/har';

/**
 * Built-in demo capture for Quillstack, a fictional team-notes web app.
 *
 * It intentionally contains a few realistic security and performance problems
 * so Phase 1 has something meaningful to inspect:
 *  - 401 before login and a 503 from the notifications endpoint
 *  - login credentials posted over plain HTTP
 *  - an API key and a session token returned in JSON responses
 *  - missing Strict-Transport-Security and Content-Security-Policy headers
 *  - Access-Control-Allow-Origin: * together with Allow-Credentials: true
 *  - a cookie without HttpOnly, Secure or SameSite
 *  - version banners, X-Powered-By and a stack trace in a 5xx response
 *  - a 1.8 s usage export request
 *
 * Every value is fake. No real service, account or credential is represented.
 */

const APP_ORIGIN = 'https://app.quillstack.dev';
const API_ORIGIN = 'https://api.quillstack.dev';
const BASE_ISO = '2026-12-18T09:42:11.000Z';
const BASE_MS = Date.parse(BASE_ISO);
const SESSION_TOKEN = 'sess_live_7c41f0a9e2b84d6fa1c3';
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

type HeaderTuple = [name: string, value: string];
type TimingTuple = [
  blocked: number,
  dns: number,
  connect: number,
  send: number,
  wait: number,
  receive: number,
];

interface SampleEntry {
  startOffsetMs: number;
  method: string;
  url: string;
  status: number;
  statusText: string;
  resourceType: string;
  requestHeaders: HeaderTuple[];
  requestBody?: unknown;
  requestMimeType?: string;
  responseHeaders: HeaderTuple[];
  responseBody?: string;
  mimeType?: string;
  bodySize?: number;
  timings: TimingTuple;
}

const CORS_PAIR: HeaderTuple[] = [
  ['Access-Control-Allow-Origin', APP_ORIGIN],
  ['Vary', 'Origin'],
];

const json = (value: unknown): string => JSON.stringify(value, null, 2);
const byteLength = (text: string): number => new TextEncoder().encode(text).length;

function queryStringFromUrl(url: string): HarQueryString[] {
  try {
    return Array.from(new URL(url).searchParams.entries()).map(([name, value]) => ({
      name,
      value,
    }));
  } catch {
    return [];
  }
}

function assetRequestHeaders(destination: string): HeaderTuple[] {
  const accept = destination === 'style' ? 'text/css,*/*;q=0.1' : '*/*';
  return [
    ['Accept', accept],
    ['Referer', `${APP_ORIGIN}/`],
    ['User-Agent', USER_AGENT],
    ['Sec-Fetch-Dest', destination],
    ['Sec-Fetch-Mode', 'no-cors'],
    ['Sec-Fetch-Site', 'same-origin'],
  ];
}

function apiRequestHeaders(extra: HeaderTuple[] = [], authenticated = true): HeaderTuple[] {
  const headers: HeaderTuple[] = [
    ['Accept', 'application/json, text/plain, */*'],
    ['Accept-Language', 'en-US,en;q=0.9'],
  ];

  if (authenticated) headers.push(['Authorization', `Bearer ${SESSION_TOKEN}`]);
  headers.push(
    ['Origin', APP_ORIGIN],
    ['Referer', `${APP_ORIGIN}/`],
    ['User-Agent', USER_AGENT],
    ['Sec-Fetch-Site', 'same-site'],
    ['Sec-Fetch-Mode', 'cors'],
    ['Sec-Fetch-Dest', 'empty'],
    ...extra,
  );
  return headers;
}

function jsonResponseHeaders(
  requestId: string,
  extra: HeaderTuple[] = [],
  cors: HeaderTuple[] = CORS_PAIR,
): HeaderTuple[] {
  return [
    ['Content-Type', 'application/json; charset=utf-8'],
    ['Cache-Control', 'no-store'],
    ...cors,
    ...extra,
    ['X-Request-Id', requestId],
    ['Server', 'nginx'],
  ];
}

function makeEntry(input: SampleEntry): HarEntry {
  const [blocked, dns, connect, send, wait, receive] = input.timings;
  const time = blocked + dns + connect + send + wait + receive;

  let postData: HarPostData | undefined;
  if (input.requestBody !== undefined) {
    postData = {
      mimeType: input.requestMimeType ?? 'application/json; charset=utf-8',
      text:
        typeof input.requestBody === 'string'
          ? input.requestBody
          : JSON.stringify(input.requestBody, null, 2),
    };
  }

  const responseText = input.responseBody;
  const capturedTextSize = responseText ? byteLength(responseText) : 0;
  const responseSize = input.bodySize ?? capturedTextSize;

  const content: HarContent = {
    size: responseSize,
    ...(input.mimeType ? { mimeType: input.mimeType } : {}),
    ...(responseText ? { text: responseText } : {}),
  };

  const requestHeaders: HarHeader[] = input.requestHeaders.map(([name, value]) => ({
    name,
    value,
  }));
  const responseHeaders: HarHeader[] = input.responseHeaders.map(([name, value]) => ({
    name,
    value,
  }));

  const timings: HarTimings = {
    blocked,
    dns,
    connect,
    send,
    wait,
    receive,
    ssl: -1,
  };

  return {
    pageref: 'page_1',
    startedDateTime: new Date(BASE_MS + input.startOffsetMs).toISOString(),
    time,
    request: {
      method: input.method,
      url: input.url,
      httpVersion: 'HTTP/2',
      cookies: [],
      headers: requestHeaders,
      queryString: queryStringFromUrl(input.url),
      ...(postData ? { postData } : {}),
      headersSize: -1,
      bodySize: postData ? byteLength(postData.text ?? '') : 0,
    },
    response: {
      status: input.status,
      statusText: input.statusText,
      httpVersion: 'HTTP/2',
      cookies: [],
      headers: responseHeaders,
      content,
      redirectURL: '',
      headersSize: -1,
      bodySize: responseSize,
    },
    cache: {},
    timings,
    serverIPAddress: input.url.includes('api.quillstack.dev') ? '104.21.32.18' : '104.21.32.17',
    connection: '443',
    _resourceType: input.resourceType,
  };
}

const SAMPLE_ENTRIES: SampleEntry[] = [
  {
    startOffsetMs: 0,
    method: 'GET',
    url: `${APP_ORIGIN}/`,
    status: 200,
    statusText: 'OK',
    resourceType: 'document',
    requestHeaders: [
      [
        'Accept',
        'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
      ],
      ['Accept-Language', 'en-US,en;q=0.9'],
      ['Upgrade-Insecure-Requests', '1'],
      ['User-Agent', USER_AGENT],
      ['Sec-Fetch-Dest', 'document'],
      ['Sec-Fetch-Mode', 'navigate'],
      ['Sec-Fetch-Site', 'none'],
      ['Sec-Fetch-User', '?1'],
    ],
    responseHeaders: [
      ['Content-Type', 'text/html; charset=utf-8'],
      ['Cache-Control', 'no-cache'],
      ['X-Content-Type-Options', 'nosniff'],
      ['X-Frame-Options', 'DENY'],
      ['Referrer-Policy', 'strict-origin-when-cross-origin'],
      ['X-Request-Id', 'req_9f2a01'],
      ['Server', 'nginx/1.24.0 (Ubuntu)'],
    ],
    mimeType: 'text/html; charset=utf-8',
    bodySize: 25432,
    responseBody: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Quillstack · Team notes</title>
    <link rel="stylesheet" crossorigin href="/assets/index-B3nQ9p.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" crossorigin src="/assets/index-C7xK2m.js"></script>
  </body>
</html>`,
    timings: [3, 22, 48, 1, 68, 14],
  },
  {
    startOffsetMs: 58,
    method: 'GET',
    url: `${APP_ORIGIN}/assets/index-B3nQ9p.css`,
    status: 200,
    statusText: 'OK',
    resourceType: 'stylesheet',
    requestHeaders: assetRequestHeaders('style'),
    responseHeaders: [
      ['Content-Type', 'text/css; charset=utf-8'],
      ['Cache-Control', 'public, max-age=31536000, immutable'],
      ['Content-Encoding', 'br'],
      ['X-Request-Id', 'req_9f2a02'],
      ['Server', 'nginx'],
    ],
    mimeType: 'text/css; charset=utf-8',
    bodySize: 13107,
    timings: [1, 0, 0, 1, 34, 6],
  },
  {
    startOffsetMs: 64,
    method: 'GET',
    url: `${APP_ORIGIN}/assets/index-C7xK2m.js`,
    status: 200,
    statusText: 'OK',
    resourceType: 'script',
    requestHeaders: assetRequestHeaders('script'),
    responseHeaders: [
      ['Content-Type', 'application/javascript; charset=utf-8'],
      ['Cache-Control', 'public, max-age=31536000, immutable'],
      ['Content-Encoding', 'br'],
      ['X-Request-Id', 'req_9f2a03'],
      ['Server', 'nginx'],
    ],
    mimeType: 'application/javascript; charset=utf-8',
    bodySize: 86221,
    timings: [2, 0, 0, 1, 52, 9],
  },
  {
    startOffsetMs: 171,
    method: 'GET',
    url: `${API_ORIGIN}/v1/session`,
    status: 401,
    statusText: 'Unauthorized',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders([], false),
    responseHeaders: jsonResponseHeaders('req_9f2a04', [
      ['WWW-Authenticate', 'Bearer realm="quillstack"'],
    ]),
    mimeType: 'application/json; charset=utf-8',
    bodySize: 143,
    responseBody: json({
      error: {
        code: 'unauthenticated',
        message: 'No active session was found.',
        request_id: 'req_9f2a04',
      },
    }),
    timings: [0, 0, 0, 1, 43, 8],
  },
  {
    startOffsetMs: 228,
    method: 'POST',
    url: 'http://api.quillstack.dev/v1/auth/login',
    status: 200,
    statusText: 'OK',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders([['Content-Type', 'application/json; charset=utf-8']], false),
    requestBody: {
      email: 'maya@quillstack.dev',
      password: 'correct-horse-battery',
      remember_me: true,
    },
    responseHeaders: jsonResponseHeaders('req_9f2a05', [
      [
        'Set-Cookie',
        'refresh_token=rt_live_2b6d9c0e4f8a; HttpOnly; Secure; SameSite=Lax; Path=/v1/auth',
      ],
      ['Set-Cookie', 'preferred_workspace=ws_quill_01; Path=/'],
    ]),
    mimeType: 'application/json; charset=utf-8',
    bodySize: 737,
    responseBody: json({
      user: {
        id: 'usr_4d91',
        email: 'maya@quillstack.dev',
        name: 'Maya Chen',
        role: 'owner',
      },
      token: SESSION_TOKEN,
      token_type: 'Bearer',
      expires_in: 3600,
      mfa_required: false,
    }),
    timings: [1, 0, 0, 2, 188, 27],
  },
  {
    startOffsetMs: 452,
    method: 'GET',
    url: `${API_ORIGIN}/v1/users/me`,
    status: 200,
    statusText: 'OK',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders(),
    responseHeaders: [
      ['Content-Type', 'application/json; charset=utf-8'],
      ['Cache-Control', 'no-store'],
      ['Access-Control-Allow-Origin', '*'],
      ['Access-Control-Allow-Credentials', 'true'],
      ['X-Request-Id', 'req_9f2a06'],
      ['Server', 'nginx'],
    ],
    mimeType: 'application/json; charset=utf-8',
    bodySize: 1147,
    responseBody: json({
      id: 'usr_4d91',
      email: 'maya@quillstack.dev',
      name: 'Maya Chen',
      role: 'owner',
      plan: 'team',
      avatar_url: 'https://cdn.quillstack.dev/avatars/usr_4d91.png',
      workspace_count: 3,
      two_factor_enabled: true,
      created_at: '2025-03-14T08:12:40Z',
    }),
    timings: [0, 0, 0, 1, 86, 16],
  },
  {
    startOffsetMs: 460,
    method: 'GET',
    url: `${API_ORIGIN}/v1/workspaces`,
    status: 200,
    statusText: 'OK',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders(),
    responseHeaders: jsonResponseHeaders('req_9f2a07'),
    mimeType: 'application/json; charset=utf-8',
    bodySize: 2365,
    responseBody: json({
      data: [
        {
          id: 'ws_quill_01',
          name: 'Northstar Labs',
          slug: 'northstar-labs',
          role: 'owner',
          members: 14,
          notes: 248,
          plan: 'team',
        },
        {
          id: 'ws_quill_02',
          name: 'Personal Sandbox',
          slug: 'personal-sandbox',
          role: 'owner',
          members: 1,
          notes: 37,
          plan: 'free',
        },
        {
          id: 'ws_quill_03',
          name: 'Client: Harbor Studio',
          slug: 'harbor-studio',
          role: 'editor',
          members: 6,
          notes: 92,
          plan: 'team',
        },
      ],
    }),
    timings: [1, 0, 0, 1, 114, 18],
  },
  {
    startOffsetMs: 468,
    method: 'GET',
    url: `${API_ORIGIN}/v1/workspaces/ws_quill_01/notes?limit=25&sort=updated`,
    status: 200,
    statusText: 'OK',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders(),
    responseHeaders: jsonResponseHeaders('req_9f2a08'),
    mimeType: 'application/json; charset=utf-8',
    bodySize: 8847,
    responseBody: json({
      data: [
        {
          id: 'note_8f2c',
          title: 'Q1 incident review',
          updated_at: '2026-12-18T09:38:12Z',
          author: 'Maya Chen',
          tags: ['security', 'review'],
          pinned: true,
        },
        {
          id: 'note_b107',
          title: 'Vendor access checklist',
          updated_at: '2026-12-18T08:54:03Z',
          author: 'Jon Bell',
          tags: ['vendors', 'access'],
          pinned: false,
        },
        {
          id: 'note_31ae',
          title: 'On-call handoff — week 51',
          updated_at: '2026-12-17T18:20:44Z',
          author: 'Priya Nair',
          tags: ['on-call'],
          pinned: false,
        },
        {
          id: 'note_c92d',
          title: 'API rate limit changes',
          updated_at: '2026-12-17T15:02:10Z',
          author: 'Maya Chen',
          tags: ['api', 'platform'],
          pinned: false,
        },
      ],
      pagination: {
        limit: 25,
        next_cursor: null,
        has_more: false,
      },
    }),
    timings: [1, 0, 0, 1, 166, 19],
  },
  {
    startOffsetMs: 672,
    method: 'GET',
    url: `${API_ORIGIN}/v1/notifications/unread-count`,
    status: 503,
    statusText: 'Service Unavailable',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders(),
    responseHeaders: [
      ['Content-Type', 'application/json; charset=utf-8'],
      ['Cache-Control', 'no-store'],
      ...CORS_PAIR,
      ['Retry-After', '30'],
      ['X-Request-Id', 'req_9f2a09'],
      ['Server', 'nginx/1.24.0'],
    ],
    mimeType: 'application/json; charset=utf-8',
    bodySize: 470,
    responseBody: json({
      error: {
        code: 'upstream_unavailable',
        message: 'Notification service did not respond in time.',
        request_id: 'req_9f2a09',
        stack:
          'Error: connect ETIMEDOUT 10.0.4.18:443\n    at NotificationClient.fetch (/srv/app/dist/services/notifications.js:84:17)\n    at async unreadCount (/srv/app/dist/routes/notifications.js:31:5)',
      },
    }),
    timings: [2, 0, 0, 1, 284, 25],
  },
  {
    startOffsetMs: 762,
    method: 'GET',
    url: `${API_ORIGIN}/v1/integrations/config`,
    status: 200,
    statusText: 'OK',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders(),
    responseHeaders: [
      ['Content-Type', 'application/json; charset=utf-8'],
      ['Cache-Control', 'private, max-age=300'],
      ...CORS_PAIR,
      ['X-Powered-By', 'Express'],
      ['X-Request-Id', 'req_9f2a10'],
      ['Server', 'nginx'],
    ],
    mimeType: 'application/json; charset=utf-8',
    bodySize: 952,
    responseBody: json({
      email: {
        provider: 'MailPilot',
        status: 'connected',
        api_key: 'mp_live_9f3a7c2e8b1d4a6f0c5e',
        from_address: 'notifications@quillstack.dev',
      },
      analytics: {
        provider: 'Beacon',
        write_key: 'bk_write_5d2e8c1a',
        enabled: true,
      },
      webhooks: {
        endpoint: 'https://hooks.quillstack.dev/incoming/ws_quill_01',
        signing_secret_set: true,
      },
    }),
    timings: [0, 0, 0, 1, 68, 9],
  },
  {
    startOffsetMs: 904,
    method: 'POST',
    url: `${API_ORIGIN}/v1/notes`,
    status: 201,
    statusText: 'Created',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders([['Content-Type', 'application/json; charset=utf-8']]),
    requestBody: {
      workspace_id: 'ws_quill_01',
      title: 'Vendor access checklist',
      body: 'Confirm SSO is enforced and remove stale accounts before renewal.',
      tags: ['vendors', 'access'],
    },
    responseHeaders: jsonResponseHeaders('req_9f2a11', [['Location', '/v1/notes/note_c41a']]),
    mimeType: 'application/json; charset=utf-8',
    bodySize: 471,
    responseBody: json({
      id: 'note_c41a',
      workspace_id: 'ws_quill_01',
      title: 'Vendor access checklist',
      tags: ['vendors', 'access'],
      created_at: '2026-12-18T09:42:12.051Z',
      created_by: 'usr_4d91',
    }),
    timings: [1, 0, 0, 2, 126, 18],
  },
  {
    startOffsetMs: 992,
    method: 'GET',
    url: `${API_ORIGIN}/v1/reports/usage/export?range=90d&format=csv`,
    status: 200,
    statusText: 'OK',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders([['Accept', 'text/csv, application/json;q=0.9']]),
    responseHeaders: [
      ['Content-Type', 'text/csv; charset=utf-8'],
      ['Content-Disposition', 'attachment; filename="quillstack-usage-90d.csv"'],
      ['Cache-Control', 'private, no-store'],
      ['X-Content-Type-Options', 'nosniff'],
      ...CORS_PAIR,
      ['X-Request-Id', 'req_9f2a12'],
      ['Server', 'nginx'],
    ],
    mimeType: 'text/csv; charset=utf-8',
    bodySize: 18637,
    responseBody: `date,workspace_id,notes_created,storage_bytes,api_calls
2026-09-20,ws_quill_01,14,4829103,1284
2026-09-21,ws_quill_01,9,4892217,1102
2026-09-22,ws_quill_01,17,5012340,1466
2026-09-23,ws_quill_02,6,2218904,742
2026-09-24,ws_quill_01,11,5120776,1319
2026-09-25,ws_quill_02,8,2290155,813
2026-09-26,ws_quill_01,21,5340118,1708`,
    timings: [1, 0, 0, 1, 1798, 46],
  },
  {
    startOffsetMs: 1058,
    method: 'GET',
    url: `${API_ORIGIN}/v1/notes/note_8f2c?include=attachments`,
    status: 200,
    statusText: 'OK',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders(),
    responseHeaders: jsonResponseHeaders('req_9f2a13'),
    mimeType: 'application/json; charset=utf-8',
    bodySize: 1905,
    responseBody: json({
      id: 'note_8f2c',
      workspace_id: 'ws_quill_01',
      title: 'Q1 incident review',
      body: 'The elevated 5xx rate started after the 14:05 deploy. Rolling back the notification worker restored normal traffic within six minutes.',
      tags: ['security', 'review'],
      attachments: [
        {
          id: 'att_7d21',
          name: 'incident-timeline.pdf',
          content_type: 'application/pdf',
          size: 184320,
        },
        {
          id: 'att_7d22',
          name: 'error-rate.png',
          content_type: 'image/png',
          size: 48211,
        },
      ],
      permissions: {
        can_edit: true,
        can_share: true,
      },
      updated_at: '2026-12-18T09:38:12Z',
    }),
    timings: [0, 0, 0, 1, 79, 11],
  },
  {
    startOffsetMs: 1154,
    method: 'PATCH',
    url: `${API_ORIGIN}/v1/notes/note_8f2c`,
    status: 200,
    statusText: 'OK',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders([['Content-Type', 'application/json; charset=utf-8']]),
    requestBody: {
      title: 'Q1 incident review — final',
      add_tags: ['postmortem'],
    },
    responseHeaders: jsonResponseHeaders('req_9f2a14'),
    mimeType: 'application/json; charset=utf-8',
    bodySize: 594,
    responseBody: json({
      id: 'note_8f2c',
      workspace_id: 'ws_quill_01',
      title: 'Q1 incident review — final',
      tags: ['security', 'review', 'postmortem'],
      updated_at: '2026-12-18T09:42:12.278Z',
      updated_by: 'usr_4d91',
    }),
    timings: [1, 0, 0, 2, 107, 14],
  },
  {
    startOffsetMs: 1284,
    method: 'POST',
    url: `${API_ORIGIN}/v1/auth/logout`,
    status: 204,
    statusText: 'No Content',
    resourceType: 'fetch',
    requestHeaders: apiRequestHeaders(),
    responseHeaders: [
      ['Cache-Control', 'no-store'],
      ...CORS_PAIR,
      ['X-Request-Id', 'req_9f2a15'],
      ['Server', 'nginx'],
    ],
    bodySize: 0,
    timings: [0, 0, 0, 1, 37, 6],
  },
];

/** Build a fresh HAR 1.2 object for the built-in vulnerable demo. */
export function createSampleHar(): Har {
  return {
    log: {
      version: '1.2',
      creator: {
        name: 'TraceLens Sample Generator',
        version: '1.0',
      },
      browser: {
        name: 'Chrome',
        version: '131.0.0.0',
      },
      pages: [
        {
          startedDateTime: BASE_ISO,
          id: 'page_1',
          title: 'Quillstack · Team notes',
          pageTimings: {
            onContentLoad: 655,
            onLoad: 1328,
          },
        },
      ],
      entries: SAMPLE_ENTRIES.map(makeEntry),
    },
  };
}