import { expect, test } from '@playwright/test';
import { admin, ensureUser, seedReviewTicket, signIn } from './helpers';

const ORG = 'e2e-test'; // never the real tenant
const OWNER = 'e2e-owner@example.com';
const OUTSIDER = 'e2e-outsider@example.com';

test.beforeAll(async () => {
  await ensureUser(OWNER, ORG, 'owner');
  await ensureUser(OUTSIDER);
});

test('signed-out visitors are sent to /login', async ({ page }) => {
  await page.goto('/queue');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});

test('a signed-in non-member sees no org data', async ({ page, context }) => {
  const { ticketId } = await seedReviewTicket(ORG, `Outsider probe ${Date.now()}`);
  await signIn(context, OUTSIDER);
  await page.goto('/queue');
  await expect(page.getByRole('heading', { name: 'No access' })).toBeVisible();
  await page.goto(`/tickets/${ticketId}`);
  await expect(page.getByText('The strap came torn')).toHaveCount(0);
});

test('queue: search by customer email and filter by kind', async ({ page, context }) => {
  const subject = `Find me ${Date.now()}`;
  await seedReviewTicket(ORG, subject); // from rina.demo@example.com, complaint_return
  await signIn(context, OWNER);
  await page.goto('/queue');
  const row = page.getByRole('link', { name: new RegExp(subject) });

  await page.getByRole('searchbox').fill('rina.demo');
  await page.getByRole('searchbox').press('Enter');
  await expect(page).toHaveURL(/q=rina\.demo/);
  await expect(row).toBeVisible();

  await page.getByRole('combobox', { name: 'Kind of message' }).selectOption('complaint_return'); // applies on change
  await expect(page).toHaveURL(/intent=complaint_return/);
  await expect(row).toBeVisible();
  await page.getByRole('combobox', { name: 'Kind of message' }).selectOption('spam');
  await expect(page.getByText('Nothing matches')).toBeVisible();

  // Filter syntax in the search box is text, not query.
  await page.goto(`/queue?q=${encodeURIComponent('x),status.eq.sent,(')}`);
  await expect(page.getByText('Nothing matches')).toBeVisible();
});

test('owner edits and approves a draft → human draft version + queued outbox row', async ({ page, context }) => {
  const subject = `Strap torn ${Date.now()}`;
  const { ticketId } = await seedReviewTicket(ORG, subject);
  await signIn(context, OWNER);

  await page.goto('/queue');
  await page.getByRole('link', { name: new RegExp(subject) }).click();
  await expect(page).toHaveURL(new RegExp(`/tickets/${ticketId}$`));
  const gate = page.getByRole('list', { name: 'Gate checks' });
  await expect(gate.getByText('Failed: Risk flagged')).toBeAttached();

  await page.getByRole('button', { name: 'Edit & approve' }).click();
  const reply = page.getByRole('textbox', { name: 'Reply' });
  await reply.fill('Sorry! Please send a photo of the strap and we will sort it out.');
  await page.getByRole('button', { name: 'Approve edited reply' }).click();
  await expect(page.getByText('Approved — reply queued for sending.')).toBeVisible();

  await expect(page.getByText('Approved', { exact: true }).first()).toBeVisible();
  const { data: outbox } = await admin.from('outbox').select('status, body, reply_to_provider_message_id').eq('ticket_id', ticketId);
  expect(outbox).toEqual([{ status: 'queued', body: 'Sorry! Please send a photo of the strap and we will sort it out.', reply_to_provider_message_id: 'gm-e2e' }]);
  const { data: drafts } = await admin.from('drafts').select('version, author').eq('ticket_id', ticketId).order('version');
  expect(drafts).toEqual([{ version: 1, author: 'ai' }, { version: 2, author: 'human' }]);
  // Timeline shows who did it.
  await expect(page.getByText(/^approved$/i).last()).toBeVisible();
  await expect(page.getByTitle(/^user:/).first()).toBeVisible();
});

test('owner rejects with a reason; no outbox row', async ({ page, context }) => {
  const { ticketId } = await seedReviewTicket(ORG, `Reject me ${Date.now()}`);
  await signIn(context, OWNER);
  await page.goto(`/tickets/${ticketId}`);
  await page.getByRole('textbox', { name: /Reject/ }).fill('Handled by phone');
  await page.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(page.getByText('Rejected.')).toBeVisible();
  expect((await admin.from('tickets').select('status').eq('id', ticketId).single()).data?.status).toBe('rejected');
  expect((await admin.from('outbox').select('id').eq('ticket_id', ticketId)).data).toEqual([]);
});

test('settings: auto-send cannot be switched on without the confirmation box', async ({ page, context }) => {
  await signIn(context, OWNER);
  await page.goto('/settings');
  await page.getByRole('checkbox', { name: /Master switch/ }).check();
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Tick the confirmation box to turn auto-send on.')).toBeVisible();
  const { data: org } = await admin.from('orgs').select('settings').eq('slug', ORG).single();
  expect((org!.settings as { autosendEnabled?: boolean }).autosendEnabled ?? false).toBe(false);
});

test('KB: a document with placeholders cannot be activated', async ({ page, context }) => {
  await signIn(context, OWNER);
  await page.goto('/kb?doc=new');
  const title = `E2E doc ${Date.now()}`;
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.getByRole('textbox', { name: 'Content (markdown)' }).fill('Delivery inside Dhaka costs {{DELIVERY_FEE_DHAKA}}.');
  await expect(page.getByText(/Fill in 1 blank before/)).toBeVisible();
  await page.getByRole('checkbox', { name: /Active/ }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/Fill these before activating: \{\{DELIVERY_FEE_DHAKA\}\}/)).toBeVisible();
  await page.getByRole('checkbox', { name: /Active/ }).uncheck();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/Saved — inactive/)).toBeVisible();
  await expect(page.getByRole('link', { name: title })).toBeVisible();
});

// Uses real models + quota: opt in with E2E_REAL_LLM=1.
test('simulator: real pipeline dry run → ticket in queue → approve records a cancelled (never-sent) outbox row', async ({ page, context }, info) => {
  test.skip(process.env.E2E_REAL_LLM !== '1' || info.project.name !== 'desktop', 'set E2E_REAL_LLM=1 (desktop only)');
  test.setTimeout(180_000);
  await signIn(context, OWNER);
  await page.goto('/simulator');
  await page.getByRole('button', { name: 'Angry customer' }).click();
  await page.getByRole('button', { name: 'Run message' }).click();
  await expect(page.getByRole('link', { name: 'Open ticket' })).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole('region', { name: 'Pipeline trace' }).getByText('Held for a person').first()).toBeVisible();
  await page.getByRole('link', { name: 'Open ticket' }).click();
  await page.waitForURL(/\/tickets\/[0-9a-f-]{36}$/);
  const ticketId = page.url().split('/').pop()!;
  await page.getByRole('button', { name: 'Approve as is' }).click();
  await expect(page.getByText(/simulator ticket, so the outbox row is recorded but never sent/)).toBeVisible();
  const { data: outbox } = await admin.from('outbox').select('status').eq('ticket_id', ticketId);
  expect(outbox).toEqual([{ status: 'cancelled' }]);
});

test.describe('public demo (no login)', () => {
  test('landing page, Turnstile-gated run, and a response even without live AI', async ({ page }) => {
    await page.goto('/demo');
    await expect(page).toHaveURL(/\/demo$/); // not bounced to /login
    await expect(page.getByRole('heading', { name: /knows when to stop/ })).toBeVisible();
    await page.getByRole('button', { name: 'Angry customer' }).click();
    const run = page.getByRole('button', { name: 'Run it live' });
    await expect(run).toBeEnabled({ timeout: 30_000 }); // Turnstile (test key) issued a token
    await run.click();
    // Live trace, recorded replay, or "unavailable" (CI has no AI keys) — never a bot-check failure.
    const trace = page.getByRole('region', { name: 'Pipeline trace' });
    await expect(trace.getByText(/Live run|Showing a recorded|No recorded run/).first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Bot check failed')).toHaveCount(0);
  });

  test('demo tickets are read-only', async ({ page }) => {
    const { data: demo } = await admin.from('orgs').select('id').eq('slug', 'demo').single();
    // channel 'simulator': visitor-style tickets are never listed on the public page.
    const { data: t } = await admin
      .from('tickets')
      .insert({ org_id: demo!.id, channel: 'simulator', subject: `Demo readonly ${Date.now()}`, status: 'needs_review', gate: { wouldAutosend: false, autosend: false, score: 0, checks: [{ id: 'no_risk_flags', passed: false }] } })
      .select('id')
      .single();
    await page.goto(`/demo/tickets/${t!.id}`);
    await expect(page.getByRole('list', { name: 'Gate checks' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Approve/ })).toHaveCount(0);
  });

  test('a non-demo ticket id is not viewable through /demo', async ({ page }) => {
    const { ticketId } = await seedReviewTicket(ORG, `Private ${Date.now()}`);
    await page.goto(`/demo/tickets/${ticketId}`);
    await expect(page.getByText('The strap came torn')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
  });
});

test('insights and leads render for the owner', async ({ page, context }) => {
  await signIn(context, OWNER);
  await page.goto('/insights');
  await expect(page.getByRole('heading', { name: 'Insights' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Headline metrics' })).toBeVisible();
  await page.goto('/leads');
  await expect(page.getByRole('heading', { name: 'Leads' })).toBeVisible();
});
