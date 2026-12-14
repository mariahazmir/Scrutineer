// Demo data seeder (T095, T132). Creates the three demo requests from quickstart.md section 3 in a
// Jira Service Management project through the REST API, with their fields and draft documents,
// and the data the context checks read (FR-092).
//
//   LEGAL-12  vendor contract   Needs attention (7): no signed quote, no finance approval, [VENDOR]
//                               left in Draft_v3; Draft_v4 names Globex Corporation (LEGAL-13's
//                               counterparty) and says 150,000; the earlier Acme NDA was declined;
//                               the linked onboarding request was closed as Rejected or Declined
//   LEGAL-13  NDA               Ready
//   LEGAL-14  employment        Needs attention: due date passed, no reviewer
//
// The context story (FR-092):
//   - An earlier NDA request for Acme Ltd, closed as Declined (the workflow is walked to a done
//     status that asks for a resolution). Moving it through the status that starts Scrutineer's
//     automatic check may add an internal comment to it.
//   - "Onboard Acme Ltd as a supplier", linked to LEGAL-12 and closed as Rejected (or Declined,
//     or Won't Do, whichever the site has).
//   - If LEGAL-12 has a pending JSM finance approval that you can answer, you approve it: an
//     approval recorded by the requester. The finance check then passes and "Approval not
//     recorded by the requester" flags, so the count stays 7. Most legal projects have no
//     approval step; then nothing is approved and that check is N/A.
//   - With --space KEY: a "Contract review playbook" page in that Confluence space.
//   - Only when the site has Assets: a Vendor object type (an existing one is reused, else a new
//     "Vendors" schema) with Name, Status and Review expires, and three vendors: Acme Ltd
//     (review expired), Globex Corporation and Initech (Suspended).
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
//   --space KEY        Confluence space for the playbook page (left out without it)
//   --no-assets        skip Assets even when the site has it
//
// Safe to run twice: a request with the same summary is reused, its fields are set again, a
// draft that is already attached is not attached again, a closed request is left as it is, and
// links, pages and Assets objects that exist are reused. Nothing is ever deleted. Needs Node 22+.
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
  space: '',
};

function parseArgs(argv) {
  const opts = { ...defaults, apply: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--apply') opts.apply = true;
    else if (arg === '--no-assets') opts.noAssets = true;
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

function client(
  site,
  email,
  token,
  base = `https://${site.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`,
) {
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
    // Priority and other picked values go as { id }; prefer a middling priority over Critical.
    if (field.jiraSchema?.type === 'priority') {
      const pick = field.validValues.find((v) => v.label === 'Medium') ?? field.validValues[0];
      return { id: pick.value };
    }
    const value = field.validValues[0].value;
    if (field.jiraSchema?.type === 'option') return { id: value };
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
      // In this order, so Draft_v4 is the newest draft.
      files: ['Draft_v3.docx', 'Draft_v4.docx'],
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
      files: ['Mutual_NDA_Globex.docx'],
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
      files: ['Employment_contract_Jordan_Lee.docx'],
    },
  ];
}

/** The context story's extra requests (FR-092). `closeAs`: resolutions to try, in order. */
function storyRequests(opts, ids, me) {
  return [
    {
      ref: 'Earlier NDA',
      requestType: opts['nda-type'],
      summary: 'NDA with Acme Ltd (earlier request)',
      description:
        'Earlier NDA request for Acme Ltd. Declined: superseded by the master services agreement.',
      fields: {
        [ids.counterparty]: 'Acme Ltd',
        duedate: dateFromToday(10),
        assignee: { accountId: me },
        ...(ids.reviewer ? { [ids.reviewer]: { accountId: me } } : {}),
      },
      files: [],
      closeAs: ['Declined', "Won't Do"],
    },
    {
      ref: 'Linked work',
      requestType: opts['vendor-type'],
      summary: 'Onboard Acme Ltd as a supplier',
      description: 'Supplier onboarding for Acme Ltd. Rejected by procurement.',
      fields: { assignee: { accountId: me } },
      files: [],
      closeAs: ['Rejected', 'Declined', "Won't Do"],
      linkTo: 'LEGAL-12',
    },
  ];
}

/**
 * Walk the workflow to a done status that asks for a resolution, and set the first of `wanted`
 * the site has. At most five steps; statuses already visited are not entered again.
 */
async function closeAs(call, key, wanted, say) {
  const seen = new Set();
  for (let step = 0; step < 5; step++) {
    const issue = await call(`/rest/api/3/issue/${key}?fields=status,resolution`);
    if (issue.fields.status.statusCategory.key === 'done') {
      // Sites with no resolutions close by status alone; the engine reads the status name then.
      return issue.fields.resolution?.name ?? issue.fields.status.name;
    }
    seen.add(issue.fields.status.id);
    const { transitions } = await call(
      `/rest/api/3/issue/${key}/transitions?expand=transitions.fields`,
    );
    const toDone = transitions.filter((t) => t.to.statusCategory.key === 'done');
    const closing = [...toDone].sort((a, b) => score(b) - score(a))[0];
    if (closing) {
      const allowed = closing.fields?.resolution?.allowedValues ?? [];
      const pick = wanted
        .map((w) => allowed.find((v) => v.name.toLowerCase() === w.toLowerCase()))
        .find(Boolean);
      try {
        await call(`/rest/api/3/issue/${key}/transitions`, {
          method: 'POST',
          body: {
            transition: { id: closing.id },
            ...(pick ? { fields: { resolution: { id: pick.id } } } : {}),
          },
        });
      } catch (e) {
        say(`${key}: the workflow refused "${closing.name}": ${e.message}`);
        return null;
      }
      continue;
    }
    const next = transitions
      .filter((t) => !seen.has(t.to.id) && t.to.statusCategory.key !== 'done')
      .sort((a, b) => forward(b) - forward(a))[0];
    if (!next) break;
    say(`${key}: moving to ${next.to.name} on the way to closing it.`);
    try {
      await call(`/rest/api/3/issue/${key}/transitions`, {
        method: 'POST',
        body: { transition: { id: next.id } },
      });
    } catch (e) {
      // Usually Scrutineer's own readiness gate on this transition (FR-066): stop here and say so.
      const gate = /Scrutineer/.test(e.message);
      say(
        gate
          ? `${key}: Scrutineer's readiness gate refused "${next.name}". Open ${key}, run the check in ` +
              `the Scrutineer panel (override any flag with a note such as "Demo data"), then run the ` +
              `seeder again with --apply: it carries on from there.`
          : `${key}: the workflow refused "${next.name}": ${e.message}`,
      );
      return null;
    }
  }
  return null;

  function score(t) {
    return /cancel|declin|reject|won.?t/i.test(`${t.name} ${t.to.name}`) ? 1 : 0;
  }
  function forward(t) {
    return /review|progress|start/i.test(`${t.name} ${t.to.name}`) ? 1 : 0;
  }
}

async function findExisting(call, projectKey, summary) {
  const jql = `project = "${projectKey}" AND summary ~ "\\"${summary.replace(/"/g, '')}\\"" ORDER BY created ASC`;
  const res = await call(
    `/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=summary,attachment&maxResults=20`,
  );
  return res.issues.find((i) => i.fields.summary === summary);
}

/** "Relates" link from `from` to `to`, unless the two are linked already. */
async function ensureLink(call, from, to, apply, say) {
  const issue = await call(`/rest/api/3/issue/${to}?fields=issuelinks`);
  const linked = issue.fields.issuelinks.some(
    (l) => (l.inwardIssue ?? l.outwardIssue)?.key === from,
  );
  if (linked) return say(`${to} is already linked to ${from}.`);
  if (!apply) return say(`Would link ${from} to ${to} (relates to).`);
  await call('/rest/api/3/issueLink', {
    method: 'POST',
    body: { type: { name: 'Relates' }, inwardIssue: { key: from }, outwardIssue: { key: to } },
  });
  say(`Linked ${from} to ${to}.`);
}

/** Approve a pending finance approval on `key` as you, the requester, when you are an approver. */
async function approveAsRequester(call, key, me, apply, say) {
  const { values } = await call(`/rest/servicedeskapi/request/${key}/approval`);
  const finance = values.find((a) => /finance/i.test(a.name));
  if (!finance) {
    return say(
      `${key} has no finance approval step, so nothing is approved ("Approval not recorded by the requester" is N/A).`,
    );
  }
  if (finance.finalDecision !== 'pending')
    return say(`${key}: the finance approval is already ${finance.finalDecision}.`);
  if (!finance.canAnswerApproval || !finance.approvers.some((a) => a.approver.accountId === me)) {
    return say(`${key}: you are not an approver of "${finance.name}", so it is left pending.`);
  }
  if (!apply) return say(`${key}: would approve "${finance.name}" as you, the requester.`);
  await call(`/rest/servicedeskapi/request/${key}/approval/${finance.id}`, {
    method: 'POST',
    body: { decision: 'approve' },
  });
  say(`${key}: approved "${finance.name}" as you, the requester.`);
}

const PLAYBOOK_TITLE = 'Contract review playbook';
const PLAYBOOK_BODY = [
  '<p>How the legal team reviews vendor contracts. Scrutineer compares this page with the date the definition of ready was last saved.</p>',
  '<h2>Before review</h2>',
  '<ul><li>The signed quote is attached.</li><li>Finance has approved contracts over 50,000.</li><li>An NDA with the vendor is in place.</li><li>The vendor is approved in Assets.</li></ul>',
  '<h2>During review</h2>',
  '<p>Check the counterparty name, the contract value and the governing law against the request.</p>',
].join('');

/** The playbook page in the given Confluence space, created if missing. Prints its URL. */
async function ensurePlaybook(call, space, apply, say) {
  const found = await call(
    `/wiki/rest/api/content?spaceKey=${encodeURIComponent(space)}&title=${encodeURIComponent(PLAYBOOK_TITLE)}&type=page`,
  );
  let page = found.results[0];
  if (!page && !apply)
    return say(`Would create the page "${PLAYBOOK_TITLE}" in Confluence space ${space}.`);
  if (!page) {
    page = await call('/wiki/rest/api/content', {
      method: 'POST',
      body: {
        type: 'page',
        title: PLAYBOOK_TITLE,
        space: { key: space },
        body: { storage: { value: PLAYBOOK_BODY, representation: 'storage' } },
      },
    });
    say(`Created "${PLAYBOOK_TITLE}" in ${space}.`);
  } else {
    say(`Reusing "${PLAYBOOK_TITLE}" in ${space}.`);
  }
  say(
    `Playbook page URL for the "Playbook unchanged" check: ${page._links.base ?? ''}${page._links.webui}`,
  );
}

const VENDORS = () => [
  { name: 'Acme Ltd', status: 'Approved', reviewExpires: dateFromToday(-30) },
  { name: 'Globex Corporation', status: 'Approved', reviewExpires: dateFromToday(270) },
  { name: 'Initech', status: 'Suspended', reviewExpires: dateFromToday(45) },
];

/**
 * Only when the site has Assets (Q23): a Vendor object type with Name, Status and Review expires,
 * and three vendors. An existing type named Vendor is reused; otherwise a "Vendors" schema is made.
 */
async function ensureVendors(email, token, call, apply, say) {
  const workspaces = await call('/rest/servicedeskapi/assets/workspace').catch(() => ({
    values: [],
  }));
  const workspaceId = workspaces.values?.[0]?.workspaceId;
  if (!workspaceId)
    return say(
      'This site has no Assets, so no vendor records are made. The Assets check is optional.',
    );
  const assets = client(
    '',
    email,
    token,
    `https://api.atlassian.com/jsm/assets/workspace/${workspaceId}/v1`,
  );

  const { values: schemas } = await assets('/objectschema/list');
  let type;
  for (const schema of schemas) {
    const types = await assets(`/objectschema/${schema.id}/objecttypes/flat`);
    type = types.find((t) => t.name.toLowerCase() === 'vendor');
    if (type) {
      say(`Assets: reusing the Vendor object type in "${schema.name}".`);
      break;
    }
  }
  if (!type && !apply) {
    return say(
      'Assets: would create a "Vendors" schema (key VEN) with a Vendor type and three vendors.',
    );
  }
  if (!type) {
    let schema = schemas.find((s) => s.objectSchemaKey === 'VEN');
    schema ??= await assets('/objectschema/create', {
      method: 'POST',
      body: {
        name: 'Vendors',
        objectSchemaKey: 'VEN',
        description: 'Approved vendors (Scrutineer demo).',
      },
    });
    const icons = await assets('/icon/global');
    const icon = icons.find((i) => /agreement|contract|company|building/i.test(i.name)) ?? icons[0];
    type = await assets('/objecttype/create', {
      method: 'POST',
      body: {
        name: 'Vendor',
        description: 'A supplier the company may contract with.',
        iconId: icon.id,
        objectSchemaId: schema.id,
      },
    });
    say(`Assets: created the Vendor type in "${schema.name}".`);
  }

  // Attributes: Name comes with the type; Status (text) and Review expires (date) are added.
  let attrs = await assets(`/objecttype/${type.id}/attributes`);
  for (const [name, defaultTypeId] of [
    ['Status', 0],
    ['Review expires', 4],
  ]) {
    if (attrs.some((a) => a.name.toLowerCase() === name.toLowerCase())) continue;
    if (!apply) {
      say(`Assets: would add the attribute "${name}" to Vendor.`);
      continue;
    }
    await assets(`/objecttypeattribute/${type.id}`, {
      method: 'POST',
      body: { name, type: 0, defaultTypeId },
    });
    say(`Assets: added "${name}" to Vendor.`);
  }
  attrs = await assets(`/objecttype/${type.id}/attributes`);
  const attrId = (name) => attrs.find((a) => a.name.toLowerCase() === name.toLowerCase())?.id;

  for (const vendor of VENDORS()) {
    const found = await assets('/object/aql?maxResults=1', {
      method: 'POST',
      body: { qlQuery: `objectTypeId = ${type.id} AND Name = "${vendor.name}"` },
    });
    if (found.values?.length) {
      say(`Assets: ${vendor.name} is already listed (${found.values[0].objectKey}).`);
      continue;
    }
    if (!apply) {
      say(
        `Assets: would add ${vendor.name} (${vendor.status}, review expires ${vendor.reviewExpires}).`,
      );
      continue;
    }
    const values = [
      ['Name', vendor.name],
      ['Status', vendor.status],
      ['Review expires', vendor.reviewExpires],
    ].filter(([name]) => attrId(name));
    const created = await assets('/object/create', {
      method: 'POST',
      body: {
        objectTypeId: type.id,
        attributes: values.map(([name, value]) => ({
          objectTypeAttributeId: attrId(name),
          objectAttributeValues: [{ value }],
        })),
      },
    });
    say(`Assets: added ${vendor.name} (${created.objectKey}).`);
  }
  say(
    'Assets: for the "Vendor listed in Assets" check, use object type Vendor, status attribute Status (accepted: Approved) and expiry attribute Review expires.',
  );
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
  const keys = {};
  const ensureRequest = async (req) => {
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
        return undefined;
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
      for (const file of req.files) {
        if (attached.includes(file)) continue;
        const bytes = readFileSync(join(root, 'tests', 'fixtures', 'docs', file));
        const form = new FormData();
        form.append('file', new Blob([bytes], { type: DOCX }), file);
        await call(`/rest/api/3/issue/${key}/attachments`, { method: 'POST', form });
      }
    } else {
      const attach = req.files.length ? ` and attach ${req.files.join(', ')}` : '';
      say(`${req.ref}: would set ${Object.keys(req.fields).join(', ')}${attach}.`);
    }
    results.push({ ref: req.ref, key, requestType: type.name });
    return key;
  };

  for (const req of demoRequests(opts, ids, me)) keys[req.ref] = await ensureRequest(req);

  // The context story (FR-092).
  // For the dry run, name the first wanted resolution this site actually has.
  const siteResolutions = opts.apply
    ? []
    : await call('/rest/api/3/resolution')
        .then((list) => list.map((r) => r.name.toLowerCase()))
        .catch(() => []);
  const likely = (wanted) =>
    wanted.find((r) => siteResolutions.includes(r.toLowerCase())) ?? wanted[0];
  for (const req of storyRequests(opts, ids, me)) {
    const key = await ensureRequest(req);
    if (!key) {
      say(
        `${req.ref}: would close it as ${likely(req.closeAs)}${req.linkTo ? ` and link it to ${req.linkTo}` : ''}.`,
      );
      continue;
    }
    if (!opts.apply) {
      say(`${req.ref}: would close ${key} as ${likely(req.closeAs)} unless it is closed already.`);
    } else {
      const resolution = await closeAs(call, key, req.closeAs, say);
      // The engine also counts these words when a request has a done status but no resolution.
      const notDone = [...req.closeAs, 'Cancelled', 'Canceled', "Won't Fix", 'Duplicate'];
      if (resolution && notDone.some((r) => r.toLowerCase() === resolution.toLowerCase())) {
        say(`${req.ref}: ${key} is closed as ${resolution}.`);
      } else {
        say(
          `${req.ref}: ${key} is ${resolution ? `closed as ${resolution}` : 'not closed'}, not as ${req.closeAs.join(' or ')}. ` +
            `Close it by hand with one of those resolutions, or LEGAL-12 will show fewer flags than docs/SETUP.md says.`,
        );
      }
    }
    const target = req.linkTo && keys[req.linkTo];
    if (target) await ensureLink(call, key, target, opts.apply, say);
  }
  if (keys['LEGAL-12']) await approveAsRequester(call, keys['LEGAL-12'], me, opts.apply, say);
  // Optional extras: a failure is reported and the rest of the seeding stands.
  if (opts.space) {
    await ensurePlaybook(call, opts.space, opts.apply, say).catch((e) =>
      say(
        `Playbook page not made (is Scrutineer's site on Confluence, and can you add pages to ${opts.space}?): ${e.message}`,
      ),
    );
  }
  if (!opts.noAssets) {
    await ensureVendors(JIRA_EMAIL, JIRA_API_TOKEN, call, opts.apply, say).catch((e) =>
      say(`Assets vendors not made (an Assets admin may need to do this by hand): ${e.message}`),
    );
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
