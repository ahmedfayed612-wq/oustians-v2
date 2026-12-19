// ---------- Main ----------
async function translateNew(page, before, dx) { const kids = page.children.slice(before); for (const k of kids) k.x += dx; }
async function main() {
  figma.skipInvisibleInstanceChildren = true;
  await step('Fonts', loadFonts);
  if (!F.enr) { figma.closePlugin('Oustians builder: could not load fonts. ' + ERR.join(' | ')); return; }
  const pages = figma.root.children;
  const p1 = pages[0];
  p1.name = '01 — Foundations & Motion';
  let p2 = pages[1] || null, p3 = pages[2] || null;
  try { if (!p2) p2 = figma.createPage(); p2.name = '02 — Components'; } catch (e) { ERR.push('Could not add page 2 (plan limit?) — components placed on page 1'); p2 = p1; }
  try { if (!p3) p3 = figma.createPage(); p3.name = '03 — Screens & Prototype'; } catch (e) { ERR.push('Could not add page 3 (plan limit?) — screens placed on page 2'); p3 = p2; }
  await step('Variables (Light, Dark, Spacing, Radius, Motion)', makeVariables);
  await step('Text and effect styles', makeStyles);

  await figma.setCurrentPageAsync(p1);
  await buildFoundations(p1);

  await figma.setCurrentPageAsync(p2);
  let before = p2.children.length;
  await buildComponents(p2);
  if (p2 === p1) await translateNew(p2, before, 6000);

  await figma.setCurrentPageAsync(p3);
  before = p3.children.length;
  await buildScreens(p3);
  if (p3 === p1 || p3 === p2) await translateNew(p3, before, 14000);
  const n3 = await applyTextStyles(p3).catch(() => 0);
  await figma.setCurrentPageAsync(p2);
  const n2 = await applyTextStyles(p2).catch(() => 0);
  await figma.setCurrentPageAsync(p1);
  const n1 = await applyTextStyles(p1).catch(() => 0);
  LOG.push('Text styles attached to ' + (n1 + n2 + n3) + ' text layers');

  await step('Build report', () => {
    const rep = col({ w: 900, pad: 32, gap: 12, r: 16, fill: 'card', stroke: ERR.length ? 'gold' : 'success', name: 'Build report' }, [
      T('Build report', { size: 28, w: 'b', lh: 'auto' }),
      T(LOG.length + ' steps completed · ' + ERR.length + ' issues', { size: 16, w: 'sb', color: ERR.length ? 'gold-foreground' : 'success', lh: 'auto' }),
      T(LOG.join('\n'), { size: 13, color: 'muted-foreground', width: 836 }),
      ERR.length ? T('Issues (send these to Claude if anything looks wrong):\n' + ERR.join('\n'), { size: 13, color: 'destructive', width: 836 }) : null,
    ]);
    p1.appendChild(rep); rep.x = -1100; rep.y = 0;
  });
  figma.viewport.scrollAndZoomIntoView(p1.children.slice(0, 2));
  figma.closePlugin('Oustians V2 built · ' + LOG.length + ' steps · ' + ERR.length + ' issues (see Build report on page 01)');
}
main().catch(e => figma.closePlugin('Oustians builder stopped: ' + ((e && e.message) || e) + (ERR.length ? ' | ' + ERR.slice(0, 3).join(' | ') : '')));
