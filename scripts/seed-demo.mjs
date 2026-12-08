// Demo data seeder (T095). Creates the three demo requests from quickstart.md section 3 in a
// Jira Service Management project through the REST API, with their fields and draft documents.
//
//   LEGAL-12  vendor contract   Needs attention: no signed quote, no finance approval, [VENDOR] left
//                               in the draft, Schedule 1 and 2 referred to but not attached
//   LEGAL-13  NDA               Ready
//   LEGAL-14  employment        Needs attention: due date passed, no reviewer
//
// Usage (PowerShell; the token is an Atlassian API token of a user who can create requests):
//   $env:JIRA_SITE = 'your-site.atlassian.net'
//   $env:JIRA_EMAIL = 'you@example.com'
//   $env:JIRA_API_TOKEN = '<token from id.atlassian.com>'
//   node scripts/seed-demo.mjs --project CLSD            # dry run: shows what it would do
//   node scripts/seed-demo.mjs --project CLSD --apply    # creates or updates the requests
//
// Options (defaults match a "Legal service management" project as set up in docs/SETUP.md):
//   --vendor-type, --nda-type, --employment-type   request type names
//   --counterparty-field, --value-field, --reviewer-field   field names
//
// Safe to run twice: a request with the same summary is reused, its fields are set again and a
// draft that is already attached is not attached again. Nothing is ever deleted. Needs Node 22+.
/* global Buffer, fetch, FormData, Blob -- Node 22+ globals */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const defaults = {
  project: '',
  'vendor-type': 'Request a contract review',
  'nda-type': 'NDA',
  'employment-type': 'Employment contract',
  'counterparty-field': 'Party Name',
  'value-field': 'Contract value',
  'reviewer-field': 'Legal reviewer',
};

function parseArgs(argv) {
  const opts = { ...defaults, apply: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--apply') opts.apply = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg.startsWith('--') && arg.slice(2) in defaults && i + 1 < argv.length) {
      opts[arg.slice(2)] = argv[++i];
    } else throw new Error(`Unknown option ${arg}. Run with --help.`);
  }
  return opts;
}

/** Local date `days` from today, as Jira's YYYY-MM-DD. */
function dateFromToday(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function client(site, email, token) {
  const base = `https://${site.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  const auth = `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`;
  return async function call(path, { method = 'GET', body, form } = {}) {
    const headers = { Authorization: auth, Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (form) headers['X-Atlassian-Token'] = 'no-check';
    const res = await fetch(base + path, {
      method,
      headers,
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    const text = await res.text();
    let json;
    try {
      json = text ? JSON.parse(text) : undefined;
    } catch {
      json = text;
    }
    if (!res.ok) {
      const detail = typeof json === 'object' ? JSON.stringify(json) : String(json).slice(0, 300);
      const err = new Error(`${method} ${path} → ${res.status}: ${detail}`);
      err.status = res.status;
      throw err;
    }
    return json;
  };
}

async function findServiceDesk(call, projectKey) {
  for (let start = 0; ; start += 50) {
    const page = await call(`/rest/servicedeskapi/servicedesk?start=${start}&limit=50`);
    const desk = page.values.find((d) => d.projectKey === projectKey);
    if (desk) return desk;
    if (page.isLastPage) throw new Error(`No service desk for project ${projectKey}.`);
  }
}

async function findRequestTypes(call, serviceDeskId) {
  const all = [];
  for (let start = 0; ; start += 50) {
    const page = await call(
      `/rest/servicedeskapi/servicedesk/${serviceDeskId}/requesttype?start=${start}&limit=50`,
    );
    all.push(...page.values);
    if (page.isLastPage) return all;
  }
}

function byName(list, name, what) {
  const found = list.filter((x) => x.name.toLowerCase() === name.toLowerCase());
  if (found.length === 0) {
    const names = list.map((x) => `"${x.name}"`).join(', ');
    throw new Error(`No ${what} named "${name}". Found: ${names || 'none'}.`);
  }
  if (found.length > 1) throw new Error(`More than one ${what} is named "${name}".`);
  return found[0];
}

/** A value for a required portal field the demo data does not cover, so the request can be raised. */
function filler(field) {
  if (field.validValues?.length) {
    const value = field.validValues[0].value;
    return field.jiraSchema?.type === 'array' ? [value] : value;
  }
  if (field.jiraSchema?.type === 'number') return 1;
  if (field.jiraSchema?.type === 'date') return dateFromToday(7);
  return 'Demo';
}

function demoRequests(opts, ids, me) {
  return [
    {
      ref: 'LEGAL-12',
      requestType: opts['vendor-type'],
      summary: 'Vendor contract review: Acme Ltd master services agreement',
      description: 'Please review the Acme Ltd master services agreement (vendor contract).',
      fields: {
        [ids.counterparty]: 'Acme Ltd',
        [ids.value]: 120000,
        duedate: dateFromToday(5),
        assignee: { accountId: me },
      },
      file: 'Draft_v3.docx',
    },
    {
      ref: 'LEGAL-13',
      requestType: opts['nda-type'],
      summary: 'NDA with Globex Corporation',
      description: 'Mutual NDA with Globex Corporation, signed copy attached.',
      fields: {
        [ids.counterparty]: 'Globex Corporation',
        duedate: dateFromToday(12),
        assignee: { accountId: me },
        ...(ids.reviewer ? { [ids.reviewer]: { accountId: me } } : {}),
      },
      file: 'Mutual_NDA_Globex.docx',
    },
    {
      ref: 'LEGAL-14',
      requestType: opts['employment-type'],
      summary: 'Employment contract: Jordan Lee, Senior Analyst',
      description: 'Employment contract for Jordan Lee (Senior Analyst).',
      fields: {
        [ids.counterparty]: 'Jordan Lee',
        duedate: dateFromToday(-1),
        assignee: null,
        ...(ids.reviewer ? { [ids.reviewer]: null } : {}),
      },
      file: 'Employment_contract_Jordan_Lee.docx',
    },
  ];
}

async function findExisting(call, projectKey, summary) {
  const jql = `project = "${projectKey}" AND summary ~ "\\"${summary.replace(/"/g, '')}\\"" ORDER BY created ASC`;
  const res = await call(
    `/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=summary,attachment&maxResults=20`,
  );
  return res.issues.find((i) => i.fields.summary === summary);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.project) {
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n/* global')[0]);
    process.exit(opts.help ? 0 : 1);
  }
  const { JIRA_SITE, JIRA_EMAIL, JIRA_API_TOKEN } = process.env;
  if (!JIRA_SITE || !JIRA_EMAIL || !JIRA_API_TOKEN) {
    throw new Error(
      'Set JIRA_SITE, JIRA_EMAIL and JIRA_API_TOKEN first (see the top of this file).',
    );
  }
  const call = client(JIRA_SITE, JIRA_EMAIL, JIRA_API_TOKEN);
  const say = (msg) => console.log(msg);
  say(
    opts.apply
      ? 'Seeding demo requests.'
      : 'Dry run: nothing will be changed. Add --apply to seed.',
  );

  const me = (await call('/rest/api/3/myself')).accountId;
  const desk = await findServiceDesk(call, opts.project);
  const types = await findRequestTypes(call, desk.id);
  const fields = await call('/rest/api/3/field');
  const ids = {
    counterparty: byName(fields, opts['counterparty-field'], 'field').id,
    value: byName(fields, opts['value-field'], 'field').id,
    reviewer: fields.find((f) => f.name.toLowerCase() === opts['reviewer-field'].toLowerCase())?.id,
  };
  say(`Project ${opts.project}: service desk ${desk.id}.`);
  say(
    `Fields: counterparty ${ids.counterparty}, contract value ${ids.value}, reviewer ${ids.reviewer ?? 'none (the assignee counts as the reviewer)'}.`,
  );

  const results = [];
  for (const req of demoRequests(opts, ids, me)) {
    const type = byName(types, req.requestType, 'request type');
    const existing = await findExisting(call, opts.project, req.summary);
    let key = existing?.key;
    const attached = (existing?.fields.attachment ?? []).map((a) => a.filename);

    if (!key) {
      // Raise it through the portal API so it is a real JSM request with this request type. Put
      // the demo's own values in the form where the form has them; fill any other required field.
      const form = await call(
        `/rest/servicedeskapi/servicedesk/${desk.id}/requesttype/${type.id}/field`,
      );
      const values = { summary: req.summary };
      for (const f of form.requestTypeFields) {
        if (f.fieldId === 'summary' || f.fieldId === 'attachment') continue;
        if (f.fieldId === 'description') values.description = req.description;
        else if (f.fieldId in req.fields && req.fields[f.fieldId] !== null) {
          values[f.fieldId] = req.fields[f.fieldId];
        } else if (f.required) values[f.fieldId] = filler(f);
      }
      if (!opts.apply) {
        say(`${req.ref}: would raise "${req.summary}" as ${type.name} (${type.id}).`);
        results.push({ ref: req.ref, key: '(new)', requestType: type.name });
        continue;
      }
      const created = await call('/rest/servicedeskapi/request', {
        method: 'POST',
        body: { serviceDeskId: desk.id, requestTypeId: type.id, requestFieldValues: values },
      });
      key = created.issueKey;
      say(`${req.ref}: raised ${key}.`);
    } else {
      say(`${req.ref}: reusing ${key}.`);
    }

    if (opts.apply) {
      try {
        await call(`/rest/api/3/issue/${key}`, { method: 'PUT', body: { fields: req.fields } });
      } catch (e) {
        throw new Error(
          `${key}: could not set the demo fields. Check that each field is on the request type's ` +
            `edit screen (docs/SETUP.md). ${e.message}`,
          { cause: e },
        );
      }
      if (!attached.includes(req.file)) {
        const bytes = readFileSync(join(root, 'tests', 'fixtures', 'docs', req.file));
        const form = new FormData();
        form.append('file', new Blob([bytes], { type: DOCX }), req.file);
        await call(`/rest/api/3/issue/${key}/attachments`, { method: 'POST', form });
      }
    } else {
      say(`${req.ref}: would set ${Object.keys(req.fields).join(', ')} and attach ${req.file}.`);
    }
    results.push({ ref: req.ref, key, requestType: type.name });
  }

  say('');
  console.table(results);
  if (opts.apply) {
    say('Done. Open each request and run the Scrutineer check (expected results: docs/SETUP.md).');
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
