/**
 * Atlassian's look inside the app frame. Kept identical in ui/panel and ui/admin.
 *
 * `view.theme.enable()` gives the frame Jira's light/dark colour tokens only. Jira itself
 * also uses the shape, spacing and typography themes (6px buttons, the refreshed type scale),
 * so without them the app looks squarer and set in a different type scale than the page around it.
 * Those three themes ship inside @atlaskit/tokens, so this adds them from the bundle with no
 * network request, and leaves the host's colour themes alone.
 */
import { view } from '@forge/bridge';
import getThemeStyles from '@atlaskit/tokens/get-theme-styles';

const EXTRA_THEMES = ['shape', 'spacing', 'typography'] as const;
const EXTRA_ENTRIES = EXTRA_THEMES.map((id) => `${id}:${id}`);

/** Adds `shape:shape spacing:spacing typography:typography` to html[data-theme], keeping the rest. */
function markThemes(html: HTMLElement): void {
  const current = (html.getAttribute('data-theme') ?? '').split(/\s+/).filter(Boolean);
  const missing = EXTRA_ENTRIES.filter((entry) => !current.includes(entry));
  if (missing.length > 0) html.setAttribute('data-theme', [...current, ...missing].join(' '));
}

async function addThemeStyles(): Promise<void> {
  const styles = await getThemeStyles({ shape: 'shape', spacing: 'spacing', typography: 'typography' });
  for (const { id, css } of styles) {
    if (!(EXTRA_THEMES as readonly string[]).includes(id)) continue; // colours come from Jira
    if (document.head.querySelector(`style[data-theme="${id}"]`)) continue;
    const style = document.createElement('style');
    style.setAttribute('data-theme', id);
    style.textContent = css;
    document.head.appendChild(style);
  }
}

export async function enableTheme(): Promise<void> {
  const html = document.documentElement;
  try {
    await view.theme.enable();
  } catch {
    // Outside Jira (tests, local preview): the token fallbacks still render.
  }
  markThemes(html);
  // The host may rewrite data-theme when the user switches light/dark; put ours back.
  new MutationObserver(() => markThemes(html)).observe(html, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  await addThemeStyles();
}
